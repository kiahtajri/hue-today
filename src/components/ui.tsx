import { X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { dismissToast, runToastAction, useToast } from '../lib/toast'

/** A glass sheet. Uses the native dialog, so focus trapping and Escape come for free. */
export function Sheet({ title, note, onClose, children }: { title: string; note?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    const back = document.activeElement as HTMLElement | null
    if (!d.open) d.showModal()
    return () => { d.close(); back?.focus?.({ preventScroll: true }) }
  }, [])
  return (
    <dialog ref={ref} className="sheet glass" aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return
        const r = e.currentTarget.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose()
      }}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 id={id} tabIndex={-1} autoFocus className="text-2xl font-semibold">{title}</h2>
          {note && <p className="mt-1 text-muted">{note}</p>}
        </div>
        <button className="icon-btn -mr-2 -mt-1" onClick={onClose} aria-label="Close"><X size={20} /></button>
      </div>
      {children}
    </dialog>
  )
}

export function Confirm({ title, note, yes, onYes, onClose }: { title: string; note: string; yes: string; onYes: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} note={note} onClose={onClose}>
      <div className="flex flex-wrap justify-end gap-2">
        <button className="btn" onClick={onClose}>Never mind</button>
        <button className="btn btn-pink" onClick={() => { onClose(); onYes() }}>{yes}</button>
      </div>
    </Sheet>
  )
}

/** A radio group drawn as soft chips, with arrow-key support. */
export function Chips<T extends string>({ label, options, value, onChange, text, className = '' }: {
  label: string; options: readonly T[]; value: T; onChange: (v: T) => void; text: (v: T) => string; className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const move = (step: number) => {
    const i = (options.indexOf(value) + step + options.length) % options.length
    onChange(options[i])
    ;(ref.current?.children[i] as HTMLElement | undefined)?.focus()
  }
  return (
    <div ref={ref} role="radiogroup" aria-label={label} className={`flex flex-wrap gap-2 ${className}`}
      onKeyDown={(e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
        if (step) { e.preventDefault(); move(step) }
      }}>
      {options.map((o) => (
        <button key={o} role="radio" aria-checked={o === value} tabIndex={o === value ? 0 : -1} className="chip" onClick={() => onChange(o)}>{text(o)}</button>
      ))}
    </div>
  )
}

export function Switch({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-1.5">
      <label htmlFor={id}>
        <span className="block font-bold">{label}</span>
        {note && <span className="block text-sm text-muted">{note}</span>}
      </label>
      <button id={id} role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)} />
    </div>
  )
}

export function Toasts() {
  const t = useToast()
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[calc(6.4rem+env(safe-area-inset-bottom))] z-40 flex justify-center lg:bottom-8">
        {t && (
          <motion.div key={t.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }}
            className="glass pointer-events-auto flex max-w-lg items-center gap-2 rounded-3xl py-2 pl-5 pr-2 font-bold" style={{ '--glass': 'color-mix(in srgb, var(--paper) 90%, transparent)' } as React.CSSProperties}>
            <span className="py-1.5">{t.text}</span>
            {t.action && <button className="btn btn-pink" onClick={() => runToastAction(t.id)}>{t.action.label}</button>}
            <button className="icon-btn" aria-label="Dismiss message" onClick={dismissToast}><X size={17} /></button>
          </motion.div>
        )}
    </div>
  )
}

export const PageTitle = ({ title, note, children }: { title: string; note: string; children?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-[2rem] font-semibold sm:text-4xl">{title}</h1>
      <p className="hand mt-1">{note}</p>
    </div>
    {children}
  </div>
)
