import { CalendarDays, Heart, House, Moon, Settings as Cog, Shirt, Sun } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Backdrop, Logo } from './components/art'
import { Toasts } from './components/ui'
import { UpdateCard } from './components/UpdateCard'
import { protectStorage } from './lib/persist'
import { go, useDark, useReduced, useRoute, useToday, type Route } from './lib/hooks'
import { Planner } from './screens/Planner'
import { Saved } from './screens/Saved'
import { Settings } from './screens/Settings'
import { Today } from './screens/Today'
import { Wardrobe } from './screens/Wardrobe'
import { dailyDue, generateFor, markDaily, openDay, setPrefs } from './state/actions'
import { useSaveFailed, useStore } from './state/store'

const TABS: { route: Route; label: string; Icon: typeof House }[] = [
  { route: 'today', label: 'Today', Icon: House },
  { route: 'planner', label: 'Planner', Icon: CalendarDays },
  { route: 'saved', label: 'Saved', Icon: Heart },
  { route: 'wardrobe', label: 'Wardrobe', Icon: Shirt },
]

function Nav({ route }: { route: Route }) {
  return (
    <nav aria-label="Main" className="glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md gap-1 lg:max-w-none rounded-[30px] p-1.5 lg:static lg:mx-0 lg:rounded-[26px] lg:p-1">
      {TABS.map(({ route: r, label, Icon }) => (
        <a key={r} href={`#/${r}`} className="nav-link lg:min-h-11 lg:flex-none lg:flex-row lg:gap-2 lg:px-4 lg:text-[0.95rem]" aria-current={route === r ? 'page' : undefined}>
          {route === r && <motion.span layoutId="tab" className="absolute inset-0 rounded-[inherit] bg-[color-mix(in_srgb,var(--pink)_50%,transparent)]" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
          <Icon size={20} strokeWidth={1.9} className="relative" aria-hidden="true" /><span className="relative">{label}</span>
        </a>
      ))}
    </nav>
  )
}

export function App() {
  const route = useRoute()
  const today = useToday()
  const dark = useDark()
  const reduced = useReduced()
  const saveFailed = useSaveFailed()
  // A palette the app painted by itself is not yet worth a browser question.
  const hasData = useStore((s) => Object.values(s.days).filter((e) => e.status !== 'draft').length + s.past.length + s.saved.length + s.customColours.length + [...Object.values(s.wardrobe), ...Object.values(s.activewear)].reduce((n, w) => n + w.owned.length, 0) > 0)
  // null means "whatever today is", so the screen rolls over by itself at midnight.
  const [picked, setPicked] = useState<string | null>(null)
  const date = picked ?? today
  const pick = (d: string) => setPicked(d === today ? null : d)
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)

  // Ask only once there is something worth protecting.
  useEffect(() => { if (hasData) protectStorage() }, [hasData])
  useEffect(() => { openDay() }, [today])
  // Away from Today at midnight, the new day's palette is still ready when they look.
  useEffect(() => { if (route !== 'today' && dailyDue(today)) { openDay(); if (generateFor(today).ok) markDaily(today) } }, [route, today])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#251a24' : '#fff0cf')
  }, [dark])
  useEffect(() => { document.documentElement.dataset.motion = reduced ? 'less' : 'full' }, [reduced])
  useEffect(() => {
    if (first.current) { first.current = false; return }
    scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [route])

  const open = (d: string) => { pick(d); go('today') }
  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <Backdrop />
      <div className="mx-auto max-w-6xl px-4 pb-36 pt-[calc(1rem+env(safe-area-inset-top))] sm:px-6 md:pt-6 lg:pb-16">
        <header className="mb-5 flex items-center justify-between gap-3 md:mb-8">
          <a href="#/today" onClick={() => setPicked(null)} className="flex items-center gap-2.5" aria-label="hue today, home">
            <Logo className="h-11 w-11 flex-none md:h-14 md:w-14" />
            <span>
              <span className="block whitespace-nowrap font-serif text-[clamp(1.45rem,7vw,1.75rem)] font-medium italic leading-none md:text-4xl">hue today.</span>
              <span className="hand block whitespace-nowrap !text-[clamp(0.72rem,3.7vw,1.15rem)] !leading-tight tracking-tight" aria-hidden="true">⋆˚꩜｡ 🎨 ⋆˚꩜｡</span>
            </span>
          </a>
          <div className="flex items-center gap-0.5 md:gap-2">
            <Nav route={route} />
            <button className="icon-btn" onClick={() => setPrefs({ theme: dark ? 'light' : 'dark' })} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
              {dark ? <Moon size={21} /> : <Sun size={21} />}
            </button>
            <a className="icon-btn" href="#/settings" aria-label="Settings" aria-current={route === 'settings' ? 'page' : undefined}><Cog size={21} /></a>
          </div>
        </header>
        {saveFailed && <p role="alert" className="card mb-4 px-5 py-3 font-bold">Your browser isn't letting the app save right now. Private browsing or full storage can cause this; your changes may be lost when you close it.</p>}
        <main ref={main} tabIndex={-1}>
          {route === 'today' && <Today key={date} date={date} today={today} onPick={pick} />}
          {route === 'planner' && <Planner today={today} onOpen={open} />}
          {route === 'saved' && <Saved today={today} onOpen={open} />}
          {route === 'wardrobe' && <Wardrobe />}
          {route === 'settings' && <Settings />}
        </main>
      </div>
      <Toasts />
      <UpdateCard />
    </MotionConfig>
  )
}
