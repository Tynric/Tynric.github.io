import {useEffect, useRef, useState} from 'react'
import Lenis from 'lenis'
import Signature from './Signature'

// Global Lenis inertia scrolling + top hairline scroll progress rail.
export function SmoothScroll(){
  const barRef = useRef(null)

  useEffect(()=>{
    const bar = barRef.current
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')

    function updateBar(){
      if(!bar) return
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const ratio = Math.max(0, Math.min(1, window.scrollY / max))
      bar.style.transform = `scaleX(${ratio})`
    }

    window.addEventListener('scroll', updateBar, {passive:true})
    window.addEventListener('resize', updateBar)
    updateBar()

    if(reduced.matches){
      return ()=>{
        window.removeEventListener('scroll', updateBar)
        window.removeEventListener('resize', updateBar)
      }
    }

    const lenis = new Lenis({
      duration: 1.12,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
      prevent: node => Boolean(node.closest('dialog[open], .viewPort, .labDrawer'))
    })
    window.__lenis = lenis

    let raf = 0
    function frame(time){
      lenis.raf(time)
      updateBar()
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    function onClick(e){
      const link = e.target.closest('a[href^="#"]')
      if(!link) return
      const id = link.getAttribute('href').slice(1)
      const target = id ? document.getElementById(id) : null
      if(target){
        e.preventDefault()
        lenis.scrollTo(target, {offset: 0, duration: 1.2})
      }
    }
    document.addEventListener('click', onClick)

    return ()=>{
      cancelAnimationFrame(raf)
      document.removeEventListener('click', onClick)
      window.removeEventListener('scroll', updateBar)
      window.removeEventListener('resize', updateBar)
      lenis.destroy()
      delete window.__lenis
    }
  }, [])

  return <div className="scrollRail" aria-hidden="true"><i ref={barRef}/></div>
}

// Subtle magnetic attraction for [data-magnetic] buttons without any cursor overlay.
export function MagneticCursor(){
  useEffect(()=>{
    const fine = matchMedia('(hover: hover) and (pointer: fine)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    if(!fine.matches || reduced.matches) return

    let activeMag = null

    function onMove(e){
      const mag = e.target?.closest?.('[data-magnetic]')
      if(activeMag && activeMag !== mag){
        activeMag.style.removeProperty('--mag-x')
        activeMag.style.removeProperty('--mag-y')
      }
      activeMag = mag || null

      if(activeMag){
        const r = activeMag.getBoundingClientRect()
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.22
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.22
        const mx = Math.max(-12, Math.min(12, dx))
        const my = Math.max(-8, Math.min(8, dy))
        activeMag.style.setProperty('--mag-x', mx.toFixed(1) + 'px')
        activeMag.style.setProperty('--mag-y', my.toFixed(1) + 'px')
      }
    }

    function onLeave(){
      if(activeMag){
        activeMag.style.removeProperty('--mag-x')
        activeMag.style.removeProperty('--mag-y')
        activeMag = null
      }
    }

    window.addEventListener('pointermove', onMove, {passive:true})
    document.addEventListener('mouseleave', onLeave)

    return ()=>{
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      if(activeMag){
        activeMag.style.removeProperty('--mag-x')
        activeMag.style.removeProperty('--mag-y')
      }
    }
  }, [])

  return null
}

// One-time-per-session editorial silver signature curtain reveal.
export function CurtainPreloader(){
  const [phase, setPhase] = useState(()=>{
    if(typeof window === 'undefined') return 'done'
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return 'done'
    try{
      if(sessionStorage.getItem('tynric-intro-seen')) return 'done'
      sessionStorage.setItem('tynric-intro-seen', '1')
    }catch{}
    return 'writing'
  })

  useEffect(()=>{
    if(phase === 'done') return
    const t1 = setTimeout(()=>setPhase('lifting'), 920)
    const t2 = setTimeout(()=>setPhase('done'), 1620)
    return ()=>{ clearTimeout(t1); clearTimeout(t2) }
  }, [])

  if(phase === 'done') return null
  return <div className={`curtainPreloader${phase==='lifting'?' is-lifting':''}`} aria-hidden="true">
    <div className="curtainInner">
      <Signature className="curtainSig"/>
      <small>AI AGENT BUILDER　·　STUDIO</small>
    </div>
  </div>
}
