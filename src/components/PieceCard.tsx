import { Lock, LockOpen, Palette, RotateCw } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { GARMENT_LABEL } from '../data/moods'
import { SLOT_LABEL, SLOTS, type Piece, type Slot } from '../types'
import { GarmentArt, Swatch } from './art'

interface Props {
  slot: Slot; piece: Piece; index: number; editable: boolean; showHex: boolean
  onSwap: () => void; onChoose: () => void; onLock: () => void; onGarment?: () => void
}

export function PieceCard({ slot, piece, index, editable, showHex, onSwap, onChoose, onLock, onGarment }: Props) {
  const label = SLOT_LABEL[slot]
  const { paint, garment, locked } = piece
  const art = (
    <AnimatePresence initial={false}>
      <motion.span key={garment} className="absolute inset-0" initial={{ opacity: 0, scale: 0.7, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ type: 'spring', stiffness: 300, damping: 18, delay: index * 0.07 }}>
        <GarmentArt kind={garment} hex={paint.hex} className="h-full w-full" />
      </motion.span>
    </AnimatePresence>
  )
  // A new colour blends in where the old one was (see .morph), with a little squish to say so.
  const blob = useRef<HTMLDivElement>(null)
  const shown = useRef(paint.id)
  useEffect(() => {
    if (shown.current === paint.id) return
    shown.current = paint.id
    if (document.documentElement.dataset.motion === 'less') return
    blob.current?.animate?.([{ scale: 1 }, { scale: 0.86 }, { scale: 1.06 }, { scale: 1 }], { duration: 600, delay: index * 70, easing: 'ease-in-out' })
  }, [paint.id, index])
  return (
    <motion.li className="flex min-w-0 flex-col items-center text-center" initial={{ opacity: 0, y: 22, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 20, delay: index * 0.07 }}>
      <div className="morph relative w-full max-w-[200px] pb-[8%]" style={{ '--morph-delay': `${index * 0.07}s` } as CSSProperties}>
        <motion.div initial={{ scale: 0.82, rotate: -5 }} animate={{ scale: 1, rotate: [-1.5, 1, -0.5, 1.5][SLOTS.indexOf(slot)] }} transition={{ type: 'spring', stiffness: 320, damping: 15 }} className="w-[76%]">
          <div ref={blob}><Swatch hex={paint.hex} variant={SLOTS.indexOf(slot) + 1} className="block aspect-square w-full" /></div>
        </motion.div>
        {/* The sticker overlaps only the swatch's corner, so its centre stays clear. */}
        <div className="absolute -bottom-1 -right-[3%] aspect-square w-[58%]">
          {onGarment && editable
            ? <button className="relative h-full w-full transition-transform hover:-rotate-3" onClick={onGarment} aria-label={`${label}: ${GARMENT_LABEL[garment]}. Show another kind`} title="Show another kind">{art}</button>
            : <span className="relative block h-full w-full">{art}</span>}
        </div>
        {locked && <span className="glass absolute left-0 top-0 grid h-8 w-8 place-items-center rounded-full" aria-hidden="true"><Lock size={15} /></span>}
      </div>
      <h3 className="mt-1 text-lg font-semibold">{label}</h3>
      <p className="text-sm text-muted">{GARMENT_LABEL[garment]}</p>
      <p className="min-h-[1.5em] font-bold leading-tight">{paint.name}</p>
      {showHex && <p className="text-sm tabular-nums text-muted">{paint.hex}</p>}
      {editable && (
        <>
          <button className="btn mt-2 !px-4" disabled={locked} onClick={onSwap} aria-label={`Quick swap ${label.toLowerCase()} colour`}><RotateCw size={16} aria-hidden="true" /> Swap</button>
          <div className="mt-0.5 flex">
            <button className="icon-btn" disabled={locked} onClick={onChoose} aria-label={`Choose ${label.toLowerCase()} colour`} title="Choose a colour"><Palette size={19} /></button>
            <button className="icon-btn" aria-pressed={locked} onClick={onLock} aria-label={`${locked ? 'Unlock' : 'Lock'} ${label.toLowerCase()} colour`} title={locked ? 'Unlock' : 'Lock'}>{locked ? <Lock size={19} /> : <LockOpen size={19} />}</button>
          </div>
        </>
      )}
    </motion.li>
  )
}
