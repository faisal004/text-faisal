
```
██████████      ██████      ██████████      ████████      ██████      ██
██░░░░░░░░░░  ██  ░░░░██      ░░██░░░░░░  ██  ░░░░░░░░  ██  ░░░░██    ██░░
██░░          ██░░    ██░░      ██░░      ██░░          ██░░    ██░░  ██░░
████████      ██████████░░      ██░░        ██████      ██████████░░  ██░░
██░░░░░░░░    ██░░░░░░██░░      ██░░          ░░░░██    ██░░░░░░██░░  ██░░
██░░          ██░░    ██░░      ██░░              ██░░  ██░░    ██░░  ██░░
██░░          ██░░    ██░░  ██████████    ████████  ░░  ██░░    ██░░  ██████████
  ░░            ░░      ░░    ░░░░░░░░░░    ░░░░░░░░      ░░      ░░    ░░░░░░░░░░
```

# Type Lab

Type anything and see it made of something. Push the letters around, move the lamp, and take the result with you.

- **Ten materials**, each a WebGL shader: chrome, balloon, glass, neon, thread, fur, sticker, magma, print and ASCII
- **Letters with real depth.** Every keystroke becomes a distance field and an inflated surface, worked out in a web worker, and the old shape melts into the new one
- **Jelly physics.** The words give way to your cursor and spring back
- **A lamp you can drag**, eight typefaces, five colorways per material or your own colors, four kinds of movement
- **Export** a 4K PNG (with or without the background), a six-second video, a live embed, or plain ASCII characters
- **Share links** hold the whole design, with no account or server
- Emoji and any script your device has a font for; undo and redo; reduced-motion support

Two more tools share the same look:

- **[ASCII banners](https://text.uicraft.in/ascii)**: nine typefaces and ten kinds of character, from blocks and braille to your own words, copied plain, for a README or as a code comment
- **[Gradient text](https://text.uicraft.in/text)**: slide colors along a bar, add or pull off up to six, and copy Tailwind classes or CSS

```bash
npm install
npm run dev
```

| Where | What |
| --- | --- |
| `lib/type/shaders.ts` | The materials |
| `lib/type/field.worker.ts` | Letters to depth |
| `lib/type/engine.ts` | Drawing, morphing and jelly |
| `lib/type/layout.ts` | Line breaking and the caret |
| `lib/ascii`, `lib/gradient` | Banner drawing, and gradient code output |
| `components` | The interface |
