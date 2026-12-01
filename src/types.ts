export const SLOTS = ['head', 'top', 'bottom', 'shoes'] as const
export type Slot = (typeof SLOTS)[number]
export const SLOT_LABEL: Record<Slot, string> = { head: 'Head', top: 'Top', bottom: 'Bottom', shoes: 'Shoes' }

export const MOODS = ['everyday', 'pastel', 'earthy', 'colourful', 'surprise'] as const
export type Mood = (typeof MOODS)[number]

export const STYLES = ['women', 'men', 'unisex'] as const
export type Style = (typeof STYLES)[number]

/** Outfit styles. See src/data/lines.ts for how to add one. */
export const LINES = ['everyday', 'sport'] as const
export type Line = (typeof LINES)[number]
export const ACTIVITIES = ['general', 'gym', 'running', 'pilates', 'yoga', 'hiking', 'walking', 'badminton', 'tennis', 'outdoor'] as const
export type Activity = (typeof ACTIVITIES)[number]
export const FOOTWEAR = ['shoes', 'socks', 'none'] as const
export type Footwear = (typeof FOOTWEAR)[number]

export const HEADWEAR = ['hijab', 'scarf', 'cap', 'hat', 'none'] as const
export const SPORT_HEADWEAR = ['sports-hijab', 'sports-cap', 'visor', 'headband', 'none'] as const
export type EverydayHeadwear = (typeof HEADWEAR)[number]
export type SportHeadwear = (typeof SPORT_HEADWEAR)[number]
export type Headwear = EverydayHeadwear | SportHeadwear

export const GARMENTS = [
  'hijab', 'scarf', 'cap', 'hat',
  'blouse', 'shirt', 'tee', 'sweater', 'cardigan',
  'trousers', 'jeans', 'skirt', 'shorts',
  'sneakers', 'flats', 'heels', 'loafers', 'boots',
  'sports-hijab', 'sports-cap', 'visor', 'headband',
  'sports-tee', 'long-sleeve', 'training-top', 'sports-tank', 'sports-jacket',
  'leggings', 'joggers', 'track-pants', 'sports-shorts', 'training-trousers',
  'running-shoes', 'training-shoes', 'sports-sneakers', 'hiking-shoes', 'grip-socks',
] as const
export type Garment = (typeof GARMENTS)[number]

export type Family =
  | 'black' | 'white' | 'cream' | 'beige' | 'grey' | 'brown' | 'navy' | 'denim'
  | 'blue' | 'teal' | 'green' | 'sage' | 'yellow' | 'orange' | 'red' | 'burgundy' | 'pink' | 'purple'
export type Undertone = 'warm' | 'cool' | 'neutral'

export interface Colour {
  id: string
  name: string
  hex: string
  family: Family
  undertone: Undertone
  /** Behaves as a background colour that pairs with nearly anything. */
  neutral: boolean
  moods: Exclude<Mood, 'surprise'>[]
  /** OKLab lightness 0–1, chroma, HSL saturation 0–1, painter's-wheel hue. */
  lightness: number
  chroma: number
  saturation: number
  hue: number
  /** Suggested for sportswear only. */
  sportOnly?: boolean
  custom?: boolean
}

/** What gets stored with an outfit: enough to show it even if the colour is later removed. */
export interface Paint { id: string; name: string; hex: string }
export interface Piece { paint: Paint; garment: Garment; locked: boolean }
export type Pieces = Partial<Record<Slot, Piece>>

export interface Outfit {
  id: string
  pieces: Pieces
  name: string
  why: string
  mood: Mood
  style: Style
  headwear: Headwear
  line: Line
  /** Sportswear only. */
  activity?: Activity
  modest?: boolean
  createdAt: number
}
