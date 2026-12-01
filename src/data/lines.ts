/**
 * Outfit styles ("lines"). To introduce another one, such as Smart Casual:
 *   1. add its id to LINES in src/types.ts
 *   2. describe it in LINE_INFO here
 *   3. give it garments in garmentsFor, and headwear in headwearFor
 * Everything else (generation, swapping, planner, saving, sharing) follows from there.
 */
import { GARMENTS_FOR } from './moods'
import { FOOTWEAR, HEADWEAR, SPORT_HEADWEAR, type Activity, type Footwear, type Garment, type Headwear, type Line, type Slot, type Style } from '../types'

export const LINE_INFO: Record<Line, { label: string; note: string; wash: string }> = {
  everyday: { label: 'Everyday', note: 'clothes for every day', wash: 'var(--peach)' },
  sport: { label: 'Sportswear', note: 'clothes to move in', wash: 'var(--sage)' },
}

export const ACTIVITY_LABEL: Record<Activity, string> = {
  general: 'General activewear', gym: 'Gym', running: 'Running', pilates: 'Pilates', yoga: 'Yoga', hiking: 'Hiking',
  walking: 'Walking', badminton: 'Badminton', tennis: 'Tennis', outdoor: 'Outdoor sports',
}
export const FOOTWEAR_LABEL: Record<Footwear, string> = { shoes: 'Shoes', socks: 'Grip socks', none: 'No shoes' }

export const headwearFor = (line: Line): readonly Headwear[] => (line === 'sport' ? SPORT_HEADWEAR : HEADWEAR)

/** On the mat, shoes are optional. */
export const barefootOk = (a: Activity) => a === 'pilates' || a === 'yoga'
export const footwearFor = (line: Line, activity: Activity, choice: Footwear): Footwear =>
  (line === 'sport' && barefootOk(activity) && FOOTWEAR.includes(choice) ? choice : 'shoes')

/** Everything, apart from colour, that decides what an outfit is made of. */
export interface Build { line: Line; style: Style; headwear: Headwear; activity: Activity; modest: boolean; footwear: Footwear }

const SPORT: Record<Style, { top: Garment[]; bottom: Garment[] }> = {
  women: { top: ['sports-tee', 'long-sleeve', 'training-top', 'sports-tank', 'sports-jacket'], bottom: ['leggings', 'joggers', 'track-pants', 'sports-shorts', 'training-trousers'] },
  men: { top: ['sports-tee', 'long-sleeve', 'training-top', 'sports-tank', 'sports-jacket'], bottom: ['joggers', 'track-pants', 'sports-shorts', 'training-trousers'] },
  unisex: { top: ['sports-tee', 'long-sleeve', 'training-top', 'sports-jacket', 'sports-tank'], bottom: ['joggers', 'leggings', 'track-pants', 'sports-shorts', 'training-trousers'] },
}
/** Long sleeves and full-length bottoms. */
const MODEST: Garment[] = ['long-sleeve', 'training-top', 'sports-jacket', 'joggers', 'track-pants', 'training-trousers', 'leggings']

const SUITS: Partial<Record<Activity, Garment[]>> = {
  gym: ['sports-tee', 'sports-tank', 'training-top', 'long-sleeve', 'leggings', 'joggers', 'sports-shorts', 'training-trousers'],
  running: ['sports-tee', 'sports-tank', 'long-sleeve', 'sports-jacket', 'leggings', 'sports-shorts', 'joggers', 'track-pants'],
  pilates: ['sports-tank', 'long-sleeve', 'training-top', 'sports-tee', 'leggings', 'joggers'],
  yoga: ['sports-tank', 'sports-tee', 'long-sleeve', 'leggings', 'joggers', 'training-trousers'],
  hiking: ['long-sleeve', 'sports-jacket', 'sports-tee', 'training-top', 'training-trousers', 'track-pants', 'leggings'],
  badminton: ['sports-tee', 'long-sleeve', 'training-top', 'sports-shorts', 'track-pants', 'leggings'],
  tennis: ['sports-tee', 'sports-tank', 'long-sleeve', 'training-top', 'sports-shorts', 'track-pants', 'leggings'],
  outdoor: ['sports-jacket', 'long-sleeve', 'sports-tee', 'training-top', 'training-trousers', 'track-pants', 'joggers', 'leggings'],
}
const SHOES: Record<Activity, Garment[]> = {
  general: ['sports-sneakers', 'running-shoes', 'training-shoes'], gym: ['training-shoes', 'sports-sneakers'], running: ['running-shoes'],
  pilates: ['training-shoes', 'sports-sneakers'], yoga: ['sports-sneakers', 'training-shoes'], hiking: ['hiking-shoes'],
  walking: ['sports-sneakers', 'running-shoes'], badminton: ['training-shoes', 'sports-sneakers'], tennis: ['sports-sneakers', 'training-shoes'],
  outdoor: ['hiking-shoes', 'running-shoes'],
}

export function garmentsFor(slot: Slot, b: Build): Garment[] {
  if (slot === 'head') return b.headwear === 'none' ? [] : [b.headwear]
  if (b.line === 'everyday') return GARMENTS_FOR[b.style][slot]
  if (slot === 'shoes') return b.footwear === 'socks' ? ['grip-socks'] : SHOES[b.activity]
  const base = SPORT[b.style][slot].filter((g) => !b.modest || MODEST.includes(g))
  const suited = base.filter((g) => !SUITS[b.activity] || SUITS[b.activity]!.includes(g))
  return suited.length ? suited : base
}

export const activeSlotsFor = (b: Pick<Build, 'headwear' | 'footwear'>): Slot[] =>
  (['head', 'top', 'bottom', 'shoes'] as const).filter((s) => (s !== 'head' || b.headwear !== 'none') && (s !== 'shoes' || b.footwear !== 'none'))


/** Short caption for an outfit, such as "Sportswear, pilates". */
export const describeLine = (o: { line: Line; activity?: Activity }): string =>
  (o.line === 'sport' && o.activity && o.activity !== 'general' ? `${LINE_INFO.sport.label}, ${ACTIVITY_LABEL[o.activity].toLowerCase()}` : LINE_INFO[o.line].label)
