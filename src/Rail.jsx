import {Children, cloneElement, useLayoutEffect, useRef, useState} from 'react'

export default function Rail({id, heading, children, track, style, fade=false}){
  const strip = useRef(null)
  const [paused, setPaused] = useState(false)
  const [copies, setCopies] = useState(1)
  const items = Children.toArray(children)

  useLayoutEffect(()=>{
    const row = strip.current
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, previous = 0, offset = 0, last = 0, period = 0, held = false, visible = false
    let skew = 0

    function measure(){
      const first = row.children[0], next = row.children[items.length]
      if(!next) return
      period = next.offsetLeft - first.offsetLeft
      if(period > 0) setCopies(Math.max(1, Math.ceil(row.clientWidth / period)))
    }

    function play(now){
      const dt = Math.min(50, now - previous)
      previous = now
      const position = row.scrollLeft
      const delta = position - last
      if(Math.abs(delta) > 0.75) offset = position

      // Velocity-reactive liquid skew during manual scroll / swipe
      const targetSkew = Math.max(-5.5, Math.min(5.5, delta * -0.14))
      skew += (targetSkew - skew) * 0.14
      if(Math.abs(skew) > 0.02){
        row.style.setProperty('--rail-skew', skew.toFixed(2) + 'deg')
      }else if(skew !== 0){
        skew = 0
        row.style.setProperty('--rail-skew', '0deg')
      }

      if(period && !held && !row.matches(':has(:focus-visible)') && !document.querySelector('.reader[open]')){
        offset = (offset + dt * (track === 'shelf' ? 0.115 : 0.088)) % period
        row.scrollLeft = offset
      }
      last = row.scrollLeft
      frame = requestAnimationFrame(play)
    }

    function sync(){
      cancelAnimationFrame(frame)
      if(!paused && !reduced.matches && visible){
        offset = last = row.scrollLeft
        previous = performance.now()
        frame = requestAnimationFrame(play)
      }else{
        row.style.setProperty('--rail-skew', '0deg')
      }
    }

    const down = () => { held = true }
    const up = () => { held = false }
    const size = new ResizeObserver(measure)
    size.observe(row)
    if(row.firstElementChild) size.observe(row.firstElementChild)
    const viewport = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    viewport.observe(row)
    row.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    reduced.addEventListener('change', sync)
    measure()

    return ()=>{
      cancelAnimationFrame(frame); size.disconnect(); viewport.disconnect()
      row.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      reduced.removeEventListener('change', sync)
    }
  }, [paused, items.length, track])

  return <section id={id} className="rail" style={style} data-fade={fade ? '' : undefined}>
    <div className="pin">{heading}
      <div className={track} ref={strip}>
        {items}
        {Array.from({length: copies}, (_, i) => items.map(item => cloneElement(item, {
          key: i + '-' + item.key, 'data-repeat': '', tabIndex: -1, 'aria-hidden': true
        })))}
      </div>
      <button className="pauseRail" data-magnetic aria-pressed={paused} onClick={() => setPaused(!paused)}>
        {paused ? '▷　Resume' : 'Ⅱ　Pause'}
      </button>
    </div>
  </section>
}
