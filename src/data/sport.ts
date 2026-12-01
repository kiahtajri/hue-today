import type { Family, Mood, Slot } from '../types'
import type { PaletteName } from './names'

/** Hand-picked sets: offered to the engine alongside its own ideas, and named when chosen. */
export interface Recipe { name: string; moods: Mood[]; colours: Record<Slot, string> }
const set = (name: string, moods: Mood[], head: string, top: string, bottom: string, shoes: string): Recipe => ({ name, moods, colours: { head, top, bottom, shoes } })
export const SPORT_RECIPES: Recipe[] = [
  set('Pilates Princess', ['pastel', 'surprise'], 'dusty-pink', 'oat-milk', 'muted-lilac', 'off-white'),
  set('Matcha Runner', ['earthy', 'pastel', 'surprise'], 'cream', 'sage', 'charcoal', 'ivory'),
  set('Midnight Training', ['everyday', 'surprise'], 'black', 'slate-blue', 'charcoal', 'silver-grey'),
  set('Berry Energy', ['colourful', 'surprise'], 'burgundy', 'berry-pink', 'dark-plum', 'cream'),
  set('Cloud Nine', ['pastel', 'surprise'], 'powder-blue', 'white', 'heather-grey', 'white'),
  set('Strawberry Sprint', ['pastel', 'surprise'], 'baby-pink', 'baby-pink', 'charcoal', 'white'),
  set('Soft Strength', ['pastel', 'surprise'], 'heather-grey', 'lavender', 'slate-grey', 'white'),
  set('Sunday Jog', ['everyday', 'surprise'], 'navy', 'heather-grey', 'navy', 'white'),
  set('Vanilla Motion', ['everyday', 'earthy'], 'cream', 'ivory', 'chocolate-brown', 'off-white'),
  set('Espresso Energy', ['earthy', 'everyday'], 'taupe', 'cream', 'espresso', 'oatmeal'),
  set('Golden Hour Run', ['colourful', 'surprise'], 'cream', 'honey', 'navy', 'white'),
  set('Peach Pace', ['pastel', 'surprise'], 'cream', 'peach', 'heather-grey', 'white'),
  set('Lavender Flow', ['pastel', 'surprise'], 'lavender', 'lavender', 'charcoal', 'silver-grey'),
  set('Coral Court', ['colourful', 'surprise'], 'white', 'coral', 'navy', 'white'),
  set('Lime Rally', ['colourful'], 'white', 'lime-green', 'charcoal', 'white'),
  set('Cobalt Lap', ['colourful', 'surprise'], 'cobalt-blue', 'heather-grey', 'cobalt-blue', 'white'),
  set('Trail Moss', ['earthy', 'surprise'], 'sand', 'olive', 'chocolate-brown', 'taupe'),
  set('Pine Trail', ['colourful', 'earthy'], 'cream', 'forest-green', 'charcoal', 'taupe'),
]

/** Denim is not activewear. */
export const SPORT_SKIP: Family[] = ['denim']

const light: Family[] = ['white', 'cream']
const dark: Family[] = ['black', 'grey', 'navy']
const quiet: Family[] = [...light, ...dark, 'beige', 'brown']
export const SPORT_NAMES: PaletteName[] = [
  { name: 'Pilates Princess', needs: [['pink'], ['purple', 'cream', 'white']], moods: ['pastel', 'surprise'] },
  { name: 'Strawberry Sprint', needs: [['pink'], light] },
  { name: 'Pink Plank', needs: [['pink'], dark] },
  { name: 'Peony Stretch', needs: [['pink'], ['sage', 'green']] },
  { name: 'Cherry Blossom Jog', needs: [['pink'], ['brown', 'beige']] },
  { name: 'Candyfloss Cooldown', needs: [['pink'], ['blue', 'purple', 'yellow']] },
  { name: 'Berry Energy', needs: [['burgundy', 'red', 'pink'], ['purple', 'black', 'cream', 'grey']], moods: ['colourful', 'surprise'] },
  { name: 'Matcha Runner', needs: [['sage'], light] },
  { name: 'Morning Stretch', needs: [['sage', 'yellow', 'blue'], ['cream', 'beige']] },
  { name: 'Little Trailhead', needs: [['sage', 'green'], ['brown', 'beige']] },
  { name: 'Fern & Forward', needs: [['sage', 'green'], dark] },
  { name: 'Garden Lap', needs: [['sage', 'green'], ['yellow', 'orange', 'purple', 'blue']] },
  { name: 'Peppermint Pace', needs: [['green', 'teal'], light] },
  { name: 'Cloud Nine', needs: [['blue'], light] },
  { name: 'Blue Sky Stride', needs: [['blue'], dark] },
  { name: 'Seaside Sprint', needs: [['blue', 'teal'], ['beige', 'brown']] },
  { name: 'Tidal Tempo', needs: [['teal'], quiet] },
  { name: 'Lavender Flow', needs: [['purple'], quiet] },
  { name: 'Violet Vinyasa', needs: [['purple'], ['pink', 'blue', 'sage', 'yellow', 'green']] },
  { name: 'Plum Power', needs: [['purple'], dark], moods: ['colourful', 'surprise'] },
  { name: 'Lilac Laps', needs: [['purple'], light], moods: ['pastel', 'surprise'] },
  { name: 'Golden Hour Run', needs: [['yellow', 'orange'], ['navy', 'brown', 'beige']] },
  { name: 'Lemon Lunge', needs: [['yellow'], light] },
  { name: 'Buttercup Breather', needs: [['yellow'], dark] },
  { name: 'Peach Pace', needs: [['orange'], light] },
  { name: 'Apricot Ace', needs: [['orange'], dark] },
  { name: 'Terracotta Trail', needs: [['orange'], ['brown', 'beige', 'sage']], moods: ['earthy', 'surprise', 'colourful'] },
  { name: 'Cherry Finish Line', needs: [['red'], quiet] },
  { name: 'Merlot Miles', needs: [['burgundy'], quiet] },
  { name: 'Midnight Training', needs: [['black', 'navy'], ['grey', 'blue', 'navy']], moods: ['everyday', 'colourful', 'surprise'] },
  { name: 'Sunday Jog', needs: [['grey'], light] },
  { name: 'Pebble Pace', needs: [['grey'], ['beige', 'brown']] },
  { name: 'Vanilla Motion', needs: [['cream', 'white'], ['beige', 'brown']] },
  { name: 'Espresso Energy', needs: [['brown'], quiet] },
  { name: 'Oat Milk Warm-up', needs: [['cream'], dark] },
  { name: 'Salted Stretch', needs: [['beige'], dark] },
  { name: 'Soft Strength', needs: [['grey'], ['pink', 'purple', 'blue', 'sage']] },
  { name: 'First Light Laps', needs: [['white'], ['navy', 'black']] },
]
export const SPORT_FALLBACK: Record<Mood, string[]> = {
  everyday: ['Steady Steps', 'Easy Miles', 'Good Form', 'Quiet Cardio'],
  pastel: ['Soft Landing', 'Gentle Reps', 'Feather Step', 'Dream Stretch'],
  earthy: ['Grounded', 'Trail Breath', 'Root & Rise', 'Long Way Round'],
  colourful: ['Full Stride', 'Happy Feet', 'Second Wind', 'Match Point'],
  surprise: ['Bonus Lap', 'Wild Card Workout', 'Free Play', 'Surprise Set'],
}
export const SPORT_MESSAGES = ['mixing your movement mood...', 'finding your active colours...', 'a little colour, a little movement...', 'getting your gym fit ready...', 'warming up your palette...', 'stretching into something colourful...']
