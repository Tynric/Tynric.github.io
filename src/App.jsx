import Signature from './Signature'
import {useRef, useEffect, useState, lazy, Suspense} from 'react'
import {AnimatePresence, motion} from 'framer-motion'
const portrait = '/images/carter.webp'
import Work from './Work'
import LiquidShader from './LiquidShader'
import {SmoothScroll, MagneticCursor, CurtainPreloader} from './MotionChrome'
import {name, photos, contact} from './data'
import {useInkTransition} from './InkTransition'
import '@fontsource-variable/archivo'
import '@fontsource/bodoni-moda/latin-600-italic.css'

const Records = lazy(() => import('./Records'))
const InkGallery = lazy(() => import('./InkGallery'))
const Habits = lazy(() => import('./Habits'))
const Platforms = lazy(() => import('./Platforms'))

const EASE = [0.22, 1, 0.36, 1]

function SplitWord({text, startIndex = 0, italicR = false}){
  return <>
    {[...text].map((ch, idx) => {
      const el = <span className="charMask" key={idx}>
        <span className="char" style={{'--c': startIndex + idx}}>{ch}</span>
      </span>
      return italicR && ch === 'r' ? <em key={idx}>{el}</em> : el
    })}
  </>
}

function Cover(){
  const cover = useRef(null)
  useEffect(()=>{
    const el = cover.current
    const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    function update(){
      frame = 0
      const parent = el.parentElement
      const span = Math.max(1, parent.offsetHeight - el.offsetHeight * 0.25)
      const y = motionQuery.matches ? 0 : Math.max(0, Math.min(1, -parent.getBoundingClientRect().top / span))
      el.style.setProperty('--progress', y.toFixed(4))
    }
    function queue(){ if(!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', queue, {passive: true})
    window.addEventListener('resize', queue)
    motionQuery.addEventListener('change', update)
    return ()=>{
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      motionQuery.removeEventListener('change', update)
      cancelAnimationFrame(frame)
    }
  }, [])

  function move(e){
    if(e.pointerType !== 'mouse') return
    const x = e.clientX / Math.max(1, window.innerWidth)
    const y = e.clientY / Math.max(1, window.innerHeight)
    cover.current.style.setProperty('--drift', ((x - 0.5) * 26).toFixed(1) + 'px')
    cover.current.style.setProperty('--drift-y', ((y - 0.5) * 14).toFixed(1) + 'px')
    cover.current.style.setProperty('--shine', (x * 100).toFixed(1) + '%')
  }

  return <section className="cover" ref={cover} onPointerMove={move}>
    <LiquidShader/>
    <div className="atmosphere"/>
    <header>
      <a className="logo" href="#home" aria-label={name} data-magnetic><Signature/></a>
      <nav>
        <a className="navProject" data-magnetic href="#work">
          <svg className="navSpark" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M7.15 1.1 8 6.05 13.05 6.95 8 7.8 7.15 12.85 6.3 7.8 1.2 6.95 6.3 6.05Z" fill="none" stroke="currentColor" strokeWidth=".8" strokeLinejoin="round"/>
            <circle cx="12.45" cy="2.45" r=".78" fill="currentColor"/>
          </svg>
          <span>Project</span>
        </a>
      </nav>
      <a className="follow" data-magnetic href="/about">About Me　↗</a>
    </header>
    <div className="intro">
      <small className="heroReveal"><i/>AI AGENT BUILDER</small>
      <h1 aria-label={name}>
        <span className="wordLine"><SplitWord text="Tynric" startIndex={0} italicR/></span>
        <span className="wordLine"><SplitWord text="Carter" startIndex={6}/></span>
      </h1>
    </div>
    <div className="art">
      <img src={portrait} alt="Tynric Carter monochrome portrait" fetchPriority="high"/>
      <i className="flash"/><i className="flash pin"/>
    </div>
    <a className="scroll" href="#work" data-magnetic>↓　SCROLL TO EXPLORE</a>
  </section>
}

function Contact(){
  const [copied, setCopied] = useState('')
  const timer = useRef()

  async function copyAddr(label, value){
    clearTimeout(timer.current)
    try{
      await navigator.clipboard.writeText(value)
      setCopied(label)
    }catch{
      setCopied('')
    }
    timer.current = setTimeout(() => setCopied(''), 1600)
  }

  const emails = [
    ['Gmail', contact.email],
    ['QQ', contact.qq],
    ['Outlook', contact.outlook]
  ]

  return <address className="contact">
    {emails.map(([label, addr]) => (
      <div className="contactRow" key={label}>
        <a href={'mailto:' + addr} data-magnetic><span>{label}</span>{addr}</a>
        <button
          type="button"
          className={`copyAddrBtn${copied === label ? ' is-done' : ''}`}
          onClick={() => copyAddr(label, addr)}
          aria-label={`Copy ${label}`}
        >
          {copied === label ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
    ))}
    <div className="contactRow">
      <a href={'https://github.com/' + contact.github} target="_blank" rel="noreferrer" data-magnetic>
        <span>GitHub</span>@{contact.github}
      </a>
    </div>
  </address>
}

const games = [
  ['lol','League of Legends','MOBA','rgba(74, 158, 255, 0.28)'],
  ['lor','Legends of Runeterra','STRATEGY CCG','rgba(162, 118, 255, 0.30)'],
  ['tft','Teamfight Tactics','AUTO BATTLER','rgba(248, 192, 76, 0.28)'],
  ['balatro','Balatro','DECKBUILDER','rgba(255, 86, 118, 0.32)']
]

// 3D Oblique Side-Perspective Card-Cut Depth Slots (cascading diagonally back in real 3D Z-space)
const OBLIQUE_SLOTS = [
  {x: -64, y: 12,  z: 0,    rotateY: -24, rotateX: 5,  rotateZ: 0,   scale: 1.00, opacity: 1.00},
  {x: 18,  y: -2,  z: -110, rotateY: -28, rotateX: 6,  rotateZ: 1.5, scale: 0.94, opacity: 0.88},
  {x: 96,  y: -16, z: -220, rotateY: -31, rotateX: 7,  rotateZ: 3.0, scale: 0.88, opacity: 0.72},
  {x: 170, y: -30, z: -330, rotateY: -34, rotateX: 8,  rotateZ: 4.5, scale: 0.82, opacity: 0.54}
]

const CUT_MS = 380

function ObliqueCutCard({game, depth, total, isCutting, onCut, onSelect, entered, settling}){
  const [id, title, , accent] = game
  const cardRef = useRef(null)
  const press = useRef(null)
  const isFront = depth === 0
  const slot = OBLIQUE_SLOTS[Math.min(depth, OBLIQUE_SLOTS.length - 1)]
  const pose = {
    x: slot.x,
    y: slot.y,
    z: slot.z,
    rotateY: slot.rotateY,
    rotateX: slot.rotateX,
    rotateZ: slot.rotateZ,
    scale: slot.scale,
    opacity: slot.opacity
  }
  const waiting = {
    x: slot.x + 78,
    y: slot.y + 40,
    z: slot.z - 90,
    rotateY: slot.rotateY - 8,
    rotateX: slot.rotateX + 4,
    rotateZ: slot.rotateZ + 3,
    scale: slot.scale * 0.92,
    opacity: 0
  }

  function onMove(e){
    if(!isFront || e.pointerType !== 'mouse') return
    const el = cardRef.current
    if(!el) return
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    el.style.setProperty('--rx', ((0.5 - py) * 14).toFixed(2) + 'deg')
    el.style.setProperty('--ry', ((px - 0.5) * 14).toFixed(2) + 'deg')
    el.style.setProperty('--gx', (px * 100).toFixed(1) + '%')
    el.style.setProperty('--gy', (py * 100).toFixed(1) + '%')
    el.style.setProperty('--holo', '1')
  }

  function onLeave(){
    const el = cardRef.current
    if(!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--holo', '0')
    el.classList.remove('is-pressed')
  }

  function onPress(e){
    const el = cardRef.current
    if(!el) return
    el.classList.add('is-pressed')
    el.classList.remove('is-tapped')
    void el.offsetWidth
    el.classList.add('is-tapped')
    const pointerId = e.nativeEvent?.pointerId ?? e.pointerId
    if(!isFront || pointerId == null || press.current) return
    const startX = e.clientX
    const startY = e.clientY
    const startT = e.timeStamp
    function finish(ev){
      if(ev.pointerId !== pointerId) return
      window.removeEventListener('pointerup', finish)
      el.classList.remove('is-pressed')
      press.current = null
      const dx = ev.clientX - startX
      const dy = ev.clientY - startY
      const speed = Math.abs(dx) / Math.max(16, ev.timeStamp - startT)
      const sideways = Math.abs(dx) > Math.abs(dy) * 1.2
      if(sideways && (Math.abs(dx) > 56 || (Math.abs(dx) > 28 && speed > 0.55))) onCut()
    }
    press.current = pointerId
    window.addEventListener('pointerup', finish)
  }

  function onRelease(){
    cardRef.current?.classList.remove('is-pressed')
  }

  return <motion.div
    ref={cardRef}
    className={`cutCard${isFront ? ' is-front' : ''}`}
    style={{'--accent': accent, zIndex: isCutting ? total + 3 : total - depth}}
    drag={isFront ? 'x' : false}
    dragConstraints={{left: 0, right: 0}}
    dragElastic={0.62}
    onDragStart={() => onSelect('dragStart')}
    onDragEnd={() => onSelect('dragEnd')}
    onClick={() => { if(!isFront) onSelect('bring') }}
    onPointerMove={onMove}
    onPointerLeave={onLeave}
    onPointerDown={onPress}
    onPointerUp={onRelease}
    onPointerCancel={onRelease}
    animate={isCutting ? {
      x: -320,
      y: 8,
      z: 140,
      rotateY: -70,
      rotateX: 18,
      rotateZ: -20,
      scale: 0.86,
      opacity: 0
    } : (entered ? pose : waiting)}
    whileHover={!isCutting && entered ? (isFront
      ? {x: slot.x - 10, rotateY: -15, y: slot.y - 8, scale: 1.03}
      : {y: slot.y - 18, opacity: Math.min(1, slot.opacity + 0.16)}
    ) : undefined}
    whileTap={!isCutting && entered ? {
      scale: (isFront ? 1 : slot.scale) * 0.95,
      rotateZ: isFront ? -6 : slot.rotateZ
    } : undefined}
    whileDrag={{scale: 1.03, rotateY: -12, cursor: 'grabbing'}}
    transition={isCutting
      ? {duration: CUT_MS / 1000, ease: [0.36, 0, 0.2, 1]}
      : {type: 'spring', stiffness: 270, damping: 22, mass: 0.82, delay: entered && !settling ? depth * 0.09 : 0}
    }
    role="button"
    tabIndex={0}
    aria-label={title}
    onKeyDown={e => {
      if(e.key === 'Enter' || e.key === ' '){
        e.preventDefault()
        if(!isFront) onSelect('bring')
      }
    }}
  >
    <div className="holoInner">
      <img draggable="false" src={'/images/games/' + id + (id === 'balatro' ? '.jpg' : '.webp')} alt={title} loading="lazy"/>
      <i className="holoFoil" aria-hidden="true"/>
      <i className="holoGlare" aria-hidden="true"/>
      <i className="holoRim" aria-hidden="true"/>
      <i className="holoAuto" aria-hidden="true"/>
      <i className="holoSweep" aria-hidden="true"/>
      {id !== 'balatro' && <img draggable="false" className="gameMark" src={'/images/games/' + id + '-logo.webp'} alt="" loading="lazy"/>}
    </div>
  </motion.div>
}

function Games(){
  const stageRef = useRef(null)
  const [order, setOrder] = useState([3, 0, 1, 2]) // Balatro in front
  const [cuttingId, setCuttingId] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [entered, setEntered] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [settling, setSettling] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const cutTimer = useRef(null)

  const cutNext = () => {
    if(cutTimer.current) return
    const frontId = games[order[0]][0]
    setCuttingId(frontId)
    cutTimer.current = setTimeout(() => {
      setOrder(prev => [...prev.slice(1), prev[0]])
      setCuttingId(null)
      cutTimer.current = null
    }, CUT_MS)
  }

  useEffect(() => () => clearTimeout(cutTimer.current), [])

  useEffect(() => {
    if(entered) return
    const el = stageRef.current
    if(!el) return
    const io = new IntersectionObserver(([entry]) => {
      if(!entry.isIntersecting) return
      setEntered(true)
      io.disconnect()
    }, {threshold: 0.12})
    io.observe(el)
    return () => io.disconnect()
  }, [entered])

  useEffect(() => {
    if(!entered || settling) return
    const t = setTimeout(() => setSettling(true), 980)
    return () => clearTimeout(t)
  }, [entered, settling])

  const bringToFront = (idx) => {
    clearTimeout(cutTimer.current)
    cutTimer.current = null
    setCuttingId(null)
    setOrder(prev => {
      const pos = prev.indexOf(idx)
      if(pos <= 0) return prev
      return [...prev.slice(pos), ...prev.slice(0, pos)]
    })
  }

  // Snappy continuous automatic card cutting every 1.6s (only pauses while actively dragging)
  useEffect(()=>{
    if(dragging || !entered) return
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => {
      setOrder(prev => {
        const frontId = games[prev[0]][0]
        setCuttingId(frontId)
        clearTimeout(cutTimer.current)
        cutTimer.current = setTimeout(() => {
          setOrder(cur => [...cur.slice(1), cur[0]])
          setCuttingId(null)
          cutTimer.current = null
        }, CUT_MS)
        return prev
      })
    }, 1680)
    return () => clearInterval(id)
  }, [dragging, entered])

  const topIdx = order[0]
  const activeGame = games[topIdx]

  return <section
    id="games"
    ref={stageRef}
    data-fade=""
    className={`gamesStage${cuttingId ? ' is-dealing' : ''}${entered ? ' is-dealt' : ''}`}
    style={{'--games-glow': activeGame[3]}}
  >
    <div className="gamesAura" aria-hidden="true"/>

    <div className="gamesWatermark" aria-hidden="true">
      <AnimatePresence mode="wait">
        <motion.span
          key={activeGame[0]}
          initial={{opacity: 0, y: 24}}
          animate={{opacity: 1, y: 0}}
          exit={{opacity: 0, y: -20}}
          transition={{duration: 0.34, ease: EASE}}
        >
          {activeGame[1]}
        </motion.span>
      </AnimatePresence>
    </div>

    <div className="gamesDeckLayout">
      <div className="gamesInfo">
        <h2>Games</h2>

        <AnimatePresence mode="wait">
          <motion.div
            className="gameMeta"
            key={activeGame[0]}
            initial={{opacity: 0, y: 14}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -10}}
            transition={{duration: 0.26, ease: EASE}}
          >
            <span className="gameGenre">{activeGame[2]}</span>
            <h3>{activeGame[1]}</h3>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="obliqueStage">
        <div className="obliqueDeck">
          {order.map((gameIdx, depth) => (
            <ObliqueCutCard
              key={games[gameIdx][0]}
              game={games[gameIdx]}
              depth={depth}
              total={order.length}
              isCutting={cuttingId === games[gameIdx][0]}
              entered={entered}
              settling={settling}
              onCut={cutNext}
              onSelect={(action) => {
                if(action === 'dragStart') setDragging(true)
                else if(action === 'dragEnd') setDragging(false)
                else bringToFront(gameIdx)
              }}
            />
          ))}
        </div>
      </div>
    </div>
  </section>
}

function About(){
  useEffect(()=>{ document.title = 'About · ' + name }, [])
  useEffect(() => {
    const root = document.querySelector('.aboutPage')
    if(!root) return
    const targets = ['#habits', '#records', '#works', '#games', '#connect', '.endlinks']
      .map(sel => root.querySelector(sel))
      .filter(Boolean)
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      targets.forEach(el => { el.dataset.revealed = '1' })
      return
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if(!entry.isIntersecting) return
        entry.target.dataset.revealed = '1'
        io.unobserve(entry.target)
      })
    }, {threshold: 0.16, rootMargin: '0px 0px -6% 0px'})
    targets.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [])
  return <>
    <SmoothScroll/>
    <MagneticCursor/>
    <main id="top" className="aboutPage">
      <div className="aboutHeroBackdrop" aria-hidden="true"><LiquidShader/></div>
      <div className="aboutNav">
        <a href="/" aria-label="Home" data-magnetic><Signature/></a>
        <a href="/" data-magnetic>Back Home ↗</a>
      </div>
      <div className="spread">
        <motion.figure
          initial={{opacity: 0, scale: 0.96, y: 20}}
          animate={{opacity: 1, scale: 1, y: 0}}
          transition={{duration: 0.85, ease: EASE}}
        >
          <img src={portrait} alt="Tynric Carter"/>
          <figcaption><Signature/></figcaption>
        </motion.figure>
        <motion.section
          initial={{opacity: 0, y: 26}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.8, delay: 0.12, ease: EASE}}
        >
          <small>ABOUT ME</small>
          <h1>Hi, I’m <em>Tynric.</em></h1>
          <Contact/>
        </motion.section>
      </div>
      <Suspense fallback={null}>
        <Habits/>
        <Records/>
        <InkGallery/>
        <Games/>
        <Platforms/>
      </Suspense>
      <div className="endlinks" data-fade="">
        <a href="#top" data-magnetic>Back to top ↑</a>
        <a href="/" data-magnetic>Back Home ↗</a>
      </div>
      {photos.length > 0 && <section className="gallery">{photos.map(photo => <img key={photo.src} {...photo}/>)}</section>}
    </main>
  </>
}

export default function App(){
  useInkTransition()
  useEffect(()=>{
    const id = location.hash.slice(1)
    if(!id) return
    const frame = requestAnimationFrame(() => document.getElementById(id === 'ink' ? 'works' : id)?.scrollIntoView({behavior: 'instant'}))
    return () => cancelAnimationFrame(frame)
  }, [])

  if(location.pathname.replace(/\/$/, '') === '/about') return <About/>

  return <>
    <CurtainPreloader/>
    <SmoothScroll/>
    <MagneticCursor/>
    <div id="home">
      <main>
        <div className="take"><Cover/></div>
        <Work/>
        <a className="afterwork" href="/about">
          <span>Off the <em>clock.</em></span>
          <span data-magnetic>About　↗</span>
        </a>
        {photos.length > 0 && <section className="gallery">{photos.map(photo => <img key={photo.src} {...photo}/>)}</section>}
      </main>
      <footer>
        <a href="/about" data-magnetic>About ↗</a>
        <a href="#home" data-magnetic>{name} ↑</a>
      </footer>
    </div>
  </>
}
