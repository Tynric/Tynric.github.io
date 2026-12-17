import {useLayoutEffect, useRef, useState} from 'react'
import './habits.css'

const HABITS = [
  '01.jpg', '03.jpg', '04.jpg', '05.jpg', '06.jpg', '07.jpg', '08.jpg', '09.jpg',
  '10.jpg', '11.jpg', '12.jpg', '13.jpg', '14.jpg', '15.jpg', '16.jpg', '17.jpg',
  '19-shower.jpg', '20-deadline.jpg', '21-beside-bed.jpg'
]

const count = HABITS.length
const wrap = n => ((n % count) + count) % count
const number = i => String(i+1).padStart(2,'0')
const src = i => '/images/habits/' + HABITS[i]

function Controls({step,paused,toggle}){
  return <div className="filmControls">
    <button aria-label="Previous frame" onClick={()=>step(-1)}>←</button>
    {toggle && <button className="filmPause" aria-label={paused?'Play':'Pause'} onClick={toggle}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d={paused?'M3 1L14 8L3 15Z':'M3 2H6V14H3ZM10 2H13V14H10Z'}/>
      </svg>
    </button>}
    <button aria-label="Next frame" onClick={()=>step(1)}>→</button>
  </div>
}

export default function Habits(){
  const strip = useRef(null)
  const dialog = useRef(null)
  const player = useRef({})
  const [paused,setPaused] = useState(false)
  const [zoom,setZoom] = useState(null)

  useLayoutEffect(()=>{
    const row = strip.current
    const cards = [...row.children]
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let width, pitch, pos = 0, target = null, velocity = 0
    let visible = false, drag = null, last = 0, frame = 0
    const api = player.current

    // Measure once per resize. The tangent of the curve keeps adjacent edges aligned.
    function paint(){
      api.active = wrap(Math.round(pos))
      cards.forEach((card,i)=>{
        const distance = wrap(i-pos+count/2)-count/2
        const x = distance*pitch
        const hidden = Math.abs(x) > width/2 + pitch*.65 && card !== drag?.card
        if(card.hidden !== hidden) card.hidden = hidden
        if(hidden) return
        const t = x / width
        const bend = reduced.matches ? 0 : width <= 760 ? .095 : .18
        const y = -bend*t*x
        const angle = Math.atan(-2*bend*t)
        card.style.transform = `translate3d(${x}px,${y}px,0) skewY(${angle}rad)`
        card.style.opacity = 1 - Math.min(.68, t*t*2.4)
      })
    }
    function resize(){
      width = row.clientWidth
      // Use untransformed width even when the nearest card is between frames.
      pitch = cards.find(card=>!card.hidden).offsetWidth
      paint()
    }
    function tick(now){
      frame = 0
      if(!visible || drag || dialog.current.open) return
      const dt = Math.min(48,now-last)
      last = now
      if(target !== null){
        pos += (target-pos)*(1-Math.exp(-dt/105))
        if(Math.abs(target-pos)<.002){pos=target;target=null}
      }else if(!api.paused && !reduced.matches){
        velocity += (100/pitch-velocity)*(1-Math.exp(-dt/260))
        pos += velocity*dt/1000
      }else return
      paint()
      frame = requestAnimationFrame(tick)
    }
    function wake(){
      if(frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    function seek(to){
      velocity = 0
      if(reduced.matches){pos=to;target=null;paint()}
      else {target=to;wake()}
    }
    api.step = dir=>seek(Math.round(target ?? pos)+dir)
    api.toggle = value=>{
      api.paused=value
      if(value) velocity=0
      wake()
    }
    api.center = i=>{
      pos=i;target=null;velocity=0;paint();wake()
    }
    api.down = e=>{
      if(e.button!==0 || !e.isPrimary) return
      drag={card:e.target,id:e.pointerId,x:e.clientX,start:pos,time:e.timeStamp}
      target=null
      velocity=0
      api.moved=false
      e.target.setPointerCapture(e.pointerId)
    }
    api.move = e=>{
      if(drag?.id!==e.pointerId) return
      const dx=drag.x-e.clientX
      if(!api.moved && Math.abs(dx)<6) return
      api.moved=true
      const next=drag.start+dx/pitch
      velocity=Math.max(-4,Math.min(4,(next-pos)*1000/Math.max(10,e.timeStamp-drag.time)))
      drag.time=e.timeStamp
      pos=next
      paint()
    }
    api.up = e=>{
      if(drag?.id!==e.pointerId) return
      if(e.timeStamp-drag.time>90 || e.type==='pointercancel') velocity=0
      drag=null
      if(api.moved && (api.paused || reduced.matches)) seek(Math.round(pos))
      wake()
    }
    function onWheel(e){
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (width || row.clientWidth) : 1
      const dx = e.deltaX * unit
      const dy = e.deltaY * unit
      if(Math.abs(dx) <= Math.abs(dy) || Math.abs(dx) < 0.5 || !pitch) return
      e.preventDefault()
      target = null
      velocity = 0
      pos += dx / pitch
      paint()
      wake()
    }
    const size=new ResizeObserver(resize)
    size.observe(row)
    const viewport=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()})
    viewport.observe(row)
    row.addEventListener('wheel', onWheel, {passive: false})
    reduced.addEventListener('change',wake)
    resize()
    return ()=>{
      cancelAnimationFrame(frame)
      size.disconnect()
      viewport.disconnect()
      row.removeEventListener('wheel', onWheel)
      reduced.removeEventListener('change',wake)
    }
  },[])

  function open(i){
    setZoom(i)
    dialog.current.showModal()
  }
  const step=dir=>player.current.step(dir)
  const flip=dir=>setZoom(i=>wrap(i+dir))
  function arrows(e,move){
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      move(e.key==='ArrowLeft'?-1:1)
    }
  }
  return <section id="habits" className="habits" data-fade>
    <div className="habitsHead">
      <h2 id="habits-title">Personality</h2>
      <Controls step={step} paused={paused} toggle={()=>{player.current.toggle(!paused);setPaused(!paused)}}/>
    </div>
    <div className="habitsTrack" ref={strip} role="group" aria-labelledby="habits-title" tabIndex={0}
      onKeyDown={e=>{
        arrows(e,step)
        if(e.key==='Enter' && e.target===strip.current) open(player.current.active)
      }}
      onPointerDown={e=>player.current.down(e)} onPointerMove={e=>player.current.move(e)}
      onPointerUp={e=>player.current.up(e)} onPointerCancel={e=>player.current.up(e)}>
      {HABITS.map((name,i)=><button key={name} className="habitCard" tabIndex={-1}
        aria-label={'View frame '+number(i)} onClick={e=>{
          if(!e.detail || !player.current.moved) open(i)
        }}>
        <img src={src(i)} alt="" draggable="false" decoding="async"/>
      </button>)}
    </div>
    <dialog className="filmViewer" ref={dialog} aria-label="Personality" onKeyDown={e=>arrows(e,flip)}
      onClose={()=>{player.current.center(zoom);setZoom(null);strip.current.focus({preventScroll:true})}}
      onClick={e=>{if(e.target===dialog.current) dialog.current.close()}}>
      {zoom!==null && <>
        <button className="filmClose" aria-label="Close" onClick={()=>dialog.current.close()}>×</button>
        <img key={zoom} src={src(zoom)} alt={'Personality '+number(zoom)}/>
        <div className="filmBar">{number(zoom)} / {count}<Controls step={flip}/></div>
      </>}
    </dialog>
  </section>
}
