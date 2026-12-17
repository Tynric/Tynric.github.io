import {useLayoutEffect, useRef, useState} from 'react'
import './habits.css'

const HABITS = [
  '01.jpg', '03.jpg', '04.jpg', '05.jpg', '06.jpg', '07.jpg', '08.jpg', '09.jpg',
  '10.jpg', '11.jpg', '12.jpg', '13.jpg', '14.jpg', '15.jpg', '16.jpg', '17.jpg',
  '19-shower.jpg', '20-deadline.jpg', '21-beside-bed.jpg'
]

// Rail.jsx shelf track (Music): offset += dt * 0.115, with dt in milliseconds.
const SHELF_SPEED = 0.115

function placeCards(row){
  const view = row.getBoundingClientRect()
  const mid = view.left + view.width * 0.5
  const reach = Math.max(1, view.width * 0.42)
  const cards = row.children
  for(let i = 0; i < cards.length; i++){
    const card = cards[i]
    if(card.offsetWidth < 2) continue
    // Layout position, so the scale itself does not feed back into the measure.
    const center = view.left + card.offsetLeft - row.scrollLeft + card.offsetWidth * 0.5
    let t = (center - mid) / reach
    t = Math.max(-1.2, Math.min(1.2, t))
    const dist = Math.min(1, Math.abs(t))
    const emphasis = Math.pow(1 - dist, 1.05)
    const ry = Math.max(-13, Math.min(13, t * -16))
    card.style.setProperty('--s', (0.86 + emphasis * 0.26).toFixed(3))
    card.style.setProperty('--b', (0.88 + emphasis * 0.16).toFixed(3))
    card.style.setProperty('--c', (0.97 + emphasis * 0.07).toFixed(3))
    card.style.setProperty('--ry', ry.toFixed(2) + 'deg')
    card.style.setProperty('--z', (emphasis * 54).toFixed(1) + 'px')
    card.style.setProperty('--dip', (dist * dist * 16).toFixed(1) + 'px')
    card.style.setProperty('--shift', (t * -16).toFixed(1) + 'px')
    card.style.zIndex = String(1 + Math.round(emphasis * 8))
  }
}

function Card({name, hidden}){
  return <figure className="habitCard" data-repeat={hidden ? '' : undefined} aria-hidden={hidden || undefined}>
    <div className="habitFrame">
      <img
        src={'/images/habits/' + name}
        alt=""
        draggable="false"
        width="1280"
        height="720"
        decoding="async"
      />
    </div>
  </figure>
}

export default function Habits(){
  const strip = useRef(null)
  const pausedRef = useRef(false)
  const [paused, setPaused] = useState(false)
  const [copies, setCopies] = useState(1)
  pausedRef.current = paused

  useLayoutEffect(() => {
    const row = strip.current
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, previous = 0, offset = 0, last = 0, period = 0
    let held = false, dragging = false, visible = false
    let originX = 0, originScroll = 0

    function measure(){
      const first = row.children[0]
      const next = row.children[HABITS.length]
      if(!first || !next) return
      period = next.offsetLeft - first.offsetLeft
      if(period > 0) setCopies(Math.max(1, Math.ceil(row.clientWidth / period)))
    }

    function play(now){
      const dt = Math.min(50, now - previous)
      previous = now
      const position = row.scrollLeft
      const delta = position - last
      if(Math.abs(delta) > 0.75) offset = position

      if(period && !held && !pausedRef.current && !row.matches(':focus-visible')){
        offset = (offset + dt * SHELF_SPEED) % period
        row.scrollLeft = offset
      }
      last = row.scrollLeft
      placeCards(row)
      frame = requestAnimationFrame(play)
    }

    function sync(){
      cancelAnimationFrame(frame)
      frame = 0
      if(!reduced.matches && visible){
        offset = last = row.scrollLeft
        previous = performance.now()
        frame = requestAnimationFrame(play)
      }else{
        placeCards(row)
      }
    }

    function down(e){
      held = true
      if(e.pointerType !== 'mouse' || e.button !== 0) return
      dragging = true
      originX = e.clientX
      originScroll = row.scrollLeft
      row.classList.add('is-drag')
      row.setPointerCapture?.(e.pointerId)
    }
    function move(e){
      if(!dragging) return
      row.scrollLeft = originScroll - (e.clientX - originX)
    }
    function up(){
      held = false
      if(!dragging) return
      dragging = false
      row.classList.remove('is-drag')
    }
    function onScroll(){
      if(reduced.matches || !visible) placeCards(row)
    }

    const size = new ResizeObserver(measure)
    size.observe(row)
    if(row.firstElementChild) size.observe(row.firstElementChild)
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    viewport.observe(row)
    row.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    reduced.addEventListener('change', sync)
    row.addEventListener('scroll', onScroll, {passive: true})
    measure()
    placeCards(row)

    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      viewport.disconnect()
      row.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      reduced.removeEventListener('change', sync)
      row.removeEventListener('scroll', onScroll)
    }
  }, [])

  return <section id="habits" className="habits" data-fade>
    <div className="habitsHead">
      <h2 id="habits-title">Personality</h2>
      <button
        type="button"
        className="habitsPause"
        aria-pressed={paused}
        onClick={() => setPaused(value => !value)}
      >
        {paused ? 'Resume' : 'Pause'}
      </button>
    </div>
    <div
      className="habitsTrack"
      ref={strip}
      tabIndex={0}
      aria-labelledby="habits-title"
    >
      {HABITS.map(name => <Card key={name} name={name}/>)}
      {Array.from({length: copies}, (_, copy) => HABITS.map(name => (
        <Card key={copy + '-' + name} name={name} hidden/>
      )))}
    </div>
  </section>
}
