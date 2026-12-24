'use client'

import Stage from './stage'
import { useSharedDesign } from './studio'

export default function Embed() {
  useSharedDesign()
  return <div className="fixed inset-0"><Stage editable={false} /></div>
}
