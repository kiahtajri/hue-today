import { Download, Smartphone, Upload } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Chips, Confirm, PageTitle, Switch } from '../components/ui'
import { HEADWEAR_LABEL, MOOD_INFO, STYLE_LABEL } from '../data/moods'
import { LINE_INFO } from '../data/lines'
import { clearInstall, useInstall, useMedia } from '../lib/hooks'
import { playTap } from '../lib/taps'
import { toast } from '../lib/toast'
import { eraseEverything, exportData, importData, setPrefs, today } from '../state/actions'
import { THEMES } from '../state/schema'
import { useStore } from '../state/store'
import { HEADWEAR, LINES, MOODS, SPORT_HEADWEAR, STYLES } from '../types'

const Group = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="card p-5">
    <h2 className="text-xl font-semibold">{title}</h2>
    {note && <p className="text-sm text-muted">{note}</p>}
    <div className="mt-2">{children}</div>
  </section>
)

export function Settings() {
  const p = useStore((s) => s.prefs)
  const install = useInstall()
  const standalone = useMedia('(display-mode: standalone)')
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [erasing, setErasing] = useState(false)
  const download = () => {
    const url = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `hue-today-backup-${today()}.json` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    toast('Backup downloaded.')
  }
  return (
    <>
      <PageTitle title="settings" note="make it yours." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Group title="Theme"><Chips label="Theme" options={THEMES} value={p.theme} onChange={(theme) => setPrefs({ theme })} text={(t) => ({ light: 'Light', dark: 'Dark', system: 'Follow system' })[t]} /></Group>
        <Group title="Outfit style" note="Applies from your next palette."><Chips label="Outfit style" options={LINES} value={p.line} onChange={(line) => setPrefs({ line })} text={(l) => LINE_INFO[l].label} /></Group>
        <Group title="Outfit preference" note="Applies from your next palette."><Chips label="Outfit preference" options={STYLES} value={p.style} onChange={(style) => setPrefs({ style })} text={(s) => STYLE_LABEL[s]} /></Group>
        <Group title="Headwear" note="Applies from your next palette."><Chips label="Headwear" options={HEADWEAR} value={p.headwear} onChange={(headwear) => setPrefs({ headwear })} text={(h) => HEADWEAR_LABEL[h]} /></Group>
        <Group title="Sportswear" note="Applies from your next sportswear palette.">
          <Chips label="Sportswear headwear" options={SPORT_HEADWEAR} value={p.sportHeadwear} onChange={(sportHeadwear) => setPrefs({ sportHeadwear })} text={(h) => HEADWEAR_LABEL[h]} />
          <div className="mt-2"><Switch label="Modest activewear" note="Long sleeves and full-length bottoms." checked={p.modest} onChange={(modest) => setPrefs({ modest })} /></div>
        </Group>
        <Group title="Default colour mood" note="Each new day starts here."><Chips label="Default colour mood" options={MOODS} value={p.defaultMood} onChange={(m) => setPrefs({ defaultMood: m, mood: m })} text={(m) => MOOD_INFO[m].label} /></Group>
        <Group title="Little details">
          <Switch label="Use only my wardrobe" checked={p.wardrobeOnly} onChange={(wardrobeOnly) => setPrefs({ wardrobeOnly })} />
          <Switch label="Show HEX codes" checked={p.showHex} onChange={(showHex) => setPrefs({ showHex })} />
          <Switch label="Tap sounds" note="A soft keyboard click when you tap." checked={p.sound} onChange={(sound) => { setPrefs({ sound }); if (sound) playTap() }} />
          <Switch label="Reduce animations" note="Your device's own setting is always respected." checked={p.reducedMotion} onChange={(reducedMotion) => setPrefs({ reducedMotion })} />
        </Group>
        <Group title="Put it on your home screen">
          {standalone ? <p>You're using the installed app. Lovely.</p> : (
            <>
              {install && <button className="btn btn-butter mb-3" onClick={() => { install.prompt().finally(clearInstall) }}><Smartphone size={18} aria-hidden="true" /> Install hue today.</button>}
              <ul className="grid gap-1.5">
                <li><b>iPhone or iPad:</b> open in Safari, tap Share, then Add to Home Screen.</li>
                <li><b>Android:</b> open in Chrome, tap the ⋮ menu, then Install app.</li>
                <li><b>Mac:</b> in Safari choose File, then Add to Dock. In Chrome or Edge, use the install icon in the address bar.</li>
              </ul>
            </>
          )}
        </Group>
        <Group title="Your data" note="Everything stays on this device. Nothing is sent anywhere.">
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={download}><Download size={17} aria-hidden="true" /> Export backup</button>
            <button className="btn" onClick={() => file.current?.click()}><Upload size={17} aria-hidden="true" /> Import backup</button>
            <button className="btn btn-soft btn-danger" onClick={() => setErasing(true)}>Erase everything</button>
          </div>
          <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) setPending(await f.text())
          }} />
        </Group>
      </div>
      {pending !== null && <Confirm title="Restore this backup?" note="It replaces everything currently in the app." yes="Restore" onYes={() => toast(importData(pending).message)} onClose={() => setPending(null)} />}
      {erasing && <Confirm title="Erase everything?" note="This removes your outfits, wardrobe and settings from this device. Export a backup first if you might want them back." yes="Erase" onYes={() => { eraseEverything(); toast('All clean. A fresh start.') }} onClose={() => setErasing(false)} />}
    </>
  )
}
