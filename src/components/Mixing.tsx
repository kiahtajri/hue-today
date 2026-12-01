import { motion } from 'motion/react'
import { blob } from '../art/paint'
import { Sparkle } from './art'

export const MIX_MS = 1250
export const MESSAGES = ['mixing a little magic...', 'finding your colours...', "painting today's mood...", 'a little colour therapy...', 'something lovely is coming...', 'getting your wardrobe together...']
const PASTELS = ['#DFB7C4', '#EDE0A6', '#B9C3A6', '#B7CBE0']

/** Four blobs bounce in, swirl like paint on a palette, then part ways towards their cards. */
export function Mixing({ message, colours, wide }: { message: string; colours: string[]; wide: boolean }) {
  const n = colours.length
  return (
    <motion.div className="absolute inset-0 z-10 overflow-hidden" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} aria-hidden="true">
      {colours.map((hex, i) => {
        const a = (i / n) * Math.PI * 2
        const at = (turn: number, r: number) => [50 + Math.cos(a + turn) * r * (wide ? 0.6 : 1.5), 44 + Math.sin(a + turn) * r]
        const p = [at(0, 8), at(0, 13), at(2.2, 9), at(4.4, 12), at(6.28, 8)]
        const end = wide ? [((i + 0.5) / n) * 100, 48] : [i % 2 ? 75 : 25, i < 2 ? 25 : 75]
        return (
          <motion.div key={i} className="absolute -ml-12 -mt-12 h-24 w-24 sm:-ml-16 sm:-mt-16 sm:h-32 sm:w-32"
            initial={{ left: `${p[0][0]}%`, top: '-10%', scale: 0.4 }}
            animate={{ left: [...p.map((x) => `${x[0]}%`), `${end[0]}%`], top: ['-10%', ...p.slice(1).map((x) => `${x[1]}%`), `${end[1]}%`], scale: [0.4, 1.1, 0.9, 1, 0.85, 1.15], rotate: [0, 40, 140, 250, 330, 360] }}
            transition={{ duration: MIX_MS / 1000, times: [0, 0.16, 0.3, 0.44, 0.58, 0.94], ease: 'easeInOut', delay: i * 0.02 }}>
            <svg viewBox="0 0 100 100" className="h-full w-full">
            <motion.path d={blob(40 + i, 9, 0.2)} initial={{ fill: PASTELS[i] }} animate={{ fill: [PASTELS[i], PASTELS[i], hex] }} transition={{ duration: MIX_MS / 1000, times: [0, 0.55, 0.95] }} opacity={0.94} />
            <path d="M28 30C38 22 56 20 68 28C56 26 42 27 30 36Z" fill="#fff" opacity="0.45" />
          </svg>
          </motion.div>
        )
      })}
      {[[30, 24], [70, 22], [62, 66], [36, 64], [50, 14]].map(([x, y], i) => (
        <motion.div key={i} className="absolute h-6 w-6" style={{ left: `${x}%`, top: `${y}%` }} initial={{ scale: 0 }} animate={{ scale: [0, 1.1, 0], rotate: [0, 35] }} transition={{ duration: 0.6, delay: 0.3 + i * 0.1 }}><Sparkle /></motion.div>
      ))}
      <motion.p className="hand absolute inset-x-0 bottom-[6%] text-center !text-2xl" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: MIX_MS / 1000, times: [0, 0.15, 0.8, 1] }}>{message}</motion.p>
    </motion.div>
  )
}
