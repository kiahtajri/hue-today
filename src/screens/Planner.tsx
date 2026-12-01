import { Check, ChevronLeft, ChevronRight, Heart, Pencil, Sparkles, Trash2, RotateCw, CalendarPlus } from 'lucide-react'
import { useState } from 'react'
import { MiniPalette } from '../components/art'
import { PlanSheet } from '../components/sheets'
import { ActivityPicker, LinePicker } from '../components/LinePicker'
import { Confirm, PageTitle, Sheet } from '../components/ui'
import { describeLine } from '../data/lines'
import { addDays, longDate, shortDate, weekday, weekOf } from '../lib/dates'
import { toast } from '../lib/toast'
import { clearDay, generateFor, generateWeek, planOutfit, setLine, setPrefs, setStatus, snapshotDay } from '../state/actions'
import { useStore } from '../state/store'
import type { Outfit } from '../types'

export function Planner({ today, onOpen }: { today: string; onOpen: (d: string) => void }) {
  const [offset, setOffset] = useState(0)
  const days = useStore((s) => s.days)
  const saved = useStore((s) => s.saved)
  const line = useStore((s) => s.prefs.line)
  const activity = useStore((s) => s.prefs.activity)
  const [remix, setRemix] = useState<string | null>(null)
  const [choosing, setChoosing] = useState<string | null>(null)
  const [plan, setPlan] = useState<Outfit | null>(null)
  const week = weekOf(addDays(today, offset * 7))
  const empty = week.filter((d) => d >= today && !days[d]).length
  const title = offset === 0 ? 'This week' : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : `${shortDate(week[0])} – ${shortDate(week[6])}`

  const one = (d: string) => {
    const undo = snapshotDay(d)
    const r = generateFor(d, { status: 'planned' })
    if (r.ok) toast(`${r.value.name} for ${weekday(d)}.`, { label: 'Undo', run: undo })
    else toast(r.message)
  }
  const all = () => {
    const undos = week.filter((d) => !days[d]).map(snapshotDay)
    const r = generateWeek(week)
    if (r.error) toast(r.error)
    else toast(`Painted ${r.filled} ${r.filled === 1 ? 'day' : 'days'}.`, { label: 'Undo', run: () => undos.reverse().forEach((u) => u()) })
  }
  return (
    <>
      <PageTitle title="weekly planner" note="a whole week of little palettes.">
        <button className="btn btn-butter" onClick={all} disabled={!empty}><Sparkles size={18} aria-hidden="true" /> {empty ? `Paint ${empty === 1 ? 'the empty day' : `${empty} empty days`}` : 'This week is full'}</button>
      </PageTitle>
      <section className="card mb-4 p-4" aria-label="New outfits will be">
        <div className="grid items-end gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-sm font-bold text-muted">New outfits will be</p>
            <LinePicker value={line} onChange={setLine} />
          </div>
          {line === 'sport' && <ActivityPicker value={activity} onChange={(a) => setPrefs({ activity: a })} />}
        </div>
      </section>
      <div className="mb-4 flex items-center justify-between">
        <button className="icon-btn" aria-label="Previous week" onClick={() => setOffset(offset - 1)}><ChevronLeft /></button>
        <div className="text-center">
          <h2 className="text-2xl font-semibold" aria-live="polite">{title}</h2>
          <p className="text-sm text-muted">{shortDate(week[0])} to {shortDate(week[6])}</p>
          {offset !== 0 && <button className="btn btn-soft" onClick={() => setOffset(0)}>Back to this week</button>}
        </div>
        <button className="icon-btn" aria-label="Next week" onClick={() => setOffset(offset + 1)}><ChevronRight /></button>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {week.map((d, i) => {
          const e = days[d]
          const past = d < today
          return (
            <li key={d} className={`card day-edge day-${i} flex flex-col p-4 ${d === today ? 'ring-2 ring-[var(--pink)]' : ''}`}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xl font-semibold">{weekday(d)}</h3>
                <span className="text-sm text-muted">{shortDate(d)}{d === today && ' · today'}</span>
              </div>
              {e ? (
                <>
                  <button className="my-2 flex items-center gap-3 rounded-2xl text-left" onClick={() => onOpen(d)} aria-label={`Open ${e.outfit.name}, ${longDate(d)}`}>
                    <MiniPalette outfit={e.outfit} size="h-12 w-12" />
                  </button>
                  <p className="font-serif text-lg font-semibold leading-tight">{e.outfit.name}</p>
                  <p className="text-sm text-muted">{e.status === 'worn' ? 'Worn' : e.status === 'planned' ? (past ? 'Was planned' : 'Planned') : past ? 'Suggested' : 'Suggested, not kept yet'}{e.outfit.line !== 'everyday' && ` · ${describeLine(e.outfit)}`}</p>
                  <div className="-mb-1 -ml-2 mt-auto flex flex-wrap pt-1">
                    <button className="icon-btn" onClick={() => onOpen(d)} aria-label={`${past ? 'View' : 'Edit'} ${weekday(d)}`} title={past ? 'View' : 'Edit colours'}><Pencil size={18} /></button>
                    {d <= today && <button className="icon-btn" aria-pressed={e.status === 'worn'} onClick={() => setStatus(d, e.status === 'worn' ? 'planned' : 'worn')} aria-label={`Mark ${weekday(d)} as worn`} title="Worn"><Check size={18} /></button>}
                    {!past && <button className="icon-btn" onClick={() => (e.status === 'draft' ? one(d) : setRemix(d))} aria-label={`New outfit for ${weekday(d)}`} title="New outfit"><RotateCw size={18} /></button>}
                    {!past && saved.length > 0 && <button className="icon-btn" onClick={() => setChoosing(d)} aria-label={`Choose a saved outfit for ${weekday(d)}`} title="From saved"><Heart size={18} /></button>}
                    <button className="icon-btn" onClick={() => setPlan(e.outfit)} aria-label={`Copy ${e.outfit.name} to another day`} title="Copy to another day"><CalendarPlus size={18} /></button>
                    {!past && <button className="icon-btn" onClick={() => { const undo = snapshotDay(d); clearDay(d); toast(`${weekday(d)} is clear again.`, { label: 'Undo', run: undo }) }} aria-label={`Clear ${weekday(d)}`} title="Clear day"><Trash2 size={18} /></button>}
                  </div>
                </>
              ) : past ? <p className="hand py-6 text-center">a quiet day</p> : (
                <div className="flex flex-1 flex-col justify-center gap-1 py-3">
                  <button className="btn" onClick={() => one(d)}><Sparkles size={16} aria-hidden="true" /> Generate</button>
                  {saved.length > 0 && <button className="btn btn-soft" onClick={() => setChoosing(d)}>Choose from saved</button>}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {remix && <Confirm title="Mix something new?" note={`${days[remix]?.outfit.name ?? 'This outfit'} is kept for ${weekday(remix)}. It will stay in your history.`} yes="Mix a new one" onYes={() => one(remix)} onClose={() => setRemix(null)} />}
      {plan && <PlanSheet outfit={plan} today={today} onClose={() => setPlan(null)} />}
      {choosing && (
        <Sheet title="From your collection" note={`Choose an outfit for ${longDate(choosing)}.`} onClose={() => setChoosing(null)}>
          <ul className="grid gap-2">
            {saved.map((x) => (
              <li key={x.id}>
                <button className="btn w-full !justify-between" onClick={() => {
                  const undo = snapshotDay(choosing)
                  planOutfit(choosing, x.outfit); setChoosing(null)
                  toast(`${x.outfit.name} for ${weekday(choosing)}.`, { label: 'Undo', run: undo })
                }}><span className="text-left">{x.outfit.name}</span><MiniPalette outfit={x.outfit} /></button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  )
}
