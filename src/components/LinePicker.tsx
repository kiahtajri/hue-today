import { ChevronDown, Dumbbell, Shirt } from 'lucide-react'
import { ACTIVITY_LABEL, LINE_INFO } from '../data/lines'
import { ACTIVITIES, LINES, type Activity, type Line } from '../types'

const ICONS: Record<Line, typeof Shirt> = { everyday: Shirt, sport: Dumbbell }

/** Outfit style. Tiles come from LINES, so a new style appears here by itself. */
export function LinePicker({ value, onChange, className = '' }: { value: Line; onChange: (l: Line) => void; className?: string }) {
  return (
    <div className={`grid grid-cols-2 gap-2 ${className}`} role="group" aria-label="Outfit style">
      {LINES.map((l) => {
        const Icon = ICONS[l]
        return (
          <button key={l} aria-pressed={value === l} onClick={() => onChange(l)}
            className={`flex min-h-[62px] flex-col items-center justify-center gap-0.5 rounded-[22px_20px_24px_19px] border-2 px-2 py-1.5 font-bold leading-tight transition-colors ${value === l ? 'border-[var(--ink)]' : 'border-transparent'}`}
            style={{ background: `color-mix(in srgb, ${LINE_INFO[l].wash} ${value === l ? 46 : 22}%, var(--paper))` }}>
            <Icon size={21} strokeWidth={1.9} aria-hidden="true" />{LINE_INFO[l].label}
          </button>
        )
      })}
    </div>
  )
}

export const ActivityPicker = ({ value, onChange, className = '' }: { value: Activity; onChange: (a: Activity) => void; className?: string }) => (
  <label className={`block text-sm font-bold ${className}`}>Activity
    <span className="relative mt-1 block">
    <select className="field appearance-none !pr-10 font-bold" value={value} onChange={(e) => onChange(e.target.value as Activity)}>
      {ACTIVITIES.map((a) => <option key={a} value={a}>{ACTIVITY_LABEL[a]}</option>)}
    </select>
    <ChevronDown size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
    </span>
  </label>
)
