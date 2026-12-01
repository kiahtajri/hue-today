/**
 * The wardrobe colour database. To add a colour, add one line:
 *   [name, hex, family, undertone, moods, neutral?]
 * Moods: e = everyday, p = soft pastels, t = earthy tones, c = colourful. Add s for sportswear only.
 * Lightness, chroma, saturation and hue are measured from the hex value.
 */
import { hexToLab, hslOf, painterHue } from '../lib/colour'
import type { Colour, Family, Mood, Undertone } from '../types'

type Row = [name: string, hex: string, family: Family, undertone: Undertone, moods: string, neutral?: 1]

const ROWS: Row[] = [
  // whites & creams
  ['White', '#FAFAF7', 'white', 'neutral', 'e', 1],
  ['Off-white', '#F2EEE6', 'white', 'warm', 'ep', 1],
  ['Ivory', '#F3EBD8', 'cream', 'warm', 'ep', 1],
  ['Buttercream', '#EEE6D1', 'cream', 'warm', 'ep', 1],
  ['Cream', '#E9DDC3', 'cream', 'warm', 'et', 1],
  ['Oatmeal', '#D9CDB8', 'cream', 'warm', 'et', 1],
  // beiges & taupes
  ['Sand', '#D3BF9F', 'beige', 'warm', 'et', 1],
  ['Beige', '#C5B297', 'beige', 'warm', 'et', 1],
  ['Stone', '#B9B0A1', 'beige', 'neutral', 'et', 1],
  ['Khaki', '#A8A189', 'beige', 'warm', 'et', 1],
  ['Taupe', '#B29A84', 'beige', 'warm', 'et', 1],
  ['Mushroom', '#9B8B7E', 'beige', 'neutral', 'et', 1],
  // greys & black
  ['Pearl grey', '#D3D3D1', 'grey', 'cool', 'ep', 1],
  ['Grey', '#A6A5A3', 'grey', 'neutral', 'e', 1],
  ['Slate grey', '#6F7680', 'grey', 'cool', 'e', 1],
  ['Charcoal', '#48484A', 'grey', 'neutral', 'e', 1],
  ['Black', '#252525', 'black', 'neutral', 'e', 1],
  // navies & denims
  ['Navy', '#37465B', 'navy', 'cool', 'e', 1],
  ['Midnight blue', '#262F47', 'navy', 'cool', 'e', 1],
  ['Ink blue', '#444D64', 'navy', 'cool', 'e', 1],
  ['Dark denim', '#3F5673', 'denim', 'cool', 'e', 1],
  ['Denim blue', '#637F9E', 'denim', 'cool', 'e', 1],
  ['Light wash denim', '#9FB4C9', 'denim', 'cool', 'ep', 1],
  // browns
  ['Camel', '#BE9468', 'brown', 'warm', 'et', 1],
  ['Warm brown', '#8A6146', 'brown', 'warm', 'et', 1],
  ['Mocha', '#8B6F5E', 'brown', 'warm', 'et', 1],
  ['Chocolate brown', '#6E5546', 'brown', 'warm', 'et', 1],
  ['Espresso', '#463630', 'brown', 'warm', 'et', 1],
  ['Tan', '#CDA57D', 'brown', 'warm', 'et', 1],
  ['Cinnamon', '#A17D66', 'brown', 'warm', 't', 1],
  // pinks
  ['Baby pink', '#F0C9D2', 'pink', 'cool', 'p'],
  ['Dusty pink', '#D1A9B4', 'pink', 'cool', 'p'],
  ['Blush', '#EBD0CB', 'pink', 'warm', 'p'],
  ['Rose milk', '#DFB7C4', 'pink', 'cool', 'p'],
  ['Mauve', '#B48C9B', 'pink', 'cool', 'pc'],
  ['Antique rose', '#B5797C', 'pink', 'warm', 'tc'],
  ['Berry pink', '#B24E76', 'pink', 'cool', 'c'],
  ['Raspberry', '#9E3B5C', 'pink', 'cool', 'c'],
  ['Watermelon', '#D8697A', 'pink', 'warm', 'c'],
  // reds & burgundies
  ['Cherry red', '#B12F3A', 'red', 'neutral', 'c'],
  ['Brick red', '#964A3C', 'red', 'warm', 'tc'],
  ['Cranberry', '#9C4B54', 'red', 'cool', 'c'],
  ['Burgundy', '#682A38', 'burgundy', 'cool', 'c'],
  ['Wine', '#7A3A48', 'burgundy', 'cool', 'c'],
  // oranges, peaches & corals
  ['Peach', '#F2C9AC', 'orange', 'warm', 'p'],
  ['Apricot milk', '#EBD0BA', 'orange', 'warm', 'p'],
  ['Melon', '#E8AE92', 'orange', 'warm', 'pc'],
  ['Coral', '#DE7F6B', 'orange', 'warm', 'c'],
  ['Tangerine', '#CA8C68', 'orange', 'warm', 'c'],
  ['Terracotta', '#B4674A', 'orange', 'warm', 'tc'],
  ['Clay', '#AC7C64', 'orange', 'warm', 't'],
  ['Rust', '#94502F', 'orange', 'warm', 't'],
  // yellows
  ['Vanilla', '#F4E8BC', 'yellow', 'warm', 'p'],
  ['Butter yellow', '#EDE0A6', 'yellow', 'warm', 'p'],
  ['Honey', '#D9AE5F', 'yellow', 'warm', 'tc'],
  ['Mustard', '#C69A3A', 'yellow', 'warm', 'tc'],
  ['Marigold', '#CCAD55', 'yellow', 'warm', 'c'],
  // sages & olives
  ['Soft sage', '#B9C3A6', 'sage', 'warm', 'p'],
  ['Sage', '#A3AD91', 'sage', 'warm', 'pt'],
  ['Eucalyptus', '#8FA392', 'sage', 'cool', 'pt'],
  ['Matcha', '#A9B77A', 'sage', 'warm', 'pt'],
  ['Moss', '#858A67', 'sage', 'warm', 't'],
  ['Olive', '#6B6B3E', 'sage', 'warm', 't'],
  ['Fern', '#6B755B', 'sage', 'warm', 't'],
  // greens
  ['Mint', '#C2DFCE', 'green', 'cool', 'p'],
  ['Pistachio', '#CBD9AC', 'green', 'warm', 'p'],
  ['Emerald', '#2F7A5C', 'green', 'cool', 'c'],
  ['Jade', '#547B69', 'green', 'cool', 'c'],
  ['Forest green', '#2F4F3E', 'green', 'cool', 'tc'],
  // teals
  ['Seafoam', '#A8CFC6', 'teal', 'cool', 'p'],
  ['Dusty teal', '#5E8A8A', 'teal', 'cool', 'c'],
  ['Teal', '#2C6E73', 'teal', 'cool', 'c'],
  // blues
  ['Baby blue', '#C3DAEA', 'blue', 'cool', 'p'],
  ['Powder blue', '#B7CBE0', 'blue', 'cool', 'p'],
  ['Periwinkle', '#A9B2DB', 'blue', 'cool', 'p'],
  ['Dusty blue', '#8AA0B8', 'blue', 'cool', 'p'],
  ['Cornflower', '#56729A', 'blue', 'cool', 'c'],
  ['Cobalt blue', '#2D549C', 'blue', 'cool', 'c'],
  // purples
  ['Lavender', '#D3C9E2', 'purple', 'cool', 'p'],
  ['Lilac', '#C5B7D8', 'purple', 'cool', 'p'],
  ['Wisteria', '#A696C0', 'purple', 'cool', 'pc'],
  ['Orchid', '#996C99', 'purple', 'cool', 'c'],
  ['Plum', '#62385A', 'purple', 'cool', 'c'],
  ['Aubergine', '#47304A', 'purple', 'cool', 'c'],
  // activewear
  ['Oat milk', '#E6DED3', 'cream', 'warm', 'eps', 1],
  ['Heather grey', '#B4B6BA', 'grey', 'cool', 'eps', 1],
  ['Silver grey', '#C6C7CB', 'grey', 'cool', 'eps', 1],
  ['Slate blue', '#697A96', 'blue', 'cool', 'ecs'],
  ['Muted lilac', '#A194AE', 'purple', 'cool', 'ps'],
  ['Dark plum', '#453E45', 'purple', 'cool', 'ecs', 1],
  ['Lime green', '#A9C455', 'green', 'warm', 'cs'],
]

const MOOD_CODE: Record<string, Exclude<Mood, 'surprise'>> = { e: 'everyday', p: 'pastel', t: 'earthy', c: 'colourful' }

function measure(hex: string) {
  const lab = hexToLab(hex)
  const { h, s } = hslOf(hex)
  return { lightness: lab.L, chroma: Math.hypot(lab.a, lab.b), saturation: s, hue: painterHue(h) }
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

export const COLOURS: Colour[] = ROWS.map(([name, hex, family, undertone, moods, neutral]) => ({
  id: slug(name), name, hex, family, undertone, neutral: !!neutral,
  moods: [...moods].filter((m) => m !== 's').map((m) => MOOD_CODE[m]), ...measure(hex), ...(moods.includes('s') ? { sportOnly: true } : {}),
}))

const BY_ID = new Map(COLOURS.map((c) => [c.id, c]))

/** Work out the metadata for a colour the user invented. */
export function describeCustom(paint: { id: string; name: string; hex: string }): Colour {
  const m = measure(paint.hex)
  const { h, s } = hslOf(paint.hex)
  const { lightness: L, chroma: C } = m
  let family: Family
  if (C < 0.022) family = L > 0.93 ? 'white' : L < 0.3 ? 'black' : 'grey'
  else if (L > 0.88 && C < 0.045 && h > 25 && h < 70) family = 'cream'
  else if (C < 0.055 && L > 0.6 && h > 20 && h < 60) family = 'beige'
  else if (L < 0.66 && C < 0.09 && h >= 10 && h < 45) family = 'brown'
  else if (L < 0.4 && C < 0.09 && h >= 205 && h < 255) family = 'navy'
  else if (h < 12 || h >= 348) family = L < 0.36 ? 'burgundy' : L > 0.72 || s < 0.35 ? 'pink' : 'red'
  else if (h < 42) family = 'orange'
  else if (h < 62) family = L < 0.6 ? 'sage' : 'yellow'
  else if (h < 100) family = 'sage'
  else if (h < 160) family = C < 0.05 ? 'sage' : 'green'
  else if (h < 198) family = 'teal'
  else if (h < 250) family = 'blue'
  else if (h < 310) family = 'purple'
  else family = L < 0.36 ? 'burgundy' : 'pink'
  const neutral = ['white', 'cream', 'beige', 'grey', 'black', 'brown', 'navy'].includes(family)
  const undertone: Undertone = C < 0.022 ? 'neutral' : h < 100 ? 'warm' : 'cool'
  const moods: Colour['moods'] = neutral ? ['everyday'] : L > 0.72 ? ['pastel'] : C > 0.1 ? ['colourful'] : ['earthy']
  return { ...paint, family, undertone, neutral, moods, ...m, custom: true }
}

/** Find a colour's full metadata; unknown ids are measured from their hex value. */
export const resolve = (paint: { id: string; name: string; hex: string }): Colour => BY_ID.get(paint.id) ?? describeCustom(paint)
export const colourById = (id: string) => BY_ID.get(id)
export const toPaint = (c: Colour) => ({ id: c.id, name: c.name, hex: c.hex })

export const FAMILY_ORDER: { label: string; families: Family[] }[] = [
  { label: 'Whites & creams', families: ['white', 'cream'] },
  { label: 'Beiges & browns', families: ['beige', 'brown'] },
  { label: 'Greys & black', families: ['grey', 'black'] },
  { label: 'Navy & denim', families: ['navy', 'denim'] },
  { label: 'Pinks', families: ['pink'] },
  { label: 'Reds & wines', families: ['red', 'burgundy'] },
  { label: 'Peaches & corals', families: ['orange'] },
  { label: 'Yellows', families: ['yellow'] },
  { label: 'Greens', families: ['sage', 'green'] },
  { label: 'Blues & teals', families: ['blue', 'teal'] },
  { label: 'Purples', families: ['purple'] },
]
