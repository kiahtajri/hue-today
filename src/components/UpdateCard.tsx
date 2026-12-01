import { motion } from 'motion/react'
import { useState } from 'react'
import { blob } from '../art/paint'
import { updateLater, updateNow, useUpdateReady } from '../lib/update'
import { Sparkle } from './art'

const PETALS = ['#FFD34F', '#9BD067', '#7CC3F5', '#C9AEF5', '#FF94B4']

const Flower = () => (
  <div className="relative h-16 w-16 flex-none" aria-hidden="true">
    <svg viewBox="0 0 100 100" className="h-full w-full">
      {PETALS.map((c, i) => (
        <g key={c} transform={`rotate(${i * 72 + 12} 50 50) translate(28 2) scale(.44)`}>
          <path d={blob(50 + i, 9, 0.14)} fill={c} />
          <path d="M24 34C34 18 60 16 74 28C60 24 40 26 28 42Z" fill="#fff" opacity="0.35" />
        </g>
      ))}
      <circle cx="50" cy="50" r="12" fill="#FFFAF0" />
    </svg>
    <Sparkle className="twinkle absolute -right-2 -top-1 h-6 w-6" />
  </div>
)

/** Sits politely at the top: it takes no focus, blocks nothing, and waits as long as needed. */
export function UpdateCard() {
  const ready = useUpdateReady()
  const [busy, setBusy] = useState(false)
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 flex justify-center">
      {ready && (
        <motion.div initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 22 }}
          className="glass pointer-events-auto w-full max-w-md rounded-[34px_30px_36px_28px] p-4 sm:p-5" style={{ '--glass': 'color-mix(in srgb, var(--paper) 90%, transparent)', backgroundColor: 'color-mix(in srgb, var(--paper) 94%, transparent)' } as React.CSSProperties}>
          <div className="flex items-center gap-4">
            <Flower />
            <div>
              <p className="font-serif text-2xl font-semibold italic leading-tight">a little refresh!</p>
              <p className="text-muted">Something lovely has been added to hue today.</p>
            </div>
          </div>
          <button className="btn btn-pink mt-3 w-full !min-h-12 !text-lg" disabled={busy} onClick={() => { setBusy(true); updateNow() }}>{busy ? 'Updating...' : 'Update now'} <span aria-hidden="true">✧</span></button>
          <button className="btn btn-soft mt-1 w-full" disabled={busy} onClick={updateLater}>Maybe later</button>
        </motion.div>
      )}
    </div>
  )
}
