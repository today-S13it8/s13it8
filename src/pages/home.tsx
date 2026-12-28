import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HERO_LINES, NodeField } from '@/components/node-field'
import { Reveal, Stagger, StaggerItem } from '@/components/motion'
import { Eyebrow } from '@/components/blocks'
import { BOOKING_URL, CONTACT_EMAIL, brandHubs, services, steps } from '@/data/site'

export default function Home() {
  const root = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState(-1)
  return (
    <div ref={root} className="relative">
      <NodeField root={root} hubs={brandHubs} onLine={setLine} />
      <Hero line={line} />
      <Network />
      <Process />
      <Services />
      <Cta />
    </div>
  )
}

function useStLouisTime() {
  const [time, setTime] = useState('')
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })
    const tick = () => setTime(fmt.format(new Date()))
    tick()
    const id = window.setInterval(tick, 15000)
    return () => window.clearInterval(id)
  }, [])
  return time
}

const decode = [
  ['s', '13', 'i', 't', '8'],
  ['S', 'M', 'I', 'T', 'H'],
]

const quickPicks = HERO_LINES.slice(0, 3)

function Hero({ line }: { line: number }) {
  const time = useStLouisTime()
  return (
    <section data-field-mode="hero" className="relative -mt-[88px] flex min-h-svh flex-col pt-[88px]">
      <h1 className="sr-only">s13it8. What is the problem?</h1>
      <p className="sr-only">{HERO_LINES.slice(0, 4).join('. ')}.</p>
      <div data-field-word aria-hidden="true" className="relative min-h-[46svh] flex-1 cursor-pointer md:min-h-[62svh]" />

      <div className="container-site flex flex-col items-center gap-5 pb-[clamp(28px,5vh,56px)]">
        <p
          aria-hidden="true"
          className={
            'm-0 min-h-[1.6em] w-full max-w-[640px] border-b border-[#2a3654] pb-4 text-center text-[clamp(19px,2vw,24px)] text-[#55627f] transition-opacity duration-500 ' +
            (line < 0 ? 'opacity-0' : 'opacity-100')
          }
        >
          {line >= 0 &&
            HERO_LINES[line].split(' ').map((w, i) => (
              <span
                key={`${line}-${i}`}
                className="animate-[word-in_0.4s_ease_both] motion-reduce:animate-none motion-reduce:text-foreground"
                style={{ animationDelay: `${i * 170}ms` }}
              >
                {w}{' '}
              </span>
            ))}
        </p>
        {line === HERO_LINES.length - 1 && <AskBox />}
      </div>

      <div className="container-site grid items-end gap-8 pb-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] md:gap-16">
        <div
          role="group"
          aria-label="s13it8 decoded: s is S, 13 is M, i is I, t is T, 8 is H"
          className="grid max-w-[380px] grid-cols-5 gap-y-1 text-center font-mono text-[clamp(18px,2.2vw,24px)] font-medium"
        >
          {decode.map((row, r) => (
            <div key={r} data-field-row={r} data-on={r === 0 ? '' : undefined} className="group contents">
              {row.map((ch, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className={
                    'py-1 text-faint transition-colors duration-500 motion-reduce:transition-none ' +
                    (i === 1 || i === 4 ? 'group-data-on:text-[#9cc8ff]' : 'group-data-on:text-foreground')
                  }
                >
                  {ch}
                </span>
              ))}
            </div>
          ))}
          <p className="col-span-5 m-0 mt-2 text-left font-sans text-[13px] leading-normal text-muted-foreground">
            Swap the numbers for letters. M is the 13th letter, H is the 8th.
          </p>
        </div>

        <div>
          <p className="m-0 max-w-[640px] text-[clamp(18px,1.7vw,21px)] text-muted-foreground">
            We build the systems your business runs on: AI agents, private servers, websites and the small tools in between.
            Every one runs first on our own brands, like{' '}
            {brandHubs.slice(1, 4).map((b, i) => (
              <span key={b.name}>
                <a
                  href={b.url}
                  data-field-hub={i + 1}
                  data-field-burst=""
                  className="border-b border-[#9cc8ff]/40 text-foreground transition-colors hover:border-current data-hl:border-current"
                >
                  {b.name}
                </a>
                {i === 0 ? ', ' : i === 1 ? ' and ' : '.'}
              </span>
            ))}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/contact">Start a project</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#brands">See the network</a>
            </Button>
          </div>
        </div>
      </div>

      <div className="container-site flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-border pt-3.5 pb-5 font-mono text-[13px] text-faint">
        <span>
          St. Louis, Missouri · <b className="font-medium text-muted-foreground">{time}</b>
        </span>
        <span>
          nodes <b data-field-stat="nodes" className="font-medium text-muted-foreground">0</b> · links{' '}
          <b data-field-stat="links" className="font-medium text-muted-foreground">0</b>
        </span>
        <span>scroll to rearrange</span>
      </div>
    </section>
  )
}

/** The call to action: visitors name their problem in their own words and carry it to the contact page. */
function AskBox() {
  const [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const ask = (e: FormEvent) => {
    e.preventDefault()
    navigate(q.trim() ? `/contact?q=${encodeURIComponent(q.trim())}` : '/contact')
  }
  return (
    <form onSubmit={ask} className="flex w-full max-w-[680px] animate-[rise_0.7s_ease_both] flex-col items-center gap-3.5 motion-reduce:animate-none">
      <label htmlFor="problem" className="sr-only">
        What is the problem?
      </label>
      <div className="flex w-full flex-col gap-2 rounded-2xl border border-input bg-secondary/85 p-2 backdrop-blur transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_4px_rgba(76,155,255,0.15)] sm:flex-row">
        <input
          ref={input}
          id="problem"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={140}
          autoComplete="off"
          placeholder="Name it in a few words, like: I answer the same emails every day"
          className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-[#7d8baa]"
        />
        <Button type="submit" size="lg" className="rounded-xl">
          Map my fix <ArrowRight />
        </Button>
      </div>
      <div role="group" aria-label="Or pick one" className="flex flex-wrap justify-center gap-2">
        {quickPicks.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              setQ(label)
              input.current?.focus()
            }}
            className="min-h-11 cursor-pointer rounded-full border border-input bg-secondary/60 px-4 text-sm text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
          >
            {label}
          </button>
        ))}
      </div>
      <p className="m-0 text-center text-sm text-muted-foreground">
        Say it in your own words. We'll bring it to a 30-minute call and sketch the fix on one page.
      </p>
    </form>
  )
}

function Network() {
  return (
    <section id="brands" data-field-mode="network" className="container-site scroll-mt-24 py-28 sm:py-36">
      <div className="grid items-center gap-12 md:grid-cols-2 md:gap-16">
        <div>
          <Reveal>
            <Eyebrow className="mb-4">One studio, six brands</Eyebrow>
          </Reveal>
          <Reveal as="h2" delay={0.05} className="display m-0 text-[clamp(34px,4.5vw,56px)] leading-[1.03]">
            Everything we sell, we run ourselves first.
          </Reveal>
          <Reveal delay={0.1}>
            <p className="m-0 mt-5 max-w-[560px] text-lg text-muted-foreground">
              Each brand is a live test bench. Agents, servers and site builds prove themselves here before they reach a client.
            </p>
          </Reveal>
          <Stagger as="ul" className="m-0 mt-8 grid list-none gap-2 p-0">
            {brandHubs.slice(1).map((b, i) => (
              <StaggerItem as="li" key={b.name}>
                <a
                  href={b.url}
                  data-field-hub={i + 1}
                  style={{ '--c': b.color } as CSSProperties}
                  className="grid grid-cols-[14px_minmax(0,1fr)] items-baseline gap-x-3.5 gap-y-1 rounded-2xl border border-border bg-card/80 px-4 py-3 backdrop-blur transition-[border-color,transform] duration-300 hover:translate-x-1.5 hover:border-[var(--c)] data-hl:translate-x-1.5 data-hl:border-[var(--c)] motion-reduce:transition-none"
                >
                  <span aria-hidden="true" className="size-2.5 self-center rounded-full bg-[var(--c)] shadow-[0_0_10px_var(--c)]" />
                  <span className="font-semibold">{b.name}</span>
                  <span className="col-start-2 text-sm leading-snug text-muted-foreground">{b.blurb}</span>
                </a>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
        <div
          data-field-orbit
          aria-hidden="true"
          className="order-first aspect-square w-full max-w-[420px] justify-self-center md:order-none md:max-w-[560px]"
        />
      </div>
    </section>
  )
}

function Process() {
  return (
    <section data-field-mode="process" className="container-site py-28 sm:py-36">
      <Reveal>
        <Eyebrow className="mb-4">How a build moves</Eyebrow>
      </Reveal>
      <Reveal as="h2" delay={0.05} className="display m-0 max-w-[820px] text-[clamp(34px,4.5vw,56px)] leading-[1.03]">
        From first call to a system that runs on its own.
      </Reveal>
      <ol className="m-0 mt-14 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <li key={s.title} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card/80 p-6 backdrop-blur">
            <span
              data-field-step
              aria-hidden="true"
              className="mb-1.5 size-4 rounded-full border-2 border-primary shadow-[0_0_18px_rgba(76,155,255,0.6)]"
            />
            <h3 className="display m-0 text-[22px] tracking-[-0.02em]">{s.title}</h3>
            <p className="m-0 text-[15px] text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Services() {
  return (
    <section data-field-mode="services" className="container-site py-28 sm:py-36">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-4">
          <Reveal>
            <Eyebrow>What we build</Eyebrow>
          </Reveal>
          <Reveal as="h2" delay={0.05} className="display m-0 text-[clamp(34px,4.5vw,56px)] leading-[1.03]">
            Built by hand, owned by you.
          </Reveal>
        </div>
        <Reveal delay={0.1}>
          <Link to="/services" className="group inline-flex items-center gap-2 border-b border-primary pb-1 font-semibold">
            All services <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </Reveal>
      </div>
      <Stagger className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {services.map((s) => (
          <StaggerItem key={s.id}>
            <Link
              to={`/services#${s.id}`}
              className="group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card/80 p-7 backdrop-blur transition-[border-color,transform] duration-300 hover:-translate-y-1 hover:border-primary/50"
            >
              <div className="flex items-center justify-between gap-4">
                <h3 className="display m-0 text-[24px] leading-tight tracking-[-0.02em]">{s.title}</h3>
                <s.icon className="size-6 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
              </div>
              <p className="m-0 text-muted-foreground">{s.intro}</p>
              <span className="mt-auto pt-2 font-mono text-[13px] text-faint">{s.stack}</span>
            </Link>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  )
}

function Cta() {
  return (
    <section data-field-mode="cta" className="container-site pt-28 pb-36 text-center sm:pt-36 sm:pb-48">
      <Reveal as="h2" className="display m-0 text-[clamp(38px,6vw,68px)] leading-[1.02]">
        Have a project in mind?
        <br />
        <span className="text-primary">Let's map it.</span>
      </Reveal>
      <Reveal delay={0.05}>
        <p className="mx-auto mt-5 mb-0 max-w-[560px] text-lg text-muted-foreground">
          A 30-minute video call to list what eats your time. You leave with the system sketched on one page.
        </p>
      </Reveal>
      <div className="mt-12 flex justify-center">
        <Button asChild size="lg" className="h-14 px-7 text-base" data-field-ring="">
          <a href={BOOKING_URL}>
            Book a 30-minute call <ArrowRight />
          </a>
        </Button>
      </div>
      <p className="mt-5 mb-0 text-sm text-faint">
        Or write to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="underline-offset-4 hover:underline">
          {CONTACT_EMAIL}
        </a>
      </p>
    </section>
  )
}
