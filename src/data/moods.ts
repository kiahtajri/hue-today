import type { Mood, Headwear, Style, Slot, Garment } from '../types'

export const MOOD_INFO: Record<Mood, { label: string; short: string; note: string; dots: string[] }> = {
  everyday: { label: 'Everyday essentials', short: 'Everyday', note: 'easy, practical wardrobe colours', dots: ['#F2EEE6', '#252525', '#C0AE91', '#37465B', '#705543'] },
  pastel: { label: 'Soft pastels', short: 'Pastel', note: 'soft, cute and understated', dots: ['#DFB7C4', '#EDE0A6', '#B9C3A6', '#B7CBE0', '#C5B7D8'] },
  earthy: { label: 'Earthy tones', short: 'Earthy', note: 'natural, warm and timeless', dots: ['#858A67', '#AC7C64', '#C5B297', '#6E5546', '#6B755B'] },
  colourful: { label: 'Colourful', short: 'Colourful', note: 'more expressive, still wearable', dots: ['#9C4B54', '#56729A', '#CCAD55', '#547B69', '#996C99'] },
  surprise: { label: 'Surprise me', short: 'Surprise me', note: 'a balanced mix of moods', dots: ['#D1A9B4', '#EEE6D1', '#444D64', '#A3AD91', '#D3C9E2'] },
}

export const STYLE_LABEL: Record<Style, string> = { women: "Women's", men: "Men's", unisex: 'Unisex' }
export const HEADWEAR_LABEL: Record<Headwear, string> = { hijab: 'Hijab', scarf: 'Scarf', cap: 'Cap', hat: 'Hat', none: 'No headwear', 'sports-hijab': 'Sports hijab', 'sports-cap': 'Sports cap', visor: 'Visor', headband: 'Headband' }

export const GARMENT_LABEL: Record<Garment, string> = {
  hijab: 'Hijab', scarf: 'Scarf', cap: 'Cap', hat: 'Hat',
  blouse: 'Blouse', shirt: 'Shirt', tee: 'T-shirt', sweater: 'Sweater', cardigan: 'Cardigan',
  trousers: 'Trousers', jeans: 'Jeans', skirt: 'Skirt', shorts: 'Shorts',
  sneakers: 'Sneakers', flats: 'Flats', heels: 'Heels', loafers: 'Loafers', boots: 'Boots',
  'sports-hijab': 'Sports hijab', 'sports-cap': 'Sports cap', visor: 'Visor', headband: 'Headband',
  'sports-tee': 'Sports T-shirt', 'long-sleeve': 'Long sleeve', 'training-top': 'Training top', 'sports-tank': 'Sports tank', 'sports-jacket': 'Sports jacket',
  leggings: 'Leggings', joggers: 'Joggers', 'track-pants': 'Track pants', 'sports-shorts': 'Sports shorts', 'training-trousers': 'Training trousers',
  'running-shoes': 'Running shoes', 'training-shoes': 'Training shoes', 'sports-sneakers': 'Sports sneakers', 'hiking-shoes': 'Hiking shoes', 'grip-socks': 'Grip socks',
}

/** Garments drawn for each style. Colours are never restricted by style. */
export const GARMENTS_FOR: Record<Style, Record<Exclude<Slot, 'head'>, Garment[]>> = {
  women: { top: ['blouse', 'sweater', 'cardigan', 'tee', 'shirt'], bottom: ['skirt', 'trousers', 'jeans'], shoes: ['flats', 'heels', 'sneakers', 'loafers', 'boots'] },
  men: { top: ['shirt', 'tee', 'sweater', 'cardigan'], bottom: ['trousers', 'jeans', 'shorts'], shoes: ['sneakers', 'loafers', 'boots'] },
  unisex: { top: ['tee', 'sweater', 'shirt', 'cardigan'], bottom: ['jeans', 'trousers', 'shorts'], shoes: ['sneakers', 'loafers', 'boots', 'flats'] },
}
