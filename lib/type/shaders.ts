import type { MaterialId } from './materials'

export const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`

/** Eases the letters on screen towards the newest ones, which is what makes typing look liquid. */
export const MORPH = `#version 300 es
precision highp float;
uniform sampler2D uFrom, uTo;
uniform float uMix;
out vec2 o;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  o = mix(texelFetch(uFrom, at, 0).rg, texelFetch(uTo, at, 0).rg, uMix);
}`

/** A sheet of jelly: xy is how far each spot has been pushed, zw how fast it is moving. */
export const JELLY = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform vec2 uGrid, uPointer, uVelocity;
uniform float uAspect, uPoke;
out vec4 o;
const float DT = 1.0 / 60.0;
void main() {
  vec2 uv = gl_FragCoord.xy / uGrid, cell = 1.0 / uGrid;
  vec4 s = texture(uState, uv);
  vec2 around = texture(uState, uv + vec2(cell.x, 0.0)).xy + texture(uState, uv - vec2(cell.x, 0.0)).xy
    + texture(uState, uv + vec2(0.0, cell.y)).xy + texture(uState, uv - vec2(0.0, cell.y)).xy - 4.0 * s.xy;
  vec2 away = vec2(uv.x * uAspect, uv.y) - uPointer;
  float near = exp(-dot(away, away) / 0.011);
  vec2 v = s.zw + (around * 900.0 - s.xy * 95.0 - s.zw * 5.2) * DT;
  v += uVelocity * near * 0.42;
  v += normalize(away + 1e-5) * uPoke * smoothstep(0.0, 0.05, length(away)) * exp(-dot(away, away) / 0.03) * 1.5;
  vec2 d = s.xy + v * DT;
  float reach = length(d);
  if (reach > 0.12) d *= 0.12 / reach;
  o = vec4(d, clamp(v, -4.0, 4.0));
}`

const COMMON = `#version 300 es
precision highp float;
uniform sampler2D uField, uPush, uGlyphs;
uniform vec2 uOrigin, uRes, uLight, uBox;
uniform float uAspect, uTime, uPuff, uA, uB, uTexel, uStroke, uMotion, uFlat;
uniform vec4 uReveal;
uniform vec3 uC0, uC1, uC2;
out vec4 o;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/** Rolls highlights off instead of clipping them flat. */
vec3 film(vec3 c) { return c / (1.0 + max(c - 0.65, 0.0) * 0.75); }

vec2 sway(vec2 p) {
  if (uMotion < 0.5) return vec2(0);
  if (uMotion < 1.5) return vec2(0.0, 0.026 * sin(p.x * 5.0 - uTime * 2.4) + 0.008 * sin(p.x * 11.0 + uTime * 1.9));
  if (uMotion < 2.5) return 0.008 * vec2(sin(p.y * 7.0 + uTime * 1.4) + 0.5 * sin(p.y * 15.0 - uTime * 2.1), cos(p.x * 6.0 - uTime * 1.2) + 0.5 * cos(p.x * 13.0 + uTime * 1.8));
  float down = max(p.y - uBox.x, 0.0), swell = 0.55 + 0.45 * sin(uTime * 0.7);
  return vec2(0.012 * sin(p.y * 9.0 + uTime), down * swell * (0.08 + 0.42 * smoothstep(0.35, 0.9, noise(vec2(p.x * 9.0, uTime * 0.12)))));
}
vec2 pushAt(vec2 p) { return texture(uPush, p / vec2(uAspect, 1.0)).xy; }
vec2 warp(vec2 p) { return p - pushAt(p) - sway(p); }
/** Distance and rise at a point that is already warped. */
vec2 raw(vec2 q) { return texture(uField, q / vec2(uAspect, 1.0)).rg; }
vec2 at(vec2 p) { return raw(warp(p)); }

struct Surf { float d; float h; vec3 n; vec2 g; vec2 q; };
/** World space from here on: x right, y up, z towards you. */
Surf surf(vec2 p) {
  Surf s; float e = uTexel * 1.3;
  s.q = warp(p);
  vec2 c = raw(s.q), r = raw(s.q + vec2(e, 0)), l = raw(s.q - vec2(e, 0)), b = raw(s.q + vec2(0, e)), t = raw(s.q - vec2(0, e));
  float k = 0.25 + uPuff * 1.15;
  vec2 gu = vec2(r.y - l.y, b.y - t.y) / (2.0 * e);
  s.d = c.x;
  s.h = sqrt(max(2.0 * c.y, 0.0)) * k;
  s.n = normalize(vec3(-gu.x * k * k, gu.y * k * k, s.h + 1e-4));
  s.g = vec2(r.x - l.x, b.x - t.x) / (2.0 * e);
  return s;
}
float cover(float d) { float w = 0.8 / uRes.y; return smoothstep(-w, w, d); }
vec3 lamp(vec2 p) { return normalize(vec3(uLight.x - p.x, p.y - uLight.y, 0.55)); }
vec2 fall(vec2 p) { return normalize(p - uLight + 1e-4); }
/** One lookup gives a soft shadow, because the field already knows how far away the letters are. */
float shadow(vec2 p, float reach, float blur) { return smoothstep(-blur, blur * 0.7, at(p - fall(p) * reach).x); }
float pane(vec2 q, vec2 size, float soft) { q = abs(q) - size; return smoothstep(soft, -soft, max(q.x, q.y)); }
/** Streaks that run across the edge of the letters, however they turn. */
float streaks(vec2 q, vec2 g, float across, float along) {
  vec2 dir = normalize(g + 1e-5); float s = 0.0;
  for (int i = -4; i <= 4; i++) s += noise((q + dir * along * float(i) / 4.0) * across);
  return s / 9.0;
}
/** Lays a shadow under a letter colour, both premultiplied. */
vec4 over(vec3 c, float a, float dark) { return vec4(c * a, a + dark * (1.0 - a)); }
`

const MAIN = `
void main() {
  vec2 p = vec2(gl_FragCoord.x - uOrigin.x, uRes.y - gl_FragCoord.y + uOrigin.y) / uRes.y;
  float seen = 1.0;
  if (uReveal.z < 50.0) {
    float ring = length(p - uReveal.xy) + 0.09 * (fbm(p * 5.0 + uReveal.w) - 0.5);
    seen = smoothstep(-0.004, 0.004, uReveal.z - ring);
    if (seen <= 0.0) { o = vec4(0); return; }
  }
  vec4 f = shade(p);
  vec3 c; float a;
  if (uFlat > 0.5) { a = clamp(f.a, 0.0, 1.0); c = pow(max(f.rgb, 0.0) / max(a, 1e-4), vec3(1.0 / 2.2)); c = clamp(c, 0.0, 1.0) * a; }
  else { a = 1.0; c = pow(clamp(f.rgb + ground(p) * (1.0 - f.a), 0.0, 1.0), vec3(1.0 / 2.2)); c += (hash(gl_FragCoord.xy) - 0.5) / 160.0; }
  o = vec4(c, a) * seen;
}`

const chrome = `
vec3 ground(vec2 p) { return uC0 * (1.06 - 0.22 * length(p - vec2(uAspect * 0.5, 0.4))); }
vec3 room(vec3 r, vec2 p) {
  float t = uTime * 0.28;
  float y = r.y + uA * (0.34 * sin(r.x * 3.2 + p.x * 4.0 + t * 2.0) + 0.3 * (fbm(r.xy * 2.6 + p * 2.4 + vec2(t, -t)) - 0.5));
  float w = clamp(fwidth(y), 0.0, 0.8);
  vec3 sky = mix(vec3(1.0), mix(uC2, uC0, 0.35), smoothstep(0.04, 0.72, y));
  vec3 earth = mix(uC0 * 0.05, mix(uC0, uC2, 0.4) * 0.95, smoothstep(-0.02, -0.95, y));
  vec3 c = mix(earth, sky, smoothstep(-0.035 - w, 0.035 + w, y));
  c = mix(c, vec3(0.012), 0.92 / (1.0 + w * 9.0) * smoothstep(0.07 + w, 0.0, abs(y - 0.56) - 0.035));
  c += 1.5 / (1.0 + w * 6.0) * pane(r.xy - vec2(-0.42, 0.74), vec2(0.26, 0.05), 0.02 + w);
  c += 0.8 / (1.0 + w * 9.0) * pane(vec2(r.x - 0.8, r.y + 0.05), vec2(0.03, 0.42), 0.02 + w);
  return c;
}
vec4 shade(vec2 p) {
  Surf s = surf(p);
  float dark = 0.5 * shadow(p, 0.045, 0.06) + 0.3 * shadow(p, 0.012, 0.012);
  float m = cover(s.d);
  if (m <= 0.0) return vec4(0, 0, 0, min(dark, 0.7));
  vec3 n = s.n;
  vec3 r = vec3(2.0 * n.z * n.xy, 2.0 * n.z * n.z - 1.0);
  vec3 c = room(r, p) * mix(vec3(1.0), uC1, 0.35 + uB * 0.65);
  c = mix(c, c * (uC2 * 1.5 + 0.1), uB * 0.45);
  float glint = pow(max(dot(r, lamp(p)), 0.0), 90.0);
  c += glint * 2.2;
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.18, n.z));
  return over(film(c), m, min(dark, 0.7));
}`

const balloon = `
vec3 ground(vec2 p) { return uC0 * (1.05 - 0.16 * length(p - vec2(uAspect * 0.5, 0.35))); }
vec4 shade(vec2 p) {
  Surf s = surf(p);
  float reach = 0.03 + uStroke * 0.5;
  float dark = 0.42 * shadow(p, reach, 0.05 + uStroke * 0.5) + 0.25 * shadow(p, 0.01, 0.014);
  float m = cover(s.d);
  vec3 tint = mix(uC1, uC2, smoothstep(uBox.x, uBox.y, p.y + 0.12 * sin(p.x * 3.0)));
  vec4 under = vec4(uC0 * tint * 0.25 * dark, dark);
  if (m <= 0.0) return under;
  float rim = s.d / uStroke;
  float pucker = streaks(s.q, s.g, 7.5 / uStroke, uStroke * 0.7) - 0.5;
  vec2 along = vec2(-s.g.y, s.g.x);
  float e = uStroke * 0.05;
  float slope = (streaks(s.q + along * e, s.g, 7.5 / uStroke, uStroke * 0.7) - 0.5 - pucker) / 0.05;
  float gather = uA * exp(-rim * 2.6) * smoothstep(0.0, 0.08, rim);
  vec3 n = normalize(s.n + vec3(along.x, -along.y, 0.0) * -slope * gather * 0.55);
  vec3 l = lamp(p);
  float lit = max(dot(n, l) * 0.62 + 0.38, 0.0);
  float edge = 1.0 - n.z;
  // Thin rubber: light soaks through and the colour deepens where you look along the skin.
  vec3 c = tint * (0.28 + 0.95 * lit * lit) + tint * tint * 0.32 * smoothstep(0.35, 0.95, edge);
  c += uC0 * tint * 0.55 * max(-n.y, 0.0) * edge;
  c += uC0 * 0.16 * pow(edge, 3.0);
  vec3 r = vec3(2.0 * n.z * n.xy, 2.0 * n.z * n.z - 1.0);
  vec2 w = r.xy - l.xy * 0.98;
  float window = pane(w, vec2(0.17, 0.15), 0.03) * (1.0 - 0.75 * pane(vec2(w.x, 9.0 * w.y * w.x), vec2(0.012, 1.0), 0.006));
  c = mix(c, vec3(1.0), uB * 0.88 * window);
  c += uB * 0.3 * smoothstep(0.5, 0.95, dot(r, normalize(vec3(-l.x, -0.75, 0.15)))) * vec3(1.0);
  c += uB * 0.5 * pow(max(dot(n, normalize(l + vec3(0, 0, 1))), 0.0), 60.0);
  return vec4(film(c) * m + under.rgb * (1.0 - m), m + dark * (1.0 - m));
}`

const glass = `
vec3 backdrop(vec2 p) {
  float t = uTime * 0.12;
  vec2 q = p + 0.12 * vec2(fbm(p * 2.0 + t), fbm(p * 2.0 - t + 7.0));
  vec3 c = uC0;
  float one = smoothstep(0.62, 0.0, length((q - vec2(uAspect * (0.3 + 0.1 * sin(t * 2.0)), 0.36)) * vec2(0.75, 1.0)));
  float two = smoothstep(0.62, 0.0, length((q - vec2(uAspect * (0.72 + 0.08 * cos(t * 1.7)), 0.52)) * vec2(0.75, 1.0)));
  c = mix(c, uC1, one * 0.95); c = mix(c, uC2, two * 0.95);
  float line = abs(fract((p.x + p.y * 0.35) * 17.0) - 0.5);
  c = mix(c, uC0, 0.55 * smoothstep(0.17, 0.15, line) * max(one, two));
  return c;
}
vec3 ground(vec2 p) { return backdrop(p); }
vec4 shade(vec2 p) {
  Surf s = surf(p);
  float m = cover(s.d);
  float dark = 0.24 * shadow(p, 0.04, 0.05);
  // Glass focuses light into its own shadow.
  float focus = smoothstep(0.3, 1.0, at(p - fall(p) * 0.05).x / uStroke) * 0.3;
  vec4 under = vec4(mix(uC1, uC2, smoothstep(0.0, uAspect, p.x)) * focus * 0.8, max(dark, focus * 0.5));
  if (m <= 0.0) return under;
  vec3 n = s.n; vec2 bend = vec2(n.x, -n.y);
  float edge = 1.0 - n.z, k = (0.04 + uA * 0.3) * (0.35 + edge), split = uB * 0.16;
  vec3 c = vec3(0);
  for (int i = 0; i < 6; i++) {
    float f = float(i) / 5.0;
    vec3 w = vec3(max(1.0 - f * 2.2, 0.0), max(1.0 - abs(f - 0.5) * 2.6, 0.0), max(f * 2.2 - 1.2, 0.0));
    c += backdrop(p - bend * k * (1.0 + split * (f - 0.5) * 4.0)) * w;
  }
  c /= vec3(1.72, 1.96, 1.72);
  c *= mix(1.03, 0.62, smoothstep(0.55, 1.0, edge));
  vec3 r = vec3(2.0 * n.z * n.xy, 2.0 * n.z * n.z - 1.0), l = lamp(p);
  float fresnel = 0.03 + 0.75 * pow(edge, 3.5);
  vec3 sky = mix(uC0 * 0.5 + 0.1, vec3(1.15), smoothstep(-0.2, 0.7, r.y));
  c = mix(c, sky, fresnel * 0.75);
  c += 0.95 * pane(r.xy - l.xy * 0.96, vec2(0.13, 0.08), 0.025);
  c += 0.5 * pow(max(dot(vec3(-n.xy, n.z), normalize(l + vec3(0, 0, 0.6))), 0.0), 26.0) * mix(uC1, vec3(1), 0.6);
  return vec4(film(c) * m + under.rgb * (1.0 - m), m + under.a * (1.0 - m));
}`

const neon = `
float buzz(float x) {
  float t = floor(uTime * 17.0), region = floor(x * 2.2);
  float off = step(1.0 - uB * 0.32, hash(vec2(t, region))) * step(0.72 - uB * 0.3, noise(vec2(uTime * 0.7, region * 9.1)));
  return 1.0 - 0.72 * off - 0.05 * uB * sin(uTime * 95.0);
}
vec3 wall(vec2 p) {
  vec2 grid = p * vec2(9.0, 9.0), id = floor(grid), f = fract(grid) - 0.5;
  vec2 q = abs(f); float gap = max(q.x, q.y);
  float seam = smoothstep(0.468, 0.482, gap);
  vec2 bevel = sign(f) * smoothstep(0.4, 0.48, q);
  vec2 tilt = (hash2(id) - 0.5) * 0.10 + bevel * 0.42 + (vec2(noise(p * 26.0), noise(p * 26.0 + 9.0)) - 0.5) * 0.02;
  vec3 tile = uC0 * (0.24 + 0.12 * hash(id + 3.0));
  float d = at(p).x, d2 = at(p + vec2(0.0, -0.045) + tilt * 0.7).x, power = 0.35 + uA * 1.1, on = buzz(p.x);
  float spill = exp(min(d, 0.0) * 5.2), pool = exp(min(d, 0.0) * 13.0);
  vec3 glow = (uC1 * (spill * 0.62 + pool * 0.8) + uC2 * pool * 0.4) * power * on;
  vec3 c = tile * (0.3 + glow * 3.0);
  // The glaze mirrors the tubes, shifted a little differently in every tile.
  float mirror = exp(-abs(d2 - min(uStroke * 0.42, 0.035)) * 42.0);
  c += (uC1 * mirror * 0.5 + uC2 * 0.22 * exp(-abs(d2 + max(uStroke * 0.24, 0.014)) * 60.0)) * power * on * (1.0 - seam);
  c = mix(c, c * 0.32, seam);
  return c * (1.12 - 0.35 * length(p - vec2(uAspect * 0.5, 0.42)));
}
vec3 ground(vec2 p) { return wall(p); }
vec3 tube(float t, float r, vec3 tint, float on) {
  float x = clamp(t / r, 0.0, 1.0), body = smoothstep(1.0, 0.82, t / r), bulge = sqrt(1.0 - x * x);
  vec3 lit = mix(tint * 1.05, mix(tint, vec3(1.0), 0.86), smoothstep(0.35, 0.95, bulge));
  return mix(tint * 0.16 + 0.05 * bulge, lit, on) * body;
}
vec4 shade(vec2 p) {
  float d = at(p).x, on = buzz(p.x), r = clamp(uStroke * 0.15, 0.0045, 0.011);
  float inset = min(uStroke * 0.42, 0.035);
  float t1 = abs(d - inset), t2 = abs(d + max(uStroke * 0.24, 0.014));
  float a1 = smoothstep(1.0, 0.86, t1 / r), r2 = r * 0.72, a2 = smoothstep(1.0, 0.84, t2 / r2);
  float power = 0.4 + uA;
  float halo = on * power * (0.42 * exp(-t1 * 26.0) + 0.5 * exp(-t1 * 90.0));
  float halo2 = on * power * 0.36 * exp(-t2 * 70.0);
  vec3 c = tube(t1, r, uC1, on) * a1 + tube(t2, r2, uC2, on) * a2 * (1.0 - a1);
  float a = max(a1, a2), inner = cover(d);
  // Inside the letters the wall is lit by tube on every side.
  c += (uC1 * halo + uC2 * halo2 + uC1 * inner * 0.06 * power * on) * (1.0 - a);
  return vec4(c, uFlat > 0.5 ? max(a, clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0)) : a);
}`

const thread = `
vec3 ground(vec2 p) {
  vec2 g = p * 150.0; float twill = fract((g.x + g.y) * 0.5), over = fract(g.x);
  float yarn = sin(twill * 3.14159), rib = sin(over * 3.14159);
  float worn = fbm(p * 7.0) * 0.5 + fbm(p * vec2(90.0, 9.0)) * 0.5;
  return uC0 * (0.5 + 0.42 * yarn * (0.65 + 0.35 * rib) + 0.38 * worn) * (1.05 - 0.22 * length(p - vec2(uAspect * 0.5, 0.4)));
}
vec4 shade(vec2 p) {
  Surf s = surf(p);
  float gauge = mix(260.0, 95.0, uA);
  float border = clamp(uStroke * 0.42, 0.010, 0.024), grow = border * 0.45, d = s.d + grow;
  float fray = (streaks(s.q, s.g, gauge * 1.15, border) - 0.5) * 0.007;
  float dark = 0.55 * smoothstep(-0.016, 0.004, at(p - fall(p) * 0.012).x + grow) + 0.25 * shadow(p, 0.03, 0.04);
  float m = cover(d + fray);
  if (m <= 0.0) return vec4(0, 0, 0, dark);
  vec3 l = lamp(p); vec2 q = s.q;
  float band = 1.0 - smoothstep(-0.001, 0.0015, d - border * 1.5 + fray * 1.6);
  // Fill: rows of parallel thread, each stitch dipping back into the cloth.
  vec2 dir = normalize(vec2(1.0, -0.42)), nor = vec2(-dir.y, dir.x);
  float row = dot(q, nor) * gauge * 0.62, id = floor(row), v = fract(row) - 0.5;
  float run = dot(q, dir) * gauge * 0.085 + mod(id, 4.0) * 0.27 + hash(vec2(id, 2.0)) * 0.05, w = fract(run) - 0.5;
  float ply = 0.5 + 0.5 * sin((dot(q, dir) * 2.6 + v * 0.011) * gauge * 4.0);
  float dip = smoothstep(0.5, 0.40, abs(w));
  vec3 fillN = normalize(s.n * vec3(0.75, 0.75, 1.0) + vec3(nor.x, -nor.y, 0) * v * 1.7 + vec3(dir.x, -dir.y, 0) * w * 0.55);
  float fillAo = (0.45 + 0.55 * sqrt(max(1.0 - 4.0 * v * v, 0.0))) * (0.5 + 0.5 * dip);
  // Border: satin stitch, threads lying straight across the edge.
  vec2 along = vec2(-s.g.y, s.g.x); float e = 0.3 / gauge;
  float st = streaks(q, s.g, gauge * 1.15, border * 0.8), st2 = streaks(q + along * e, s.g, gauge * 1.15, border * 0.8);
  float x = clamp(d / (border * 1.5), 0.0, 1.0) * 2.0 - 1.0;
  vec3 bordN = normalize(vec3(-s.g.x * -x * 0.95, s.g.y * -x * 0.95, 0.62) + vec3(along.x, -along.y, 0) * (st - st2) * 5.5);
  float bordAo = (0.5 + 0.9 * smoothstep(0.28, 0.66, st)) * (0.62 + 0.38 * sqrt(max(1.0 - x * x, 0.0)));
  vec3 n = normalize(mix(fillN, bordN, band)); float ao = mix(fillAo, bordAo, band);
  vec3 tint = mix(uC1 * (0.9 + 0.16 * hash(vec2(id, 7.0))) * (0.9 + 0.12 * ply), uC2, band);
  // Thread shines in a line across itself, not in a spot.
  vec3 axis = mix(vec3(dir.x, -dir.y, 0.0), normalize(vec3(s.g.x, -s.g.y, 0.001)), band);
  vec3 half_ = normalize(l + vec3(0, 0, 1));
  float th = dot(normalize(axis + n * 0.25), half_), sheen = pow(max(1.0 - th * th, 0.0), 22.0);
  float lit = max(dot(n, l), 0.0);
  float under = 1.0 - (1.0 - band) * 0.42 * smoothstep(border * 1.0, 0.0, d - border * 1.5);
  vec3 c = tint * (0.24 + 0.92 * lit) * ao * under + (tint * 0.6 + 0.25) * sheen * uB * 0.62 * ao;
  return over(film(c), m, dark);
}`

const fur = `
vec3 ground(vec2 p) { return uC0 * (1.05 - 0.2 * length(p - vec2(uAspect * 0.5, 0.38))); }
vec4 shade(vec2 p) {
  float len = 0.016 + uA * 0.06;
  float dark = 0.36 * shadow(p, 0.03 + len * 0.6, 0.05 + len * 0.5);
  vec4 ground_ = vec4(uC0 * uC1 * 0.12 * dark, dark);
  if (at(p).x < -len * 1.9) return ground_;
  vec2 q0 = warp(p), push = texture(uPush, p / vec2(uAspect, 1.0)).zw;
  float cells = mix(270.0, 190.0, uA), wide = uTexel * 4.0;
  vec3 l = lamp(p);
  // Hair near the rim leans outwards, so the outline is fluffy all the way round.
  vec2 out_ = -vec2(raw(q0 + vec2(wide, 0)).x - raw(q0 - vec2(wide, 0)).x, raw(q0 + vec2(0, wide)).x - raw(q0 - vec2(0, wide)).x) / (2.0 * wide);
  out_ *= 1.0 - smoothstep(-0.2, 0.9, raw(q0).x / uStroke);
  // Combed by slow swirls, gravity, the breeze and your hand.
  vec2 swirl = vec2(fbm(q0 * 3.4 + 3.0), fbm(q0 * 3.4 + 17.0)) - 0.47;
  vec2 comb = swirl * 2.4 + vec2(0.10 * sin(uTime * 1.3 + p.x * 5.0), 0.36) + clamp(push * 0.8, -1.0, 1.0) + out_ * 0.8;
  comb *= min(1.0, 1.15 / (length(comb) + 1e-4));
  float loose = noise(q0 * 9.0), phase = noise(q0 * 14.0) * 6.28;
  const int N = 46;
  for (int i = 0; i <= N; i++) {
    float h = 1.0 - float(i) / float(N);
    float turn = uB * 5.0 * h * (0.5 + loose) + phase;
    vec2 curl = uB * 0.3 * vec2(cos(turn), sin(turn));
    vec2 q = q0 - (comb * h * h + curl * h) * len;
    vec2 f = raw(q);
    float puff = clamp(f.x / uStroke, 0.0, 1.0);
    if (f.x < 0.0) continue;
    vec2 g = q * cells, id = floor(g), j = hash2(id);
    float tall = 0.45 + 0.55 * hash(id + 31.0);
    float strand = length(fract(g) - 0.5 - (j - 0.5) * 0.45);
    float body = 0.6 + 0.4 * smoothstep(0.0, 0.5, puff);
    if (h > tall * body) continue;
    float along = h / (tall * body);
    if (h > 0.02 && strand > 0.48 * (1.0 - along * 0.6)) continue;
    float clump = fbm(q * 13.0);
    vec3 c = mix(uC1 * 0.32, mix(uC1, uC2, smoothstep(0.25, 0.95, along + (clump - 0.5) * 0.7)), smoothstep(0.0, 0.55, along));
    float e = uTexel * 3.0;
    vec2 gu = vec2(raw(q + vec2(e, 0)).y - raw(q - vec2(e, 0)).y, raw(q + vec2(0, e)).y - raw(q - vec2(0, e)).y) / (2.0 * e);
    float k = 0.35 + uPuff;
    vec3 n = normalize(vec3(-gu.x * k * k + comb.x * 0.02, gu.y * k * k - comb.y * 0.02, sqrt(max(2.0 * f.y, 0.0)) * k + 0.004));
    float lit = max(dot(n, l) * 0.6 + 0.4, 0.0);
    vec3 axis = normalize(vec3(comb.x, -comb.y, 0.7));
    float th = dot(axis, normalize(l + vec3(0, 0, 1))), shine = pow(max(1.0 - th * th, 0.0), 14.0);
    c *= (0.35 + 1.05 * lit) * (0.82 + 0.36 * j.x);
    c += uC2 * shine * along * 0.28 * lit;
    return vec4(film(c), 1.0);
  }
  return ground_;
}`

const foil = `
vec3 ground(vec2 p) { return uC0 * (1.05 - 0.16 * length(p - vec2(uAspect * 0.5, 0.38))); }
vec3 rainbow(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
vec4 shade(vec2 p) {
  Surf s = surf(p);
  float trim = 0.004 + uB * min(0.045, uStroke * 0.9);
  float lift = 0.35 + 0.65 * smoothstep(0.0, uAspect, p.x);
  float ds = at(p - fall(p) * (0.006 + 0.022 * lift)).x + trim;
  float dark = 0.4 * smoothstep(-0.03 * lift - 0.004, 0.012, ds) + 0.25 * smoothstep(-0.007, 0.002, at(p - fall(p) * 0.003).x + trim);
  float m = cover(s.d + trim);
  if (m <= 0.0) return vec4(0, 0, 0, dark);
  vec3 l = lamp(p);
  // The sticker isn't quite flat, and the push from your cursor creases it.
  vec2 dent = pushAt(p) * 9.0;
  vec2 bow = vec2(fbm(p * 2.2 + 4.0), fbm(p * 2.2 + 21.0)) - 0.47 + dent;
  vec3 paper = uC2 * (0.9 + 0.22 * dot(bow, vec2(-0.6, -0.8)));
  float inner = cover(s.d);
  vec3 n = normalize(vec3(bow * 0.8, 1.0) + s.n * vec3(1, 1, 0) * uPuff * 0.55);
  vec2 view = n.xy * 1.5 + (p - uLight) * vec2(0.8, 0.95) + 0.05 * vec2(sin(uTime * 0.5), cos(uTime * 0.4));
  float grating = dot(view, normalize(vec2(1.0, 0.62)));
  vec2 g = p * 58.0, id = floor(g), f = fract(g) - 0.5;
  float facet = hash(id), star = smoothstep(0.42, 0.0, abs(f.x) + abs(f.y));
  vec3 spectrum = rainbow(grating * 1.7 + 0.10 * star + 0.07 * facet);
  spectrum = mix(vec3(luma(spectrum)), spectrum, 0.92);
  float band = pow(0.5 + 0.5 * cos(grating * 15.0 + 1.2 * facet * star), 2.0);
  float flash = pow(0.5 + 0.5 * cos((grating * 2.4 + facet) * 6.28318), 26.0) * star;
  vec3 base = uC1 * (0.56 + 0.34 * band);
  vec3 c = mix(base, uC1 * spectrum * 1.45 + spectrum * 0.12, uA * 0.82);
  c += (0.25 + spectrum * 0.6) * band * uA * 0.32 + flash * (0.4 + uA);
  c += 0.45 * pow(max(dot(n, normalize(l + vec3(0, 0, 1))), 0.0), 40.0);
  c *= 0.86 + 0.14 * smoothstep(0.0, 0.006, s.d);
  c = mix(paper, film(c), inner);
  c *= 0.90 + 0.10 * smoothstep(0.0, 0.0035, s.d + trim);
  return over(c, m, dark);
}`

const magma = `
vec3 cracks(vec2 x) {
  vec2 n = floor(x), f = fract(x), mg, mr; float md = 8.0; vec2 cell = vec2(0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), r = g + 0.5 + 0.42 * sin(uTime * 0.12 + 6.2831 * hash2(n + g)) - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; cell = n + g; }
  }
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(i, j), r = g + 0.5 + 0.42 * sin(uTime * 0.12 + 6.2831 * hash2(n + g)) - f;
    if (dot(mr - r, mr - r) > 0.00001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(md, hash(cell), hash(cell + 9.0));
}
vec3 ground(vec2 p) {
  float d = at(p).x, rock = fbm(p * 9.0) * 0.6 + fbm(p * 34.0) * 0.4, beat = 0.9 + 0.1 * sin(uTime * 0.9);
  vec3 c = uC0 * (0.55 + 0.8 * rock) * (1.05 - 0.3 * length(p - vec2(uAspect * 0.5, 0.4)));
  float heat = (0.35 + uA) * beat;
  c += uC1 * heat * (0.30 * exp(min(d, 0.0) * 8.0) + 0.5 * exp(min(d, 0.0) * 38.0)) * (0.4 + 0.9 * rock);
  return c;
}
vec4 shade(vec2 p) {
  Surf s = surf(p);
  float m = cover(s.d + (fbm(s.q * 60.0) - 0.47) * 0.006);
  vec3 sparks = vec3(0);
  for (int i = 0; i < 3; i++) {
    float k = float(i), size = 13.0 + k * 6.0;
    vec2 q = p * size + vec2(sin(p.y * 6.0 + uTime + k) * 0.6, uTime * (1.3 + k * 0.6)), id = floor(q), j = hash2(id + k * 51.0);
    float r = length(fract(q) - 0.25 - 0.5 * j), home = exp(min(at(p + vec2(0.0, 0.09)).x, 0.0) * 9.0);
    sparks += mix(uC1, uC2, j.y) * step(0.80 - uA * 0.12, hash(id + k * 7.0)) * (smoothstep(0.075, 0.0, r) * 2.4 + 0.16 * exp(-r * 9.0)) * home * (0.4 + uA) * (0.5 + 0.5 * sin(uTime * 5.0 + j.x * 40.0));
  }
  if (m <= 0.0) return vec4(sparks, uFlat > 0.5 ? clamp(max(sparks.r, max(sparks.g, sparks.b)), 0.0, 1.0) : 0.0);
  vec2 flow = vec2(fbm(s.q * 5.0 + uTime * 0.05), fbm(s.q * 5.0 - uTime * 0.05 + 8.0)) - 0.47;
  vec3 v = cracks((s.q + flow * 0.05) * mix(9.0, 24.0, uB) * clamp(0.075 / uStroke, 0.8, 1.7));
  float heat = 0.3 + uA * 1.1, wide = (0.05 + 0.20 * uA) * (0.55 + 0.9 * fbm(s.q * 7.0 + uTime * 0.12));
  float seam = smoothstep(wide, 0.0, v.x), core = smoothstep(wide * 0.5, 0.0, v.x);
  float bump = fbm(s.q * 44.0) , e = 0.004;
  vec2 rough = vec2(fbm((s.q + vec2(e, 0)) * 44.0) - bump, fbm((s.q + vec2(0, e)) * 44.0) - bump) / e * 0.02;
  vec3 n = normalize(s.n + vec3(-rough.x, rough.y, 0.0) * 1.1 + vec3(0.0, 0.0, -0.25 * smoothstep(0.25, 0.0, v.x)));
  float lit = max(dot(n, lamp(p)), 0.0);
  vec3 crust = (uC0 * 0.55 + 0.012) * (0.25 + 1.7 * lit * (0.6 + 0.8 * v.y)) + 0.10 * pow(lit, 14.0);
  vec3 lava = mix(uC1 * 0.9, uC2 * 1.25, core);
  float under = exp(-v.x * 7.0) * heat * 0.75;
  float rim = pow(1.0 - s.n.z, 3.0) * heat * 0.55;
  vec3 c = crust + uC1 * (under * 0.55 + rim);
  c = mix(c, lava * (0.75 + heat * 0.5), seam);
  return vec4(film(c) * m + sparks, m);
}`

const print = `
vec3 ground(vec2 p) {
  float fibre = fbm(p * vec2(60.0, 140.0)) * 0.5 + noise(p * 420.0) * 0.5;
  return uC0 * (0.95 + 0.09 * (fibre - 0.5));
}
float screen(vec2 q, float angle, float pitch, float tone, float soft) {
  float c = cos(angle), s = sin(angle); vec2 g = mat2(c, -s, s, c) * q * pitch, f = fract(g) - 0.5;
  float r = sqrt(clamp(tone, 0.0, 1.0)) * 0.74;
  return smoothstep(soft, -soft, length(f) - r);
}
float tone(Surf s, vec2 p) { return 1.0 - max(dot(s.n, lamp(p)), 0.0); }
vec4 shade(vec2 p) {
  float pitch = mix(120.0, 34.0, uA), soft = pitch * 1.3 / uRes.y, slip = uB * 0.024;
  // Two trips through the press that never quite line up.
  vec2 p1 = p + slip * vec2(0.8, 0.45), p2 = p - slip * vec2(0.6, 0.55);
  Surf one = surf(p1), two = surf(p2);
  float wear1 = smoothstep(0.24, 0.40, fbm(p * 32.0) + 0.17 * noise(p * 260.0) + 0.05), wear2 = smoothstep(0.23, 0.38, fbm(p * 28.0 + 40.0) + 0.17 * noise(p * 300.0) + 0.05);
  float t1 = 0.42 + 0.62 * smoothstep(0.05, 0.55, tone(one, p1));
  float ink1 = cover(one.d) * screen(p1, 0.26, pitch, t1, soft) * wear1;
  float t2 = smoothstep(0.30, 0.98, tone(two, p2));
  float ink2 = cover(two.d) * screen(p2, 1.31, pitch, t2, soft) * step(0.02, t2) * wear2;
  float drop = at(p2 - fall(p) * 0.035).x, lines = smoothstep(soft, -soft, abs(fract((p2.x + p2.y) * pitch * 0.55) - 0.5) - 0.21);
  ink2 = max(ink2, cover(drop) * (1.0 - cover(two.d)) * lines * wear2);
  // Riso ink is see-through: where both land, they multiply.
  vec3 c = mix(vec3(1.0), uC1, ink1 * 0.96) * mix(vec3(1.0), uC2, ink2 * 0.94);
  float a = max(ink1, ink2);
  if (uFlat > 0.5) return vec4(c * a, a);
  return vec4(ground(p) * c * step(0.001, a), step(0.001, a));
}`

const ascii = `
vec3 ground(vec2 p) { return uC0; }
vec4 shade(vec2 p) {
  float rows = floor(mix(110.0, 34.0, uA)); vec2 cell = vec2(0.6, 1.0) / rows, id = floor(p / cell), mid = (id + 0.5) * cell;
  Surf s = surf(mid);
  float lit = 0.0;
  if (s.d > -cell.y * 0.12) {
    vec3 r = vec3(2.0 * s.n.z * s.n.xy, 2.0 * s.n.z * s.n.z - 1.0), l = lamp(mid);
    lit = 0.2 + 0.72 * max(dot(s.n, l), 0.0) + 0.5 * pow(max(dot(r, l), 0.0), 9.0);
  }
  float hum = 0.0;
  if (lit == 0.0) {
    float wake = length(pushAt(mid)) * 26.0;
    hum = clamp(wake, 0.0, 0.5) + 0.12 * step(0.965, hash(id + floor(uTime * 1.5 + hash(id) * 9.0)));
  }
  float value = clamp(max(lit, hum), 0.0, 1.0), pick = floor(value * 10.99);
  float tick = floor(uTime * 9.0 + hash(id) * 20.0);
  if (value > 0.0 && hash(id + tick * 1.7) < uB * 0.2) pick = floor(hash(id - tick) * 9.99) + 1.0;
  vec2 f = fract(p / cell);
  float ink = textureLod(uGlyphs, vec2((pick + f.x) / 11.0, f.y), max(0.0, log2(80.0 / (cell.y * uRes.y)))).r;
  vec3 c = mix(uC1, uC2, smoothstep(0.62, 0.95, lit)) ;
  c = mix(mix(uC0, c, 0.45), c, step(0.001, lit) * smoothstep(0.0, 0.5, lit));
  float a = ink * step(0.5, pick);
  return vec4(c * a, a);
}`

const BODIES: Record<MaterialId, string> = { chrome, balloon, glass, neon, thread, fur, foil, magma, print, ascii }

export const materialShader = (material: MaterialId) => COMMON + BODIES[material] + MAIN
