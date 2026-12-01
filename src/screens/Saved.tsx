import { CalendarPlus, Heart, RotateCw, Share2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { GarmentArt, MiniPalette } from '../components/art'
import { pieceNames, PlanSheet, ShareSheet } from '../components/sheets'
import { Chips, Confirm, PageTitle } from '../components/ui'
import { HEADWEAR_LABEL, MOOD_INFO, STYLE_LABEL } from '../data/moods'
import { describeLine } from '../data/lines'
import { mediumDate, toKey } from '../lib/dates'
import { toast } from '../lib/toast'
import { deleteSaved, planOutfit, snapshotDay, toggleFavourite } from '../state/actions'
import { useStore } from '../state/store'
import type { Outfit } from '../types'

export function Saved({ today, onOpen }: { today: string; onOpen: (d: string) => void }) {
  const saved = useStore((s) => s.saved)
  const current = useStore((s) => s.days[today])
  const [filter, setFilter] = useState<'all' | 'favourites'>('all')
  const [share, setShare] = useState<Outfit | null>(null)
  const [plan, setPlan] = useState<Outfit | null>(null)
  const [again, setAgain] = useState<Outfit | null>(null)
  const list = filter === 'all' ? saved : saved.filter((x) => x.favourite)
  const wear = (o: Outfit) => {
    const undo = snapshotDay(today)
    planOutfit(today, o)
    onOpen(today)
    toast(`Wearing ${o.name} today.`, { label: 'Undo', run: undo })
  }
  return (
    <>
      <PageTitle title="saved palettes" note="the ones worth wearing twice.">
        {saved.length > 0 && <Chips label="Show" options={['all', 'favourites'] as const} value={filter} onChange={setFilter} text={(v) => (v === 'all' ? `All (${saved.length})` : `Favourites (${saved.filter((x) => x.favourite).length})`)} />}
      </PageTitle>
      {!list.length && (
        <div className="journal flex flex-col items-center gap-3 px-6 py-12 text-center">
          <div className="flex" aria-hidden="true"><GarmentArt kind="hat" hex="#EDE0A6" className="h-24 w-24 -rotate-6" /><GarmentArt kind="sweater" hex="#C5B7D8" className="h-24 w-24 rotate-3" /></div>
          <p className="hand !text-2xl">{saved.length ? 'no favourites yet. tap a heart on one you love.' : 'your collection starts with one good outfit.'}</p>
          {!saved.length && <a className="btn btn-butter" href="#/today">Find a palette</a>}
        </div>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map(({ id, outfit, savedAt, favourite }) => (
          <li key={id} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-2xl font-semibold">{outfit.name}</h2>
              <button className="icon-btn -mr-2 -mt-2" aria-pressed={favourite} onClick={() => toggleFavourite(id)} aria-label={`Favourite ${outfit.name}`}><Heart size={20} fill={favourite ? 'currentColor' : 'none'} /></button>
            </div>
            <div className="my-2"><MiniPalette outfit={outfit} size="h-[4.2rem] w-[4.2rem]" /></div>
            <p className="font-semibold">{pieceNames(outfit)}</p>
            {outfit.line !== 'everyday' && <p className="mt-1 text-sm font-bold text-muted">{describeLine(outfit)}{outfit.modest && ' · modest'}</p>}
            <p className="mt-1 text-sm text-muted">{MOOD_INFO[outfit.mood].label} · {STYLE_LABEL[outfit.style]} · {HEADWEAR_LABEL[outfit.headwear]}</p>
            <p className="text-sm text-muted">Saved {mediumDate(toKey(new Date(savedAt)))}</p>
            <div className="-mb-1 mt-auto flex items-center pt-3">
              <button className="btn mr-auto" onClick={() => (current && current.status !== 'draft' ? setAgain(outfit) : wear(outfit))}><RotateCw size={16} aria-hidden="true" /> Wear again</button>
              <button className="icon-btn" onClick={() => setPlan(outfit)} aria-label={`Plan ${outfit.name}`} title="Plan for a day"><CalendarPlus size={18} /></button>
              <button className="icon-btn" onClick={() => setShare(outfit)} aria-label={`Share ${outfit.name}`} title="Palette card"><Share2 size={18} /></button>
              <button className="icon-btn" onClick={() => { const undo = deleteSaved(id); toast(`${outfit.name} removed.`, { label: 'Undo', run: undo }) }} aria-label={`Delete ${outfit.name}`} title="Delete"><Trash2 size={18} /></button>
            </div>
          </li>
        ))}
      </ul>
      {share && <ShareSheet outfit={share} date={today} onClose={() => setShare(null)} />}
      {plan && <PlanSheet outfit={plan} today={today} onClose={() => setPlan(null)} />}
      {again && <Confirm title={`Wear ${again.name} today?`} note={`Today already has ${current?.outfit.name}. It will stay in your history.`} yes="Wear this instead" onYes={() => wear(again)} onClose={() => setAgain(null)} />}
    </>
  )
}
