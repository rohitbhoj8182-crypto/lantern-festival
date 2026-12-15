import { useEffect, useRef } from 'react'
import { COLORS } from '../colors.js'

const PAL = {
  k: '#5a1a0e', R: '#e8432a', r: '#ff7a3a', Y: '#ffd76a', W: '#fff4c8', g: '#ffb53b',
  p: '#ff8fb0', P: '#ffc2d4', b: '#3a6fb0', w: '#f4ecff', e: '#2a1840', n: '#ff9ab0',
}

export const SPRITES = {
  sky: [
    '...kkkk...',
    '..kRRRRk..',
    '.kRrrrrRk.',
    '.RrrYYrrR.',
    '.RrYYYYrR.',
    '.RrYWWYrR.',
    '.RrYWWYrR.',
    '.RrYYYYrR.',
    '.RrrYYrrR.',
    '.kRrrrrRk.',
    '..kkkkkk..',
    '....YY....',
    '....W.....',
  ],
  round: [
    '.....kk.....',
    '.....gg.....',
    '...gggggg...',
    '..RRRRRRRR..',
    '.RRrRRRRrRR.',
    'RRrrRYYRrrRR',
    'RRrRYWWYRrRR',
    'RRrRYWWYRrRR',
    'RRrrRYYRrrRR',
    '.RRrRRRRrRR.',
    '..RRRRRRRR..',
    '...gggggg...',
    '....g..g....',
    '....g..g....',
    '....g..g....',
  ],
  lotus: [
    '......YY......',
    '.....YWWY.....',
    '...p.YWWY.p...',
    '..pPp.YY.pPp..',
    '.pPPPp..pPPPp.',
    'pPPPPPppPPPPPp',
    '.pPPPPPPPPPPp.',
    '..gggggggggg..',
    '.bbbbbbbbbbbb.',
    'b.bb.bbbb.bb.b',
  ],
  rabbit: [
    '...w.....w....',
    '..wn.....wn...',
    '..wn.....wn...',
    '..ww....ww....',
    '...wwwwwww....',
    '..wwwwwwwwww..',
    '.wwewwwwwwwww.',
    '.wwwwwYYwwwwww',
    'nwwwwwYWYwwwww',
    '.wwwwwwYwwwww.',
    '..wwwwwwwwww..',
    '...e.....e....',
    '..ege...ege...',
  ],
}

export default function Sprite({ name, scale = 6, color }) {
  const ref = useRef(null)
  useEffect(() => {
    const map = SPRITES[name], cv = ref.current, cx = cv.getContext('2d')
    const pal = { ...PAL, ...(COLORS[color]?.sprite || {}) }
    cv.width = map[0].length; cv.height = map.length
    map.forEach((row, y) => [...row].forEach((c, x) => {
      if (pal[c]) { cx.fillStyle = pal[c]; cx.fillRect(x, y, 1, 1) }
    }))
  }, [name, color])
  const map = SPRITES[name]
  return (
    <canvas ref={ref} className="sprite" aria-hidden="true"
      style={{ width: map[0].length * scale, height: map.length * scale }} />
  )
}
