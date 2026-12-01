import { memo, useId } from 'react'
import { garment } from '../art/garments'
import { blob, SPARKLE, swatch, SWATCHES, type Painting } from '../art/paint'
import { hash } from '../lib/random'
import { SLOTS, type Garment, type Outfit } from '../types'

function Layers({ p, clipId }: { p: Painting; clipId: string }) {
  return (
    <>
      <clipPath id={clipId}><path d={p.outline} /></clipPath>
      {p.layers.map((l, i) => (
        <path key={i} d={l.d} fill={l.fill ?? 'none'} stroke={l.stroke} strokeWidth={l.width} opacity={l.opacity}
          strokeLinecap="round" strokeLinejoin="round" clipPath={l.clip ? `url(#${clipId})` : undefined} />
      ))}
    </>
  )
}

/** A hand-painted colour swatch. Decorative: always show the colour's name beside it. */
export const Swatch = memo(function Swatch({ hex, variant, className }: { hex: string; variant?: number; className?: string }) {
  const id = useId()
  const p = swatch(hex, variant ?? hash(hex) % SWATCHES)
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <Layers p={p} clipId={id} />
      <path className="swatch-edge" d={p.outline} />
    </svg>
  )
})

/** A painted garment, cut out like a paper sticker. */
export const GarmentArt = memo(function GarmentArt({ kind, hex, className }: { kind: Garment; hex: string; className?: string }) {
  const id = useId()
  const p = garment(kind, hex)
  return (
    <svg viewBox="-6 -6 212 212" className={`sticker-wrap ${className ?? ''}`} aria-hidden="true">
      <path className="sticker" d={p.outline} />
      <Layers p={p} clipId={id} />
    </svg>
  )
})

export function MiniPalette({ outfit, size = 'w-9 h-9' }: { outfit: Outfit; size?: string }) {
  const pieces = SLOTS.flatMap((s) => outfit.pieces[s] ?? [])
  return (
    <span className="flex" role="img" aria-label={pieces.map((p) => p.paint.name).join(', ')}>
      {pieces.map((p, i) => <Swatch key={i} hex={p.paint.hex} variant={i + 1} className={`${size} ${i ? '-ml-1' : ''}`} />)}
    </span>
  )
}

export const Sparkle = ({ className = '', colour = '#DDB45C' }: { className?: string; colour?: string }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <path d={SPARKLE} fill={colour} />
    <path d="M50 22C52 40 58 46 70 49C58 47 53 42 50 22Z" fill="#fff" opacity="0.55" />
  </svg>
)

/** Four gouache blobs under one drop of glass. */
export const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <g transform="translate(2 2) scale(.56)"><path d={blob(4)} fill="#DFB0BE" /></g>
    <g transform="translate(40 4) scale(.56)"><path d={blob(9)} fill="#EBD98F" /></g>
    <g transform="translate(4 40) scale(.56)"><path d={blob(17)} fill="#A9BA94" /></g>
    <g transform="translate(40 40) scale(.56)"><path d={blob(23)} fill="#AFC6DE" /></g>
    <rect x="27" y="27" width="46" height="46" rx="17" fill="#fff" opacity="0.36" />
    <rect x="27.8" y="27.8" width="44.4" height="44.4" rx="16.4" fill="none" stroke="#fff" strokeWidth="1.8" opacity="0.85" />
    <g transform="translate(37 37) scale(.26)"><path d={SPARKLE} fill="#DDB04E" /></g>
  </svg>
)

const wash = (seed: number, colour: string, style: React.CSSProperties) => (
  <svg viewBox="0 0 100 100" style={style} aria-hidden="true"><path d={blob(seed, 10, 0.2)} fill={colour} /></svg>
)
export const Backdrop = () => (
  <div className="backdrop">
    {wash(4, 'var(--pink)', { width: 420, left: -190, top: -120 })}
    {wash(17, 'var(--sky)', { width: 380, right: -200, top: 120 })}
    {wash(9, 'var(--sage)', { width: 440, right: -160, bottom: -200 })}
    {wash(23, 'var(--butter)', { width: 360, left: -190, bottom: -60 })}
    {wash(31, 'var(--lilac)', { width: 200, left: '46%', top: -140 })}
  </div>
)
