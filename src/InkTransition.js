import {useEffect} from 'react'

// Home ↔ about ink spread. The existing curtain view-transition stays in
// place for history navigations; link clicks cover the live page in ink,
// then reveal the next page from the same point.
const INK = '#08090c'
const SILVER = 'rgba(214, 224, 238, 0.5)'
const DROPS = [
  {ang: 0.55, spread: 0.72, size: 0.2, delay: 0.04, seed: 3.1},
  {ang: 2.25, spread: 0.64, size: 0.16, delay: 0.1, seed: 7.4},
  {ang: 3.55, spread: 0.8, size: 0.13, delay: 0.16, seed: 5.2},
  {ang: 4.85, spread: 0.58, size: 0.18, delay: 0.08, seed: 9.6},
  {ang: 1.35, spread: 0.46, size: 0.09, delay: 0.2, seed: 2.2}
]

let revealStarted = false
let covering = false

function prefersReducedMotion(){
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

function normalize(pathname){
  const trimmed = (pathname || '/').replace(/\/+$/, '')
  return trimmed || '/'
}

function isHomeAboutSwap(fromPath, toPath){
  const from = normalize(fromPath)
  const to = normalize(toPath)
  if(from === to) return false
  return (from === '/' || from === '/about') && (to === '/' || to === '/about')
}

function ease(t){
  return Math.pow(Math.min(1, Math.max(0, t)), 1.85)
}

function hash(n){
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

function noise(v){
  const i = Math.floor(v)
  const f = v - i
  const u = f * f * (3 - 2 * f)
  return hash(i) + (hash(i + 1) - hash(i)) * u
}

function traceBlob(ctx, x, y, radius, seed, wobble){
  const steps = 110
  ctx.beginPath()
  for(let i = 0; i <= steps; i++){
    const a = (i / steps) * Math.PI * 2
    const n = noise(seed + a * 2.15)
    const n2 = noise(seed * 1.8 + a * 5.4)
    const r = Math.max(0, radius * (1 + (n - 0.5) * wobble + (n2 - 0.5) * wobble * 0.55))
    const px = x + Math.cos(a) * r
    const py = y + Math.sin(a) * r
    if(i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function dropT(t, delay){
  if(t <= delay) return 0
  return ease((t - delay) / (1 - delay))
}

function reach(w, h, ox, oy){
  return Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy)) * 1.46
}

function paint(ctx, w, h, ox, oy, t, mode){
  const R = Math.max(1.2, ease(Math.min(1, t)) * reach(w, h, ox, oy))
  ctx.clearRect(0, 0, w, h)

  if(mode === 'reveal'){
    ctx.globalCompositeOperation = 'source-over'
    ctx.filter = 'none'
    ctx.fillStyle = INK
    ctx.fillRect(0, 0, w, h)
  }

  ctx.save()
  if(mode === 'reveal') ctx.globalCompositeOperation = 'destination-out'
  ctx.filter = 'blur(18px)'
  if(mode === 'cover'){
    ctx.fillStyle = SILVER
    traceBlob(ctx, ox, oy, R * 1.04, 2.4, 0.16)
    ctx.fill()
  }
  ctx.fillStyle = mode === 'reveal' ? '#000' : INK
  traceBlob(ctx, ox, oy, R, 2.4, 0.14)
  ctx.fill()
  for(const d of DROPS){
    const local = dropT(t, d.delay)
    if(local <= 0) continue
    const dist = R * d.spread
    traceBlob(
      ctx,
      ox + Math.cos(d.ang) * dist,
      oy + Math.sin(d.ang) * dist,
      R * d.size * local,
      d.seed,
      0.4
    )
    ctx.fill()
  }
  ctx.restore()

  if(mode === 'cover'){
    ctx.globalCompositeOperation = 'source-over'
    ctx.filter = 'none'
    ctx.fillStyle = INK
    traceBlob(ctx, ox, oy, R * 0.9, 2.4, 0.1)
    ctx.fill()
    if(t > 0.985) ctx.fillRect(0, 0, w, h)
    ctx.save()
    ctx.filter = 'blur(16px)'
    ctx.strokeStyle = 'rgba(226, 234, 244, 0.38)'
    ctx.lineWidth = Math.max(6, R * 0.02)
    traceBlob(ctx, ox, oy, R * 1.01, 2.4, 0.14)
    ctx.stroke()
    ctx.restore()
    return
  }

  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.filter = 'blur(7px)'
  ctx.strokeStyle = 'rgba(226, 234, 244, 0.42)'
  ctx.lineWidth = Math.max(10, R * 0.018)
  traceBlob(ctx, ox, oy, R * 0.98, 2.4, 0.14)
  ctx.stroke()
  ctx.restore()
  if(t > 0.985) ctx.clearRect(0, 0, w, h)
}

function play(origin, mode, onDone){
  const canvas = document.createElement('canvas')
  canvas.className = 'inkBleed'
  canvas.setAttribute('aria-hidden', 'true')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = Math.max(1, window.innerWidth)
  const h = Math.max(1, window.innerHeight)
  canvas.width = Math.floor(w * dpr)
  canvas.height = Math.floor(h * dpr)
  canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;z-index:10080;pointer-events:${mode === 'cover' ? 'auto' : 'none'};background:transparent`
  const ctx = canvas.getContext('2d')
  if(!ctx){
    if(mode === 'reveal') document.documentElement.classList.remove('ink-reveal')
    if(mode === 'cover') onDone()
    return () => {}
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  document.body.appendChild(canvas)
  paint(ctx, w, h, origin.x, origin.y, 0, mode)
  if(mode === 'reveal'){
    document.documentElement.classList.remove('ink-reveal')
    clearTimeout(window.__inkFallback)
  }

  const dur = mode === 'cover' ? 1080 : 980
  const start = performance.now()
  let frame = 0
  let finished = false
  function finish(){
    if(finished) return
    finished = true
    cancelAnimationFrame(frame)
    clearTimeout(safety)
    if(mode === 'reveal') canvas.remove()
    onDone?.()
  }
  function tick(now){
    const t = Math.min(1, (now - start) / dur)
    paint(ctx, w, h, origin.x, origin.y, t, mode)
    if(t < 1) frame = requestAnimationFrame(tick)
    else finish()
  }
  const safety = setTimeout(finish, dur + 420)
  frame = requestAnimationFrame(tick)
  return finish
}

function readOrigin(){
  let x = 0.5
  let y = 0.48
  try{
    const sx = Number(sessionStorage.getItem('ink-x'))
    const sy = Number(sessionStorage.getItem('ink-y'))
    if(Number.isFinite(sx)) x = Math.min(1, Math.max(0, sx))
    if(Number.isFinite(sy)) y = Math.min(1, Math.max(0, sy))
    sessionStorage.removeItem('ink-reveal')
    sessionStorage.removeItem('ink-x')
    sessionStorage.removeItem('ink-y')
  }catch{}
  return {x: x * window.innerWidth, y: y * window.innerHeight}
}

function remember(origin){
  try{
    sessionStorage.setItem('ink-reveal', '1')
    sessionStorage.setItem('ink-x', (origin.x / Math.max(1, window.innerWidth)).toFixed(4))
    sessionStorage.setItem('ink-y', (origin.y / Math.max(1, window.innerHeight)).toFixed(4))
  }catch{}
}

export function useInkTransition(){
  useEffect(() => {
    if(!revealStarted && document.documentElement.classList.contains('ink-reveal') && !prefersReducedMotion()){
      revealStarted = true
      play(readOrigin(), 'reveal')
    }

    function onClick(e){
      if(covering || prefersReducedMotion()) return
      if(e.defaultPrevented || e.button !== 0) return
      if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = e.target?.closest?.('a[href]')
      if(!a || a.hasAttribute('download')) return
      if(a.target && a.target !== '_self') return
      let url
      try{ url = new URL(a.href, location.href) }catch{ return }
      if(url.origin !== location.origin) return
      if(!isHomeAboutSwap(location.pathname, url.pathname)) return
      e.preventDefault()
      const rect = a.getBoundingClientRect()
      const origin = (e.clientX === 0 && e.clientY === 0)
        ? {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2}
        : {x: e.clientX, y: e.clientY}
      covering = true
      remember(origin)
      play(origin, 'cover', () => location.assign(url.href))
    }

    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
}
