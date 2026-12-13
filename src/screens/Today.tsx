import { Bookmark, Check, CalendarPlus, Heart, History, RefreshCw, RotateCw, Share2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Sparkle, Swatch, GarmentArt } from '../components/art'
import { MESSAGES, MIX_MS, Mixing } from '../components/Mixing'
import { PieceCard } from '../components/PieceCard'
import { ChooseSheet, HistorySheet, PlanSheet, ShareSheet } from '../components/sheets'
import { ActivityPicker, LinePicker } from '../components/LinePicker'
import { Chips, Confirm, Switch } from '../components/ui'
import { ACTIVITY_LABEL, barefootOk, FOOTWEAR_LABEL, headwearFor, LINE_INFO } from '../data/lines'
import { SPORT_MESSAGES } from '../data/sport'
import { HEADWEAR_LABEL, MOOD_INFO, STYLE_LABEL } from '../data/moods'
import { clock, greeting, longDate, weekOf, weekday } from '../lib/dates'
import { useMedia, useNow, useReduced } from '../lib/hooks'
import { playChime } from '../lib/taps'
import { toast } from '../lib/toast'
import { buildFor, changeActivity, changeFootwear, changeHeadwear, changeModest, changeStyle, dailyDue, markDaily, openDay, setLine, cycleGarment, generateFor, isSaved, planOutfit, quickSwap, setMood, setStatus, snapshotDay, toggleLock, toggleSaved } from '../state/actions'
import { useStore } from '../state/store'
import { FOOTWEAR, MOODS, SLOTS, STYLES, type Line, type Mood, type Slot } from '../types'

function WeekStrip({ date, today, onPick }: { date: string; today: string; onPick: (d: string) => void }) {
  const days = useStore((s) => s.days)
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-3" role="group" aria-label="This week">
      {weekOf(today).map((d, i) => {
        const entry = days[d]
        const isToday = d === today
        const dots = entry ? SLOTS.flatMap((s) => entry.outfit.pieces[s]?.paint.hex ?? []) : []
        return (
          <button key={d} onClick={() => onPick(d)} aria-pressed={d === date} aria-current={isToday ? 'date' : undefined}
            aria-label={`${longDate(d)}${isToday ? ', today' : ''}${entry ? `, ${entry.status === 'draft' ? 'has' : entry.status} ${entry.outfit.name}` : ''}`}
            className={`flex min-h-[74px] flex-col items-center justify-center rounded-[22px_20px_24px_19px] border-2 leading-tight transition-colors ${isToday ? 'bg-[var(--pink)] text-[var(--on-pink)]' : `day-${i} day-wash`} ${d === date ? 'border-[var(--ink)]' : 'border-transparent'}`}>
            <span className="text-sm">{weekday(d)[0]}</span>
            <span className="text-lg font-bold">{Number(d.slice(8))}</span>
            <span className="mt-0.5 h-3.5">{dots.length > 0 && <span className={`flex rounded-full bg-[#fdf9ef] p-0.5 ${entry.status === 'draft' ? 'opacity-80' : 'ring-1 ring-[var(--ink)]'}`}>{dots.map((h, k) => <Swatch key={k} hex={h} variant={k} className="h-[7px] w-[7px] sm:h-2.5 sm:w-2.5" />)}</span>}</span>
          </button>
        )
      })}
    </div>
  )
}

const REFRESH_MS = 700

type Panel = null | 'share' | 'plan' | 'history' | 'replace' | { choose: Slot }

export function Today({ date, today, onPick }: { date: string; today: string; onPick: (d: string) => void }) {
  const now = useNow()
  const entry = useStore((s) => s.days[date])
  const prefs = useStore((s) => s.prefs)
  const saved = useStore((s) => (entry ? !!isSaved(s, entry.outfit) : false))
  const reduced = useReduced()
  const wide = useMedia('(min-width: 640px)')
  const [panel, setPanel] = useState<Panel>(null)
  const [mixing, setMixing] = useState<{ message: string; colours: string[] } | null>(null)
  const [celebrate, setCelebrate] = useState(0)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const working = useRef(false)
  const timer = useRef(0)
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const isToday = date === today
  const editable = date >= today
  const outfit = entry?.outfit
  const build = buildFor(prefs)
  const sport = prefs.line === 'sport'
  const slots = outfit ? SLOTS.filter((s) => outfit.pieces[s]) : []
  const refreshable = editable && !!outfit
  const allLocked = !!outfit && slots.length > 0 && slots.every((s) => outfit.pieces[s]!.locked) && outfit.line === build.line && (build.headwear === 'none' || !!outfit.pieces.head) && (build.footwear === 'none' || !!outfit.pieces.shoes)

  /**
   * Paint a new palette. A refresh of the same pieces blends the colours in place; a first palette
   * (or one with different pieces) gets the mixing animation and its little message.
   * Taps that arrive while one is still settling are ignored, so nothing can stutter.
   */
  const generate = (daily = false) => {
    if (working.current) return
    if (allLocked) { toast('Every colour is locked. Unlock one to mix something new.'); return }
    if (daily) openDay()
    const undo = snapshotDay(date)
    const had = !!entry
    const r = generateFor(date)
    if (!r.ok) {
      if (daily) return
      if (r.missing.length) setProblem(r.message)
      else toast(r.message)
      return
    }
    if (daily) markDaily(date)
    setProblem('')
    working.current = true
    setBusy(true)
    const done = () => {
      working.current = false
      setBusy(false)
      setMixing(null)
      if (had) toast(`Meet ${r.value.name}.`, { label: 'Undo', run: undo })
    }
    if (reduced) { setCelebrate((n) => n + 1); done(); return }
    const inPlace = had && SLOTS.every((s) => !outfit!.pieces[s] === !r.value.pieces[s])
    if (inPlace) {
      setCelebrate((n) => n + 1)
      timer.current = window.setTimeout(() => { playChime(); timer.current = window.setTimeout(done, REFRESH_MS - 260) }, 260)
      return
    }
    const words = sport && Math.random() < 0.65 ? SPORT_MESSAGES : MESSAGES
    setMixing({ message: words[Math.floor(Math.random() * words.length)], colours: SLOTS.flatMap((s) => r.value.pieces[s]?.paint.hex ?? []) })
    page.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    timer.current = window.setTimeout(() => { setCelebrate((n) => n + 1); playChime(); done() }, MIX_MS)
  }
  const ask = () => (entry && entry.status !== 'draft' && !allLocked ? setPanel('replace') : generate())
  // Today's palette appears by itself the first time the app is open on the day.
  const daily = useEffectEvent(() => { if (dailyDue(date)) generate(true) })
  useEffect(() => { const id = requestAnimationFrame(() => daily()); return () => cancelAnimationFrame(id) }, [])
  const keptNote = () => toast('This outfit is kept as it is. Your choice applies from the next palette.')
  const pickMood = (m: Mood) => { setMood(m); if (entry) toast(`${MOOD_INFO[m].label} it is, from your next palette.`) }
  const pickLine = (l: Line) => { if (l === prefs.line) return; setLine(l); setProblem(''); if (entry) toast(`${LINE_INFO[l].label} it is, from your next palette.`) }
  const tell = (r: { applied: boolean; message?: string }) => { if (r.message) toast(r.message); else if (!r.applied) keptNote() }
  const stylePicker = (
    <>
      <LinePicker value={prefs.line} onChange={pickLine} />
      {sport && <ActivityPicker className="mt-3" value={prefs.activity} onChange={(a) => tell(changeActivity(a, date))} />}
    </>
  )
  const swap = (s: Slot) => { const r = quickSwap(date, s); if (!r.ok && r.message) toast(r.message) }

  const [hello, sub] = isToday ? [greeting(now), "let's find something lovely to wear today."]
    : editable ? [`planning ahead for ${weekday(date).toLowerCase()}.`, 'future you says thank you.'] : [`looking back at ${weekday(date).toLowerCase()}.`, 'a page from your colour diary.']

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div>
          <h1 className="text-[1.75rem] font-semibold sm:text-4xl">{hello}</h1>
          <p className="hand mt-1">{sub}</p>
        </div>
        <p className="text-muted lg:text-right"><span className="lg:block">{longDate(today)}</span><span className="lg:hidden"> · </span><time className="font-bold text-ink lg:text-xl">{clock(now)}</time></p>
      </div>
      <WeekStrip date={date} today={today} onPick={onPick} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0">
          <section ref={page} aria-label="Outfit palette" aria-busy={!!mixing} className="journal scroll-m-4 px-4 pb-5 pt-7 sm:px-7">
            <span className="tape left-10" aria-hidden="true" />
            {!refreshable && <Sparkle className="twinkle absolute right-6 top-6 h-8 w-8" />}
            {!refreshable && <Sparkle className="twinkle absolute right-14 top-12 h-4 w-4 [animation-delay:-1.4s]" colour="var(--pink)" />}
            <div className="flex items-start justify-between gap-3">
            <div className={`min-w-0 ${refreshable ? '' : 'pr-16'}`}>
              <p className="text-sm font-bold text-muted">{isToday ? "Today's little palette" : `${weekday(date)}'s little palette`}{outfit?.line === 'sport' && !mixing && ` · ${outfit.activity && outfit.activity !== 'general' ? ACTIVITY_LABEL[outfit.activity] : LINE_INFO.sport.label}`}{entry && entry.status !== 'draft' && ` · ${entry.status}`}</p>
              <h2 className="text-3xl font-semibold" aria-live="polite">
                <motion.span key={mixing ? '...' : outfit?.name} className="inline-block" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>{mixing ? '...' : outfit ? outfit.name : 'A fresh page'}</motion.span>
              </h2>
            </div>
            {refreshable && (
              <span className="relative mt-1 flex-none">
                <button className="btn btn-butter !min-h-11 !px-3.5" onClick={ask} aria-disabled={busy}>
                  <RefreshCw size={17} strokeWidth={2.2} className={busy ? 'animate-spin' : ''} aria-hidden="true" /> new outfit
                </button>
                <Sparkle className="twinkle pointer-events-none absolute -right-2 -top-3 h-5 w-5" colour="var(--pink)" />
              </span>
            )}
            </div>

            <div className="relative mt-5">
              <AnimatePresence>{mixing && <Mixing key="mix" {...mixing} wide={wide} />}</AnimatePresence>
              {outfit ? (
                <ul key={mixing ? 'mixing' : slots.join()} className={`grid grid-cols-2 gap-x-4 gap-y-7 ${slots.length === 2 ? 'sm:grid-cols-2' : slots.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'} ${mixing ? 'invisible' : ''}`}>
                  {slots.map((s, i) => (
                    <PieceCard key={s} slot={s} piece={outfit.pieces[s]!} index={i} editable={editable} showHex={prefs.showHex}
                      onSwap={() => swap(s)} onChoose={() => setPanel({ choose: s })} onLock={() => toggleLock(date, s)}
                      onGarment={s === 'head' ? undefined : () => cycleGarment(date, s)} />
                  ))}
                </ul>
              ) : (
                <div className="flex min-h-72 flex-col items-center justify-center gap-3 text-center">
                  <div className="flex" aria-hidden="true">
                    <GarmentArt kind="cardigan" hex="#DFB7C4" className="h-24 w-24 -rotate-6" /><GarmentArt kind="jeans" hex="#B7CBE0" className="h-24 w-24 rotate-3" /><GarmentArt kind="sneakers" hex="#EDE0A6" className="h-24 w-24 -rotate-3" />
                  </div>
                  <p className="hand !text-2xl">{editable ? 'four blank spots, waiting for colour.' : 'nothing was painted on this day.'}</p>
                </div>
              )}
              {celebrate > 0 && !mixing && !reduced && (
                <div key={celebrate} className="pointer-events-none absolute inset-0" aria-hidden="true">
                  {[[-70, -50], [60, -70], [90, 10], [-90, 30], [0, -95]].map(([x, y], i) => (
                    <motion.div key={i} className="absolute left-1/2 top-[40%] h-6 w-6" initial={{ scale: 0, x: 0, y: 0 }} animate={{ scale: [0, 1, 0], x, y, rotate: 60 }} transition={{ duration: 0.7, delay: 0.32 }}><Sparkle colour={['#DDB45C', '#D9A0B1', '#A9BA94', '#AFC6DE', '#DDB45C'][i]} /></motion.div>
                  ))}
                </div>
              )}
            </div>

            {outfit && !mixing && (
              <>
                <motion.p key={outfit.why} className="mx-auto mt-6 max-w-xl text-balance text-center text-[1.02rem]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>{outfit.why}</motion.p>
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  <button className="btn" aria-pressed={saved} onClick={() => toast(toggleSaved(outfit) ? 'Saved to your collection.' : 'Removed from your collection.')}>
                    <Heart size={17} fill={saved ? 'var(--pink)' : 'none'} aria-hidden="true" /> {saved ? 'Saved' : 'Save'}
                  </button>
                  {editable && (
                    <button className={`btn ${entry.status !== 'draft' ? 'btn-pink' : ''}`} aria-pressed={entry.status !== 'draft'} onClick={() => { const kept = entry.status !== 'draft'; setStatus(date, kept ? 'draft' : 'planned'); toast(kept ? 'No longer kept for this day.' : `Kept for ${isToday ? 'today' : weekday(date)}.`) }}>
                      <Bookmark size={17} aria-hidden="true" /> {entry.status !== 'draft' ? 'Kept' : 'Keep for this day'}
                    </button>
                  )}
                  {date <= today && (
                    <button className="btn" aria-pressed={entry.status === 'worn'} onClick={() => setStatus(date, entry.status === 'worn' ? 'planned' : 'worn')}>
                      <Check size={17} aria-hidden="true" /> {entry.status === 'worn' ? 'Worn' : 'Mark worn'}
                    </button>
                  )}
                  {!editable && <button className="btn" onClick={() => { const undo = snapshotDay(today); planOutfit(today, outfit); onPick(today); toast(`Wearing ${outfit.name} today.`, { label: 'Undo', run: undo }) }}><RotateCw size={17} aria-hidden="true" /> Wear again today</button>}
                  <button className="btn" onClick={() => setPanel('plan')}><CalendarPlus size={17} aria-hidden="true" /> Plan</button>
                  <button className="btn" onClick={() => setPanel('share')}><Share2 size={17} aria-hidden="true" /> Share</button>
                </div>
              </>
            )}
          </section>

          {problem && (
            <div role="alert" className="card mt-4 p-4">
              <p className="font-bold">{problem}</p>
              <a className="btn mt-2" href="#/wardrobe">Open Wardrobe</a>
            </div>
          )}
          {editable && <div className="mx-auto mt-5 max-w-md lg:hidden">{stylePicker}</div>}
          {editable && <div className="mt-4 lg:hidden"><Chips label="Colour mood" options={MOODS} value={prefs.mood} text={(m) => MOOD_INFO[m].short} onChange={pickMood} className="justify-center" /></div>}
          {editable && (
            <button className="btn btn-butter mt-4 lg:mt-5 w-full !min-h-[60px] !text-lg" onClick={ask} aria-disabled={busy}>
              {outfit
                ? <><RefreshCw size={22} strokeWidth={2.2} className={busy ? 'animate-spin' : ''} aria-hidden="true" /> refresh my look <Sparkle className="h-6 w-6" colour="#C08E2E" /></>
                : <><Sparkle className="h-6 w-6" colour="#C08E2E" /> {isToday ? "Generate today's outfit" : `Generate ${weekday(date)}'s outfit`}</>}
            </button>
          )}
          <button className="btn btn-soft mt-2 w-full" onClick={() => setPanel('history')}><History size={17} aria-hidden="true" /> Outfit history</button>
        </div>

        {editable && (
          <aside className="grid content-start gap-5" aria-label="Outfit preferences">
            <section className="card hidden p-4 lg:block">
              <h2 className="mb-2 px-1 text-xl font-semibold">Outfit style</h2>
              {stylePicker}
            </section>
            <section className="glass hidden lg:block rounded-[30px_26px_32px_25px] p-4">
              <h2 className="px-1 text-xl font-semibold">Colour mood</h2>
              <div className="mt-2 grid gap-1" role="group" aria-label="Colour mood">
                {MOODS.map((m) => (
                  <button key={m} aria-pressed={prefs.mood === m} onClick={() => pickMood(m)}
                    className={`rounded-[20px_18px_22px_17px] px-3 py-2 text-left transition-colors ${prefs.mood === m ? 'bg-[var(--paper-2)] shadow-sm ring-2 ring-[var(--pink)]' : 'hover:bg-[color-mix(in_srgb,var(--paper-2)_55%,transparent)]'}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-bold">{MOOD_INFO[m].label}</span>
                      <span className="flex" aria-hidden="true">{MOOD_INFO[m].dots.map((h, i) => <Swatch key={h} hex={h} variant={i} className={`h-6 w-6 ${i ? '-ml-0.5' : ''}`} />)}</span>
                    </span>
                    <span className="block text-sm text-muted">{MOOD_INFO[m].note}</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="card p-4">
              <h2 className="mb-2 px-1 text-xl font-semibold">Outfit</h2>
              <Chips label="Outfit" options={STYLES} value={prefs.style} text={(v) => STYLE_LABEL[v]} onChange={(v) => { if (!changeStyle(v, date)) keptNote() }} />
              <h2 className="mb-2 mt-4 px-1 text-xl font-semibold">Headwear</h2>
              <Chips label="Headwear" options={headwearFor(prefs.line)} value={build.headwear} text={(v) => HEADWEAR_LABEL[v]} onChange={(v) => tell(changeHeadwear(v, date))} />
              {sport && barefootOk(prefs.activity) && (
                <>
                  <h2 className="mb-2 mt-4 px-1 text-xl font-semibold">On your feet</h2>
                  <Chips label="On your feet" options={FOOTWEAR} value={prefs.footwear} text={(v) => FOOTWEAR_LABEL[v]} onChange={(v) => tell(changeFootwear(v, date))} />
                </>
              )}
              {sport && <div className="mt-4 px-1"><Switch label="Modest activewear" note="Long sleeves and full-length bottoms." checked={prefs.modest} onChange={(v) => tell(changeModest(v, date))} /></div>}
            </section>
          </aside>
        )}
      </div>

      {panel && typeof panel === 'object' && <ChooseSheet date={date} slot={panel.choose} onClose={() => setPanel(null)} />}
      {panel === 'share' && outfit && <ShareSheet outfit={outfit} date={date} onClose={() => setPanel(null)} />}
      {panel === 'plan' && outfit && <PlanSheet outfit={outfit} today={today} onClose={() => setPanel(null)} />}
      {panel === 'history' && <HistorySheet today={today} onClose={() => setPanel(null)} />}
      {panel === 'replace' && outfit && <Confirm title="Mix something new?" note={`${outfit.name} is ${entry.status === 'worn' ? 'marked as worn' : 'kept'} for this day. It will stay in your history.`} yes="Mix a new one" onYes={() => generate()} onClose={() => setPanel(null)} />}
    </>
  )
}
