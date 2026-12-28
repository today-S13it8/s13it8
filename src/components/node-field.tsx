import { useEffect, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { BrandHub } from '@/data/site'

/**
 * One full-screen field of nodes behind the home page. Each section marked
 * `data-field-mode` tells the nodes what to do while it fills the screen:
 *
 * - hero:     nodes build s13it8 inside `[data-field-word]`, ask "What is the problem?",
 *             and report which answer line to show through `onLine`
 * - network:  brand hubs orbit `[data-field-orbit]`, with signals between them
 * - process:  nodes flow through each `[data-field-step]` in order
 * - services: free drift
 * - cta:      nodes circle `[data-field-ring]`
 *
 * The pointer pulls nearby nodes and a click sends out a pulse. Positions are
 * read from the page every frame, so the field follows the layout. Under
 * reduced motion it draws still frames only.
 */
export function NodeField({
  root,
  hubs,
  onLine,
}: {
  root: RefObject<HTMLElement | null>
  hubs: BrandHub[]
  onLine?: (line: number) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const lineRef = useRef(onLine)
  lineRef.current = onLine

  useEffect(() => {
    const canvas = ref.current
    const scope = root.current
    if (!canvas || !scope) return
    return startField(canvas, scope, hubs, (k) => lineRef.current?.(k))
  }, [root, hubs])

  return createPortal(
    <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 block size-full" />,
    document.body,
  )
}

type Mode = 'hero' | 'network' | 'process' | 'services' | 'cta'
type Pt = { x: number; y: number }
type Particle = {
  x: number; y: number; vx: number; vy: number
  s: number; b: number; seed: number; g: number; delay: number
  tx: number | null; ty: number; hub: number
}
type Packet = { from: number; to: number; u: number }
type Shock = { x: number; y: number; r: number }

const BLUES = ['#4c9bff', '#7fb6ff', '#2f6fd6', '#cfe2ff']

/** The hero story: s13it8 builds node by node, the nodes ask the question, the answer lines follow. */
export const HERO_LINES = ['Everything feels urgent', 'I am overwhelmed', 'Build something to help me', 's13it8 is here to help', 'Start here']
type Stage = { s: 'brand' | 'q' | null; d: number; build?: boolean; line: number }
const STAGES: Stage[] = [
  { s: 'brand', d: 7200, build: true, line: -1 },
  { s: 'brand', d: 2200, line: -1 },
  { s: null, d: 900, line: -1 },
  { s: 'q', d: 1500, line: -1 },
  { s: 'q', d: 2800, line: 0 },
  { s: 'q', d: 2800, line: 1 },
  { s: 'q', d: 3000, line: 2 },
  { s: 'brand', d: 3000, line: 3 },
  { s: 'brand', d: Infinity, line: 4 }, // the story rests on the call to action
  { s: null, d: 1300, line: -1 },
]
const STILL = 8 // the frame shown when motion is off
const GLYPHS = 's13it8+×·:/01<>#*'.split('')
const CELL = 16

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`
}

function startField(canvas: HTMLCanvasElement, scope: HTMLElement, HUBS: BrandHub[], onLine: (line: number) => void) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const q = <T extends Element>(sel: string) => scope.querySelector<T>(sel)
  const qa = (sel: string) => Array.from(scope.querySelectorAll<HTMLElement>(sel))

  let W = 0, H = 0
  let P: Particle[] = []
  const shapes: Record<'brand' | 'q', [number, number][]> = { brand: [], q: [] }
  let atlas: HTMLCanvasElement | null = null
  let wordCount = 0
  let mode: Mode = 'hero'
  let hl = -1, hubAlpha = 0, linkCount = 0
  let stage = 0, stageT = 0, shownLine: number | null = null
  let raf = 0, last = 0, lastStat = 0, stopped = false
  let lastScroll = window.scrollY, scrollV = 0
  const mouse = { x: -9999, y: -9999, on: false }
  const shocks: Shock[] = []
  const packets: Packet[] = []

  // Free drifting nodes plus one node for every point of the word.
  const ensureParticles = () => {
    const n = Math.max(260, Math.min(700, Math.round((W * H) / 2200))) + wordCount
    while (P.length < n)
      P.push({
        x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0,
        s: Math.random() < 0.15 ? 2.4 : 1.4 + Math.random() * 0.6,
        b: P.length % BLUES.length, seed: Math.random(), g: (Math.random() * GLYPHS.length) | 0, delay: 0,
        tx: null, ty: 0, hub: 0,
      })
    if (P.length > n + 200) P.length = n
    qa('[data-field-stat="nodes"]').forEach((el) => (el.textContent = P.length.toLocaleString()))
  }

  // Sample a word into point groups, one group per glyph cluster, centred on line yc,
  // relative to the hero's top.
  const sample = (word: string, groups: number[][], zone: { x: number; y: number; w: number; h: number }, fs: number, yc: number) => {
    const oc = document.createElement('canvas')
    oc.width = Math.max(1, Math.ceil(zone.w))
    oc.height = Math.max(1, Math.ceil(zone.h))
    const o = oc.getContext('2d', { willReadFrequently: true })
    if (!o) return groups.map(() => [] as [number, number][])
    o.font = `700 ${fs}px "Space Grotesk", sans-serif`
    o.textBaseline = 'middle'
    o.fillStyle = '#fff'
    const x0 = (zone.w - o.measureText(word).width) / 2
    const gap = Math.max(3.4, fs / 36)
    return groups.map((g) => {
      o.clearRect(0, 0, oc.width, oc.height)
      for (const ci of g) o.fillText(word[ci], x0 + o.measureText(word.slice(0, ci)).width, yc)
      const d = o.getImageData(0, 0, oc.width, oc.height).data
      const pts: [number, number][] = []
      for (let y = 0; y < oc.height; y += gap)
        for (let x = 0; x < oc.width; x += gap) {
          const px = Math.min(oc.width - 1, Math.max(0, x + (Math.random() - 0.5) * gap * 0.5))
          const py = Math.min(oc.height - 1, Math.max(0, y + (Math.random() - 0.5) * gap * 0.5))
          if (d[((py | 0) * oc.width + (px | 0)) * 4 + 3] > 140) pts.push([px + zone.x, py + zone.y])
        }
      const cx = pts.reduce((a, p) => a + p[0], 0) / (pts.length || 1)
      const cy = pts.reduce((a, p) => a + p[1], 0) / (pts.length || 1)
      return pts.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx))
    })
  }

  // Node targets for each shape, sorted left to right so one shape slides into the next.
  const buildWords = () => {
    const hero = q<HTMLElement>('[data-field-mode="hero"]')
    const zoneEl = q<HTMLElement>('[data-field-word]')
    shapes.brand = []
    shapes.q = []
    wordCount = 0
    if (!hero || !zoneEl) return
    const h = hero.getBoundingClientRect(), z = zoneEl.getBoundingClientRect()
    const pad = Math.max(16, W * 0.03)
    const zone = { x: pad, y: z.top - h.top, w: W - pad * 2, h: z.height }
    const m = document.createElement('canvas').getContext('2d')
    if (!m) return
    m.font = '700 100px "Space Grotesk", sans-serif'
    const all = (w: string) => [[...w].map((_, i) => i)]
    const fsB = Math.min(440, (zone.w * 0.82 * 100) / m.measureText('s13it8').width, zone.h * 0.81)
    const brand = sample('s13it8', all('s13it8'), zone, fsB, zone.h / 2)[0]
    const widest = Math.max(m.measureText('What is the').width, m.measureText('problem?').width)
    const fsQ = Math.min(290, (zone.w * 0.82 * 100) / widest, zone.h * 0.4)
    const question = [
      ...sample('What is the', all('What is the'), zone, fsQ, zone.h / 2 - fsQ * 0.55)[0],
      ...sample('problem?', all('problem?'), zone, fsQ, zone.h / 2 + fsQ * 0.55)[0],
    ]
    wordCount = Math.min(2400, Math.max(brand.length, question.length))
    const fit = (pts: [number, number][]) => {
      pts.sort((a, b) => a[0] - b[0])
      return Array.from({ length: wordCount }, (_, i) => pts[Math.floor((i * pts.length) / wordCount)])
    }
    shapes.brand = brand.length ? fit(brand) : []
    shapes.q = question.length ? fit(question) : []
  }

  // Glyph sprites drawn once, so thousands of glyphs cost one image copy each.
  const buildAtlas = () => {
    atlas = document.createElement('canvas')
    atlas.width = GLYPHS.length * CELL * 2
    atlas.height = CELL * 4
    const a = atlas.getContext('2d')
    if (!a) return
    a.scale(2, 2)
    a.font = '500 11px "JetBrains Mono", monospace'
    a.textAlign = 'center'
    a.textBaseline = 'middle'
    ;['rgba(124,175,255,.5)', '#dbe9ff'].forEach((c, row) => {
      a.fillStyle = c
      GLYPHS.forEach((g, i) => a.fillText(g, i * CELL + CELL / 2, row * CELL + CELL / 2))
    })
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    W = window.innerWidth
    H = window.innerHeight
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    buildWords()
    ensureParticles()
    for (let i = 0; i < wordCount; i++) P[i].delay = ((i / wordCount) * 0.45 + P[i].seed * 0.55) * 5600
    buildAtlas()
    if (reduce.matches) render(performance.now())
  }

  // Anchors, read from the page each frame.
  const hubPos = (t: number): Pt[] | null => {
    const el = q<HTMLElement>('[data-field-orbit]')
    if (!el) return null
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width * 0.38
    const n = HUBS.length - 1
    return HUBS.map((_, i) => {
      if (!i) return { x: cx, y: cy }
      const a = ((i - 1) / n) * Math.PI * 2 + t * 0.00005 - Math.PI / 2
      return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.86 }
    })
  }
  const stepPos = () =>
    qa('[data-field-step]').map((d) => {
      const r = d.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })
  const along = (pts: Pt[], s: number): Pt => {
    const seg = pts.length - 1, f = s * seg, i = Math.min(seg - 1, Math.floor(f)), u = f - i
    return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * u, y: pts[i].y + (pts[i + 1].y - pts[i].y) * u }
  }

  const setTargets = (t: number) => {
    const heroTop = q<HTMLElement>('[data-field-mode="hero"]')?.getBoundingClientRect().top ?? 0
    const hubs = mode === 'network' ? hubPos(t) : null
    const steps = mode === 'process' ? stepPos() : null
    const ring = mode === 'cta' ? q<HTMLElement>('[data-field-ring]')?.getBoundingClientRect() : undefined
    const spokes = HUBS.length - 1
    for (let i = 0; i < P.length; i++) {
      const p = P[i]
      p.tx = null
      p.hub = 0
      const st = STAGES[stage]
      const pt = mode === 'hero' && i < wordCount && st.s ? shapes[st.s][i] : undefined
      if (pt && (!st.build || stageT > p.delay)) {
        p.tx = pt[0]
        p.ty = pt[1] + heroTop
      } else if (hubs && spokes > 0 && i % 5 < 2) {
        const h = 1 + (i % spokes), hp = hubs[h]
        const a = p.seed * 6.283 + t * (0.0004 + p.seed * 0.0005), rr = 16 + p.seed * 34
        p.tx = hp.x + Math.cos(a) * rr
        p.ty = hp.y + Math.sin(a) * rr
        p.hub = h
      } else if (steps && steps.length > 1 && i % 2 === 0) {
        const pt = along(steps, (p.seed + t * 0.00007) % 1)
        p.tx = pt.x
        p.ty = pt.y + Math.sin(t * 0.002 + p.seed * 40) * 14
      } else if (ring && i % 3 === 0) {
        const a = p.seed * 6.283 + t * 0.0003
        p.tx = ring.left + ring.width / 2 + Math.cos(a) * (ring.width * 0.5 + 50 + p.seed * 60)
        p.ty = ring.top + ring.height / 2 + Math.sin(a) * (ring.height * 0.5 + 46 + p.seed * 50)
      }
    }
    return hubs
  }

  const move = (dt: number, t: number) => {
    const damp = Math.pow(0.84, dt), drift = Math.pow(0.985, dt)
    for (const p of P) {
      if (p.tx != null) {
        p.vx = (p.vx + (p.tx - p.x) * 0.014 * dt) * damp
        p.vy = (p.vy + (p.ty - p.y) * 0.014 * dt) * damp
      } else {
        const a = Math.sin(p.x * 0.0016 + t * 0.00011) * 2 + Math.cos(p.y * 0.0019 - t * 0.00009) * 2
        p.vx += Math.cos(a) * 0.03 * dt
        p.vy += Math.sin(a) * 0.03 * dt - scrollV * 0.02 * dt
        const sp = Math.hypot(p.vx, p.vy), max = 1.1 + Math.abs(scrollV) * 0.08
        if (sp > max) {
          p.vx *= max / sp
          p.vy *= max / sp
        }
        p.vx *= drift
        p.vy *= drift
      }
      if (mouse.on) {
        const dx = mouse.x - p.x, dy = mouse.y - p.y, d2 = dx * dx + dy * dy
        if (d2 < 32000 && d2 > 40) {
          const f = ((p.tx != null ? 0.06 : 0.25) / Math.sqrt(d2)) * dt * 0.1
          p.vx += dx * f
          p.vy += dy * f
        }
      }
      for (const s of shocks) {
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1
        if (Math.abs(d - s.r) < 40) {
          p.vx += (dx / d) * 2.2
          p.vy += (dy / d) * 2.2
        }
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.tx == null) {
        if (p.x < -20) p.x = W + 20
        else if (p.x > W + 20) p.x = -20
        if (p.y < -20) p.y = H + 20
        else if (p.y > H + 20) p.y = -20
      }
    }
  }

  const draw = (t: number, hubs: Pt[] | null, trails: boolean) => {
    ctx.fillStyle = trails ? 'rgba(7,11,20,.42)' : '#070b14'
    ctx.fillRect(0, 0, W, H)

    // Links between free nodes, found through a grid.
    const L = 104, cells = new Map<string, Particle[]>(), free: Particle[] = []
    for (let i = 0; i < P.length; i++) {
      const p = P[i]
      if ((i >= wordCount || i % 4 === 0) && p.tx == null && p.x > -10 && p.x < W + 10 && p.y > -10 && p.y < H + 10) {
        free.push(p)
        const k = `${(p.x / L) | 0},${(p.y / L) | 0}`
        const list = cells.get(k)
        if (list) list.push(p)
        else cells.set(k, [p])
      }
    }
    const buckets = [new Path2D(), new Path2D(), new Path2D()]
    linkCount = 0
    for (const p of free) {
      const cx = (p.x / L) | 0, cy = (p.y / L) | 0
      let made = 0
      for (let ox = 0; ox <= 1 && made < 4; ox++)
        for (let oy = -1; oy <= 1 && made < 4; oy++) {
          if (ox === 0 && oy < 0) continue
          const list = cells.get(`${cx + ox},${cy + oy}`)
          if (!list) continue
          for (const o of list) {
            if (o === p || (ox === 0 && oy === 0 && o.x <= p.x)) continue
            const d = Math.hypot(p.x - o.x, p.y - o.y)
            if (d < L) {
              const b = buckets[d < L * 0.4 ? 0 : d < L * 0.7 ? 1 : 2]
              b.moveTo(p.x, p.y)
              b.lineTo(o.x, o.y)
              linkCount++
              if (++made >= 4) break
            }
          }
        }
    }
    ctx.lineWidth = 0.7
    const dim = mode === 'hero' ? 0.55 : 1
    ;[0.32, 0.18, 0.08].forEach((a, i) => {
      ctx.strokeStyle = `rgba(124,175,255,${a * dim})`
      ctx.stroke(buckets[i])
    })

    if (mouse.on) {
      ctx.beginPath()
      let m = 0
      for (const p of P) {
        if (m > 22) break
        if (Math.hypot(p.x - mouse.x, p.y - mouse.y) < 150) {
          ctx.moveTo(mouse.x, mouse.y)
          ctx.lineTo(p.x, p.y)
          m++
        }
      }
      ctx.strokeStyle = 'rgba(207,226,255,.22)'
      ctx.stroke()
    }

    if (hubAlpha > 0.01 && hubs) {
      ctx.globalAlpha = hubAlpha
      ctx.lineWidth = 1
      for (let i = 1; i < hubs.length; i++) {
        const g = ctx.createLinearGradient(hubs[0].x, hubs[0].y, hubs[i].x, hubs[i].y)
        g.addColorStop(0, 'rgba(238,243,255,.35)')
        g.addColorStop(1, rgba(HUBS[i].color, hl === i ? 0.9 : 0.4))
        ctx.strokeStyle = g
        ctx.beginPath()
        ctx.moveTo(hubs[0].x, hubs[0].y)
        ctx.lineTo(hubs[i].x, hubs[i].y)
        ctx.stroke()
        const n = i === hubs.length - 1 ? 1 : i + 1
        ctx.strokeStyle = 'rgba(124,175,255,.12)'
        ctx.beginPath()
        ctx.moveTo(hubs[i].x, hubs[i].y)
        ctx.lineTo(hubs[n].x, hubs[n].y)
        ctx.stroke()
      }
      for (const k of packets) {
        const a = hubs[k.from], b = hubs[k.to]
        if (!a || !b) continue
        ctx.fillStyle = HUBS[k.to === 0 ? k.from : k.to].color
        ctx.beginPath()
        ctx.arc(a.x + (b.x - a.x) * k.u, a.y + (b.y - a.y) * k.u, 2.6, 0, 6.283)
        ctx.fill()
      }
      ctx.font = '500 13px Inter, sans-serif'
      ctx.textBaseline = 'middle'
      hubs.forEach((h, i) => {
        const lit = hl === i || i === 0
        ctx.fillStyle = HUBS[i].color
        ctx.shadowColor = HUBS[i].color
        ctx.shadowBlur = lit ? 22 : 10
        ctx.beginPath()
        ctx.arc(h.x, h.y, lit ? 9 : 6, 0, 6.283)
        ctx.fill()
        ctx.shadowBlur = 0
        if (hl === i) {
          ctx.strokeStyle = rgba(HUBS[i].color, 0.5)
          ctx.beginPath()
          ctx.arc(h.x, h.y, 20 + Math.sin(t * 0.006) * 4, 0, 6.283)
          ctx.stroke()
        }
        const right = h.x >= hubs[0].x - 1
        ctx.textAlign = i === 0 ? 'center' : right ? 'left' : 'right'
        ctx.fillStyle = lit ? '#ffffff' : '#c4cfe6'
        ctx.fillText(HUBS[i].name, i === 0 ? h.x : h.x + (right ? 16 : -16), i === 0 ? h.y + 24 : h.y)
      })
      ctx.globalAlpha = 1
    }

    // Nodes, batched by colour.
    // A node that has found its place is a bright dot; one still travelling is a glyph.
    const byColor = new Map<string, Path2D>(), glow = new Path2D(), core = new Path2D(), half = CELL / 2
    for (let i = 0; i < P.length; i++) {
      const p = P[i]
      if (mode === 'hero' && i < wordCount && p.tx != null && Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) < 6) {
        glow.rect(p.x - 3.5, p.y - 3.5, 7, 7)
        core.rect(p.x - 1.3, p.y - 1.3, 2.6, 2.6)
        continue
      }
      if (p.hub && hubAlpha > 0.3) {
        const c = HUBS[p.hub].color
        let path = byColor.get(c)
        if (!path) byColor.set(c, (path = new Path2D()))
        path.rect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s)
        continue
      }
      if (p.x < -half || p.x > W + half || p.y < -half || p.y > H + half) continue
      const near = mouse.on && Math.abs(p.x - mouse.x) < 120 && Math.abs(p.y - mouse.y) < 120
      if (trails && Math.random() < (near ? 0.2 : 0.004)) p.g = (Math.random() * GLYPHS.length) | 0
      const row = near || p.tx != null ? 1 : 0
      if (atlas) ctx.drawImage(atlas, p.g * CELL * 2, row * CELL * 2, CELL * 2, CELL * 2, p.x - half, p.y - half, CELL, CELL)
    }
    for (const [c, path] of byColor) {
      ctx.fillStyle = c
      ctx.fill(path)
    }
    ctx.fillStyle = 'rgba(76,155,255,.16)'
    ctx.fill(glow)
    ctx.fillStyle = '#e4efff'
    ctx.fill(core)

    ctx.lineWidth = 1.5
    for (const s of shocks) {
      ctx.strokeStyle = `rgba(156,200,255,${Math.max(0, 0.5 - s.r / 600)})`
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.r, 0, 6.283)
      ctx.stroke()
    }
  }

  const setStage = (n: number) => {
    stage = n
    stageT = 0
    const st = STAGES[stage]
    if (st.s === null)
      for (let i = 0; i < wordCount; i++) {
        const a = Math.random() * 6.283, f = 2 + Math.random() * 4
        P[i].vx += Math.cos(a) * f
        P[i].vy += Math.sin(a) * f
      }
    if (st.line !== shownLine) {
      shownLine = st.line
      onLine(st.line)
    }
  }

  const setHl = (i: number) => {
    hl = i
    qa('[data-field-hub]').forEach((a) => a.toggleAttribute('data-hl', Number(a.dataset.fieldHub) === i))
    if (reduce.matches) render(performance.now())
  }

  const render = (now: number) => {
    const still = reduce.matches
    const dt = last ? Math.min((now - last) / 16.7, 3) : 1
    last = now
    const sy = window.scrollY
    scrollV = scrollV * 0.85 + (sy - lastScroll) * 0.15
    lastScroll = sy
    if (!still && mode === 'hero') {
      stageT += dt * 16.7
      if (stageT > STAGES[stage].d) setStage((stage + 1) % STAGES.length)
    }
    hubAlpha = still ? (mode === 'network' ? 1 : 0) : hubAlpha + ((mode === 'network' ? 1 : 0) - hubAlpha) * 0.06 * dt
    if (!still && mode === 'network' && Math.random() < 0.09 * dt) {
      const to = hl > 0 && Math.random() < 0.6 ? hl : 1 + ((Math.random() * (HUBS.length - 1)) | 0)
      packets.push(Math.random() < 0.7 ? { from: 0, to, u: 0 } : { from: to, to: 0, u: 0 })
    }
    for (let i = packets.length - 1; i >= 0; i--) if ((packets[i].u += 0.012 * dt) >= 1) packets.splice(i, 1)
    for (let i = shocks.length - 1; i >= 0; i--) if ((shocks[i].r += 9 * dt) > 600) shocks.splice(i, 1)

    const hubs = setTargets(now) ?? (hubAlpha > 0.01 ? hubPos(now) : null)
    if (still) {
      for (const p of P) if (p.tx != null) { p.x = p.tx; p.y = p.ty }
    } else move(dt, now)
    draw(now, hubs, !still)

    if (now - lastStat > 500) {
      lastStat = now
      qa('[data-field-stat="links"]').forEach((el) => (el.textContent = linkCount.toLocaleString()))
    }
  }

  const loop = (now: number) => {
    if (stopped) return
    render(now)
    raf = reduce.matches ? 0 : requestAnimationFrame(loop)
  }
  const kick = () => {
    if (stopped) return
    if (reduce.matches) render(performance.now())
    else if (!raf) raf = requestAnimationFrame(loop)
  }

  // Which section is in charge of the field.
  const sections = qa('[data-field-mode]')
  const io = new IntersectionObserver(
    () => {
      let best: { v: number; m: Mode } | null = null
      for (const s of sections) {
        const r = s.getBoundingClientRect()
        const v = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0))
        if (!best || v > best.v) best = { v, m: s.dataset.fieldMode as Mode }
      }
      if (best && best.m !== mode) {
        mode = best.m
        if (mode === 'hero' && !reduce.matches) setStage(0)
        if (reduce.matches) render(performance.now())
      }
    },
    { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] },
  )
  sections.forEach((s) => io.observe(s))

  const onMove = (e: PointerEvent) => {
    mouse.x = e.clientX
    mouse.y = e.clientY
    mouse.on = e.pointerType === 'mouse'
    if (mode === 'network' && hubAlpha > 0.5) {
      const hubs = hubPos(performance.now())
      let near = -1
      hubs?.forEach((h, i) => {
        if (i && Math.hypot(h.x - e.clientX, h.y - e.clientY) < 30) near = i
      })
      const onRow = e.target instanceof Element && e.target.closest('[data-field-hub]')
      if (near !== -1 || (hl !== -1 && !onRow)) setHl(near)
    }
  }
  const onLeave = () => (mouse.on = false)
  const onDown = (e: PointerEvent) => {
    if (e.target instanceof Element && e.target.closest('a,button,input,textarea,select,label')) return
    if (!reduce.matches) shocks.push({ x: e.clientX, y: e.clientY, r: 0 })
  }
  const wordEl = q<HTMLElement>('[data-field-word]')
  const onWord = () => {
    if (!reduce.matches) setStage((stage + 1) % STAGES.length)
  }
  const hubEls = qa('[data-field-hub]')
  const hubOn = (e: Event) => {
    const el = e.currentTarget as HTMLElement
    const i = Number(el.dataset.fieldHub)
    setHl(i)
    if (el.dataset.fieldBurst !== undefined && !reduce.matches)
      for (let k = 0; k < 40; k++) packets.push({ from: 0, to: i, u: Math.random() })
  }
  const hubOff = () => setHl(-1)
  let rt = 0
  const onResize = () => {
    window.clearTimeout(rt)
    rt = window.setTimeout(resize, 150)
  }
  const onScroll = () => reduce.matches && render(performance.now())
  const onReduce = () => {
    setStage(reduce.matches ? STILL : 0)
    if (!reduce.matches) kick()
    else render(performance.now())
  }

  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerleave', onLeave)
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('resize', onResize)
  window.addEventListener('scroll', onScroll, { passive: true })
  reduce.addEventListener('change', onReduce)
  wordEl?.addEventListener('click', onWord)
  hubEls.forEach((el) => {
    el.addEventListener('mouseenter', hubOn)
    el.addEventListener('focus', hubOn)
    el.addEventListener('mouseleave', hubOff)
    el.addEventListener('blur', hubOff)
  })

  const fontsReady = document.fonts
    ? Promise.all([document.fonts.load('700 100px "Space Grotesk"'), document.fonts.load('500 11px "JetBrains Mono"')]).catch(() => undefined)
    : Promise.resolve()
  void fontsReady.then(() => {
    if (stopped) return
    setStage(reduce.matches ? STILL : 0)
    resize()
    kick()
  })

  return () => {
    stopped = true
    cancelAnimationFrame(raf)
    window.clearTimeout(rt)
    io.disconnect()
    window.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerleave', onLeave)
    window.removeEventListener('pointerdown', onDown)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('scroll', onScroll)
    reduce.removeEventListener('change', onReduce)
    wordEl?.removeEventListener('click', onWord)
    hubEls.forEach((el) => {
      el.removeEventListener('mouseenter', hubOn)
      el.removeEventListener('focus', hubOn)
      el.removeEventListener('mouseleave', hubOff)
      el.removeEventListener('blur', hubOff)
    })
  }
}
