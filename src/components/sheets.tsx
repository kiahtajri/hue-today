import { Ban, Download, RotateCw, Share2, Shuffle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { renderCard } from '../art/card'
import { COLOURS, describeCustom, FAMILY_ORDER, toPaint } from '../data/colours'
import { swapBlockedMessage } from '../engine/generate'
import { addDays, isKey, longDate, mediumDate, shortDate, weekday, toKey } from '../lib/dates'
import { toast } from '../lib/toast'
import { alternativesFor, generateFor, historyRows, markNotOwned, planOutfit, quickSwap, setColour, snapshotDay } from '../state/actions'
import type { AppState } from '../state/schema'
import { useStore } from '../state/store'
import { SLOTS, type Outfit, type Paint, type Slot } from '../types'
import { MiniPalette, Swatch } from './art'
import { Sheet } from './ui'

const PLURAL: Record<Slot, string> = { head: 'this headwear', top: 'this top', bottom: 'these bottoms', shoes: 'these shoes' }
const ownIt = (slot: Slot, o: Outfit) => (o.pieces[slot]?.garment === 'grip-socks' ? 'these socks' : PLURAL[slot])

export function ColourButton({ paint, selected, onClick, showHex }: { paint: Paint; selected: boolean; onClick: () => void; showHex?: boolean }) {
  return (
    <button aria-pressed={selected} onClick={onClick} className={`relative flex min-w-0 flex-col items-center rounded-2xl px-1 py-1.5 text-sm font-bold leading-tight transition-colors ${selected ? 'bg-[color-mix(in_srgb,var(--pink)_45%,transparent)]' : ''}`}>
      <Swatch hex={paint.hex} className="h-14 w-14" />
      {selected && <span className="absolute left-1/2 top-[1.35rem] grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full bg-[#fffaf0] text-[#54443a]" aria-hidden="true">✓</span>}
      <span className="mt-0.5 max-w-full break-words">{paint.name}</span>
      {showHex && <span className="text-xs font-semibold text-muted">{paint.hex}</span>}
    </button>
  )
}

export function ChooseSheet({ date, slot, onClose }: { date: string; slot: Slot; onClose: () => void }) {
  const [alts] = useState(() => alternativesFor(date, slot))
  const [pick, setPick] = useState<Paint | null>(null)
  const showHex = useStore((s) => s.prefs.showHex)
  const only = useStore((s) => s.prefs.wardrobeOnly)
  const custom = useStore((s) => s.customColours)
  const outfit = useStore((s) => s.days[date]?.outfit)
  if (!outfit?.pieces[slot]) return null
  const current = outfit.pieces[slot].paint
  const preview: Outfit = pick ? { ...outfit, pieces: { ...outfit.pieces, [slot]: { ...outfit.pieces[slot], paint: pick } } } : outfit
  const everything = [...COLOURS, ...custom.map(describeCustom)]
  const done = (r: { ok: boolean; message?: string }, text: string) => { onClose(); toast(r.ok ? text : r.message ?? '') }
  const build = () => {
    const undo = snapshotDay(date)
    const r = generateFor(date, { pin: { slot, paint: pick! } })
    onClose()
    if (r.ok) toast(`Built around ${pick!.name.toLowerCase()}.`, { label: 'Undo', run: undo })
    else toast(r.message)
  }
  return (
    <Sheet title={`Don't own ${ownIt(slot, outfit)}?`} note="Choose another colour that matches the rest." onClose={onClose}>
      <div className="mb-4 flex items-center justify-between gap-3 rounded-3xl bg-[color-mix(in_srgb,var(--paper-2)_75%,transparent)] px-4 py-2">
        <span className="text-sm font-bold text-muted">{pick ? 'With this colour' : `Now: ${current.name}`}</span>
        <MiniPalette outfit={preview} size="h-11 w-11" />
      </div>
      {alts.length ? (
        <div className="grid grid-cols-3 gap-x-1 gap-y-2" role="group" aria-label="Matching colours">
          {alts.map((a) => <ColourButton key={a.colour.id} paint={a.colour} showHex={showHex} selected={pick?.id === a.colour.id} onClick={() => setPick(toPaint(a.colour))} />)}
        </div>
      ) : <p className="rounded-2xl bg-[var(--paper-2)] p-4">{swapBlockedMessage(slot, only)}</p>}
      {only && alts.length > 0 && alts.length < 4 && <p className="mt-2 text-sm text-muted">These are all the matches in your wardrobe. Add more in Wardrobe for extra choice.</p>}
      <details className="mt-3">
        <summary className="min-h-11 py-2.5 font-bold">Or wear any colour you like</summary>
        {[...FAMILY_ORDER].map((f) => {
          const list = everything.filter((c) => f.families.includes(c.family))
          return (
            <section key={f.label} className="mb-2">
              <h3 className="text-sm font-semibold text-muted">{f.label}</h3>
              <div className="grid grid-cols-4 gap-1 sm:grid-cols-5">
                {list.map((c) => <ColourButton key={c.id} paint={c} selected={pick?.id === c.id} onClick={() => setPick(toPaint(c))} />)}
              </div>
            </section>
          )
        })}
      </details>
      <div className="sticky -bottom-6 -mx-2 mt-3 grid gap-2 rounded-t-3xl bg-[color-mix(in_srgb,var(--paper)_94%,transparent)] px-2 pb-3 pt-2 sm:grid-cols-2">
        <button className="btn btn-butter" disabled={!pick} onClick={() => { setColour(date, slot, pick!); onClose() }}>Use this colour</button>
        <button className="btn" disabled={!pick} onClick={build}>Lock it, build around it</button>
      </div>
      <div className="mt-1 grid gap-1 sm:grid-cols-2">
        <button className="btn btn-soft" onClick={() => done(quickSwap(date, slot), 'Swapped.')}><Shuffle size={17} aria-hidden="true" /> Swap it for me</button>
        <button className="btn btn-soft" onClick={() => done(markNotOwned(date, slot), `Noted. No more ${current.name.toLowerCase()} for this.`)}><Ban size={17} aria-hidden="true" /> I don't own this colour</button>
      </div>
    </Sheet>
  )
}

export function ShareSheet({ outfit, date, onClose }: { outfit: Outfit; date: string; onClose: () => void }) {
  const showHex = useStore((s) => s.prefs.showHex)
  const [img, setImg] = useState<{ url: string; file: File } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let url = ''
    let live = true
    renderCard(outfit, date, showHex).then((b) => {
      if (!live) return
      url = URL.createObjectURL(b)
      setImg({ url, file: new File([b], `hue-today-${date}-${outfit.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, { type: 'image/png' }) })
    }).catch(() => live && setError("Your browser couldn't draw the card. Please try again."))
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [outfit, date, showHex])
  const canShare = !!img && !!navigator.canShare?.({ files: [img.file] })
  return (
    <Sheet title="Your palette card" note="Made on your device, ready to keep or share." onClose={onClose}>
      <div className="mx-auto aspect-[4/5] w-full max-w-[330px] overflow-hidden rounded-3xl bg-[var(--paper-2)]">
        {img ? <img src={img.url} alt={`Palette card for ${outfit.name}`} className="h-full w-full" /> : <p className="hand grid h-full place-items-center">{error || 'painting your card...'}</p>}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {img && <a className="btn btn-butter" href={img.url} download={img.file.name}><Download size={18} aria-hidden="true" /> Download PNG</a>}
        {img && canShare && <button className="btn" onClick={() => navigator.share({ files: [img.file] }).catch((e: Error) => { if (e.name !== 'AbortError') setError(e.message) })}><Share2 size={18} aria-hidden="true" /> Share</button>}
      </div>
    </Sheet>
  )
}

export function PlanSheet({ outfit, today, onClose, onDone }: { outfit: Outfit; today: string; onClose: () => void; onDone?: (d: string) => void }) {
  const days = useStore((s) => s.days)
  const [date, setDate] = useState(today)
  const taken = days[date]
  return (
    <Sheet title="Save to a day" note={`Plan ${outfit.name} for...`} onClose={onClose}>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d) => (
          <button key={d} className="chip !px-1 !py-2 text-center leading-tight" aria-pressed={d === date} onClick={() => setDate(d)} aria-label={`${longDate(d)}${days[d] ? `, has ${days[d].outfit.name}` : ''}`}>
            <span className="block text-xs">{weekday(d).slice(0, 3)}</span>{shortDate(d)}<span className="block h-2 leading-none" aria-hidden="true">{days[d] ? '•' : ''}</span>
          </button>
        ))}
      </div>
      <label className="mt-4 block font-bold">Or another date
        <input type="date" className="field mt-1" min={today} value={date} onChange={(e) => { if (isKey(e.target.value) && e.target.value >= today) setDate(e.target.value) }} />
      </label>
      <p className="my-3 min-h-12 text-muted">{taken ? `${longDate(date)} already has ${taken.outfit.name}. It will move to your history.` : `${longDate(date)} is free.`}</p>
      <button className="btn btn-butter w-full" onClick={() => {
        const undo = snapshotDay(date)
        planOutfit(date, outfit)
        onClose(); onDone?.(date)
        toast(`Planned for ${weekday(date)}, ${shortDate(date)}.`, { label: 'Undo', run: undo })
      }}>{taken ? 'Replace and plan' : 'Plan it'}</button>
    </Sheet>
  )
}

const selectAll = (s: AppState) => s
export function HistorySheet({ onClose, today }: { onClose: () => void; today: string }) {
  const s = useStore(selectAll)
  const [count, setCount] = useState(20)
  const rows = historyRows(s, today)
  return (
    <Sheet title="Outfit history" note="Every palette you've met, newest first." onClose={onClose}>
      {!rows.length && <p className="text-muted">Nothing here yet. Your outfits will collect here day by day.</p>}
      <ul className="grid gap-2">
        {rows.slice(0, count).map((r) => (
          <li key={r.key} className="flex flex-wrap items-center justify-between gap-2 rounded-3xl bg-[color-mix(in_srgb,var(--paper-2)_80%,transparent)] px-4 py-2">
            <div className="min-w-0">
              <p className="font-serif text-lg font-semibold leading-tight">{r.outfit.name}</p>
              <p className="text-sm text-muted">{mediumDate(r.date)} · {r.status === 'worn' ? 'worn' : r.replaced ? 'changed' : r.status === 'planned' ? 'planned' : 'suggested'}</p>
            </div>
            <MiniPalette outfit={r.outfit} />
            {!(r.date === today && !r.replaced) && (
              <button className="btn w-full !min-h-10 sm:w-auto" onClick={() => {
                const undo = snapshotDay(today)
                planOutfit(toKey(new Date()), r.outfit)
                onClose()
                toast(`Wearing ${r.outfit.name} today.`, { label: 'Undo', run: undo })
              }}><RotateCw size={15} aria-hidden="true" /> Wear today</button>
            )}
          </li>
        ))}
      </ul>
      {rows.length > count && <button className="btn mt-3 w-full" onClick={() => setCount(count + 30)}>Show more</button>}
    </Sheet>
  )
}

export const pieceNames = (o: Outfit) => SLOTS.flatMap((s) => o.pieces[s]?.paint.name ?? []).join(', ')
