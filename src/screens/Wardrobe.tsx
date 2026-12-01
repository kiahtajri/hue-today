import { Plus, Star, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Swatch } from '../components/art'
import { Chips, Confirm, PageTitle, Sheet, Switch } from '../components/ui'
import { COLOURS, colourById, describeCustom, FAMILY_ORDER } from '../data/colours'
import { activeSlotsFor, LINE_INFO } from '../data/lines'
import { toast } from '../lib/toast'
import { buildFor, closetFor, setSplitWardrobe, addCustomColour, removeCustomColour, resetWardrobe, setNotOwned, setPrefs, toggleFrequent, toggleOwned } from '../state/actions'
import type { Closet } from '../state/actions'
import { useStore } from '../state/store'
import { LINES, SLOTS, type Colour, type Line, type Slot } from '../types'

const TAB: Record<Slot, string> = { head: 'Headwear', top: 'Tops', bottom: 'Bottoms', shoes: 'Shoes' }

function CustomSheet({ slot, closet, onClose }: { slot: Slot; closet: Closet; onClose: () => void }) {
  const [name, setName] = useState('')
  const [hex, setHex] = useState('#C9A7B8')
  const [slots, setSlots] = useState<Slot[]>([slot])
  const [error, setError] = useState('')
  return (
    <Sheet title="Add your own colour" note="For that one piece nobody else has." onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault()
        const r = addCustomColour(name, hex, slots, closet)
        if (r.ok) { onClose(); toast(`${name.trim()} joined your wardrobe.`) } else setError(r.message ?? '')
      }}>
        <div className="flex items-center gap-4">
          <Swatch hex={hex} variant={2} className="h-28 w-28 flex-none" />
          <label className="flex-1 font-bold">Colour
            <input type="color" value={hex} onChange={(e) => setHex(e.target.value)} className="mt-1 block h-14 w-full cursor-pointer rounded-2xl" />
          </label>
        </div>
        <label className="mt-3 block font-bold">Name
          <input className="field mt-1" value={name} maxLength={30} placeholder="e.g. Grandma's teal" onChange={(e) => setName(e.target.value)} aria-invalid={!!error} aria-describedby="custom-error" />
        </label>
        <fieldset className="mt-3">
          <legend className="mb-1 font-bold">I own it in</legend>
          <div className="flex flex-wrap gap-2">
            {SLOTS.map((s) => <button type="button" key={s} className="chip" aria-pressed={slots.includes(s)} onClick={() => setSlots(slots.includes(s) ? slots.filter((x) => x !== s) : [...slots, s])}>{TAB[s]}</button>)}
          </div>
        </fieldset>
        <p id="custom-error" role="alert" className="min-h-7 pt-2 font-bold text-danger">{error}</p>
        <button className="btn btn-butter w-full">Add colour</button>
      </form>
    </Sheet>
  )
}

function Tile({ c, slot, closet, owned, frequent }: { c: Colour; slot: Slot; closet: Closet; owned: boolean; frequent: boolean }) {
  return (
    <li className="relative flex flex-col items-center text-center">
      <button aria-pressed={owned} onClick={() => toggleOwned(slot, c.id, closet)} aria-label={`${c.name}${owned ? ', owned' : ''}`}
        className={`flex w-full flex-col items-center rounded-3xl px-1 pb-2 pt-1 transition-colors ${owned ? 'bg-[color-mix(in_srgb,var(--pink)_36%,var(--paper))]' : 'hover:bg-[color-mix(in_srgb,var(--paper)_70%,transparent)]'}`}>
        <Swatch hex={c.hex} className="h-[4.2rem] w-[4.2rem]" />
        {owned && <span className="absolute left-1/2 top-6 grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full bg-[#fffaf0] font-bold text-[#54443a]" aria-hidden="true">✓</span>}
        <span className="text-sm font-bold leading-tight">{c.name}</span>
      </button>
      {owned && <button className="icon-btn" aria-pressed={frequent} onClick={() => toggleFrequent(slot, c.id, closet)} aria-label={`Wear ${c.name} often`} title="I wear this a lot"><Star size={18} fill={frequent ? 'currentColor' : 'none'} /></button>}
      {c.custom && <button className="btn btn-soft !min-h-11 !p-1 !text-sm" onClick={() => { const undo = removeCustomColour(c.id); toast(`${c.name} removed.`, { label: 'Undo', run: undo }) }} aria-label={`Delete custom colour ${c.name}`}><Trash2 size={15} aria-hidden="true" /> Delete</button>}
    </li>
  )
}

export function Wardrobe() {
  const [slot, setSlot] = useState<Slot>('head')
  const [mine, setMine] = useState<'all' | 'mine'>('all')
  const [adding, setAdding] = useState(false)
  const [resetting, setResetting] = useState<null | 'slot' | 'all'>(null)
  const prefs = useStore((s) => s.prefs)
  const [line, setLine] = useState<Line>(prefs.line)
  const closet = useStore((s) => closetFor(s, line))
  const wardrobe = useStore((s) => s[closet])
  const custom = useStore((s) => s.customColours)
  const w = wardrobe[slot]
  const customColours = custom.map(describeCustom)
  const show = (c: Colour) => mine === 'all' || w.owned.includes(c.id)
  const groups = [{ label: 'My own colours', list: customColours.filter(show) }, ...FAMILY_ORDER.map((f) => ({ label: f.label, list: COLOURS.filter((c) => f.families.includes(c.family) && show(c)) }))].filter((g) => g.list.length)
  const slots = activeSlotsFor(buildFor({ ...prefs, line: prefs.splitWardrobe ? line : prefs.line }))
  const missing = slots.filter((s) => !wardrobe[s].owned.length)
  const thin = slots.filter((s) => wardrobe[s].owned.length === 1)
  const unowned = w.notOwned.flatMap((id) => colourById(id) ?? customColours.find((c) => c.id === id) ?? [])
  const names = (xs: Slot[]) => xs.map((s) => TAB[s].toLowerCase()).join(', ')
  return (
    <>
      <PageTitle title="my wardrobe" note="tap the colours you own. it's optional!">
        <button className="btn btn-butter" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Custom colour</button>
      </PageTitle>
      <div className="card mb-5 px-5 py-3">
        <Switch label="Use only my wardrobe" note="Every suggestion will use colours you've picked here." checked={prefs.wardrobeOnly} onChange={(v) => setPrefs({ wardrobeOnly: v })} />
        <Switch label="Separate activewear colours" note={prefs.splitWardrobe ? 'Everyday and sportswear each have their own colours.' : 'Off: one wardrobe is used for both styles.'} checked={prefs.splitWardrobe} onChange={setSplitWardrobe} />
        {prefs.wardrobeOnly && missing.length > 0 && <p role="status" className="pb-1 font-bold text-danger">Still needed: at least one colour for {names(missing)}.</p>}
        {prefs.wardrobeOnly && !missing.length && thin.length > 0 && <p role="status" className="pb-1 text-muted">Only one colour for {names(thin)}. It works, but add another for more variety.</p>}
      </div>
      {prefs.splitWardrobe && <Chips label="Wardrobe" options={LINES} value={line} onChange={setLine} text={(l) => (l === 'sport' ? 'Activewear' : LINE_INFO[l].label)} className="mb-3" />}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <Chips label="Category" options={SLOTS} value={slot} onChange={setSlot} text={(s) => `${TAB[s]} ${wardrobe[s].owned.length || ''}`} />
        <Chips label="Show" options={['all', 'mine'] as const} value={mine} onChange={setMine} text={(v) => (v === 'all' ? 'All colours' : 'Only mine')} />
      </div>
      <section className="journal p-4 sm:p-6" aria-label={TAB[slot]}>
        {!groups.length && <p className="hand py-10 text-center !text-2xl">no colours picked for {TAB[slot].toLowerCase()} yet.</p>}
        {groups.map((g) => (
          <div key={g.label} className="mb-4">
            <h2 className="mb-1 text-lg font-semibold">{g.label}</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-1.5">
              {g.list.map((c) => <Tile key={c.id} c={c} slot={slot} closet={closet} owned={w.owned.includes(c.id)} frequent={w.frequent.includes(c.id)} />)}
            </ul>
          </div>
        ))}
      </section>
      {unowned.length > 0 && (
        <section className="card mt-5 p-5">
          <h2 className="text-xl font-semibold">Colours you said you don't own</h2>
          <p className="text-muted">These won't be suggested for {TAB[slot].toLowerCase()}.</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {unowned.map((c) => <li key={c.id}><button className="btn" onClick={() => setNotOwned(slot, c.id, false, closet)} aria-label={`Allow ${c.name} again`}><Swatch hex={c.hex} className="h-7 w-7" />{c.name}<Undo2 size={15} aria-hidden="true" /></button></li>)}
          </ul>
        </section>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn btn-soft" onClick={() => setResetting('slot')}>Reset {TAB[slot].toLowerCase()}</button>
        <button className="btn btn-soft" onClick={() => setResetting('all')}>Reset whole wardrobe</button>
      </div>
      {adding && <CustomSheet slot={slot} closet={closet} onClose={() => setAdding(false)} />}
      {resetting && <Confirm title="Start fresh?" note={`This clears your selections for ${resetting === 'all' ? `every category${prefs.splitWardrobe ? ` in ${line === 'sport' ? 'activewear' : 'everyday'}` : ''}` : TAB[slot].toLowerCase()}. Custom colours and outfits stay.`} yes="Reset" onClose={() => setResetting(null)}
        onYes={() => { const undo = resetWardrobe(resetting === 'all' ? undefined : slot, closet); toast('Selections cleared.', { label: 'Undo', run: undo }) }} />}
    </>
  )
}
