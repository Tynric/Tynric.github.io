import {useState, useRef, useEffect, useCallback} from 'react'
import {AnimatePresence, motion} from 'framer-motion'
import {projects} from './data'
import ParticleStage from './ParticleStage'
import {playZoomIn, playZoomOut, playMorph} from './Sound'
import './work.css'

const scenes = [
  [
    'Launch Check',
    'Are we safe to ship tonight? Any hidden risks?',
    'Mobile auth is patched and green across both platforms.',
    'Login and checkout verified — still need a confirmed rollback switch.',
    'Rollback is armed. Let’s roll out to 10% traffic first, then scale to 100%.'
  ],
  [
    'Plugin Eval',
    'How should we benchmark a bilingual X plugin?',
    'Build three sample buckets: heavy slang, mixed-language posts, and long threads.',
    'Add dry sarcasm cases so we catch literal translations flipping the tone.',
    'Run blind side-by-side scoring on meaning, voice, and latency.'
  ],
  [
    'Film Brief',
    'Pitch a 15-second monochrome fashion teaser.',
    'Open with 3s on sunglass flare, then 8s tracking the turn.',
    'Keep key-light direction locked across cuts so shadows never jump.',
    'Freeze the final 4s on profile while the silver signature glides across the frame.'
  ]
]
const roles = ['Planner', 'Reviewer', 'Lead']

const posts = [
  ['Ngl, this workflow is a game changer.', 'Honestly, this setup completely transformed how I ship.', '“Ngl” = “not gonna lie”, used to introduce a candid take.'],
  ['I shipped it in one night. No cap.', 'Built and launched it in a single night — seriously.', '“No cap” means no exaggeration, 100% for real.'],
  ['Lowkey obsessed with this new feature.', 'Quietly hooked on this new feature.', '“Lowkey” softens the enthusiasm into an understated tone.']
]

const EASE = [0.22, 1, 0.36, 1]

function StreamText({text, active}){
  const [shown, setShown] = useState(active ? 0 : text.length)
  useEffect(()=>{
    if(!active || matchMedia('(prefers-reduced-motion: reduce)').matches){
      setShown(text.length)
      return
    }
    setShown(0)
    let i = 0
    const id = setInterval(()=>{
      i += 1
      setShown(i)
      if(i >= text.length) clearInterval(id)
    }, 18)
    return () => clearInterval(id)
  }, [text, active])
  const streaming = active && shown < text.length
  return <>{text.slice(0, shown)}{streaming && <i className="streamCaret" aria-hidden="true"/>}</>
}

function TynkDemo({item}){
  const [mode, setMode] = useState(0)
  const [step, setStep] = useState(1)
  const scene = scenes[mode]

  return <div className="drawerDemo">
    <div className="drawerIntro">
      <img className="drawerIcon" src={item.icon} alt=""/>
      <div>
        <small>{item.tag}</small>
        <h3>{item.name}</h3>
      </div>
    </div>
    <p>{item.desc}</p>
    <div className="choices">
      {scenes.map(([label], i) => (
        <button key={label} aria-pressed={mode === i} onClick={() => {setMode(i); setStep(1)}}>{label}</button>
      ))}
    </div>
    <div className="window">
      <div className="bar"><i/>Tynk　/　Roundtable <span>Interactive Demo</span></div>
      <div className="conversation" key={mode} aria-live="polite">
        <div className="question">{scene[1]}</div>
        {roles.slice(0, step).map((role, i) => {
          const isLatest = i === step - 1
          return <div className={`reply${isLatest ? ' is-latest' : ''}`} key={role}>
            <b>{['✳','◈','✦'][i]}</b>
            <div>
              <strong>{role}{isLatest && <em className="agentLive"> · LIVE</em>}</strong>
              <StreamText text={scene[i + 2]} active={isLatest}/>
            </div>
          </div>
        })}
      </div>
      <div className="next">
        <span>{step} / 3</span>
        <button onClick={() => setStep(step === 3 ? 1 : step + 1)}>
          {['','Ask Reviewer →','Synthesize →','Replay ↻'][step]}
        </button>
      </div>
    </div>
    <a className="drawerLink" href={item.image} target="_blank" rel="noreferrer">View original interface ↗</a>
  </div>
}

function CopilotDemo({item}){
  const [i, set] = useState(0)
  const [show, toggle] = useState(true)

  return <div className="drawerDemo">
    <div className="drawerIntro">
      <img className="drawerIcon" src={item.icon} alt=""/>
      <div>
        <small>{item.tag}</small>
        <h3>{item.name}</h3>
      </div>
    </div>
    <p>{item.desc}</p>
    <div className="window">
      <div className="bar"><i/>X-Copilot　/　Slang Decoder <span>0{i + 1} / 03</span></div>
      <div className="copilotBody">
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={{opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -8}}
            transition={{duration: 0.25, ease: EASE}}
          >
            <blockquote>{posts[i][0]}</blockquote>
            {show && <div className="translation">
              <div className="transMain">{posts[i][1]}</div>
              <p>{posts[i][2]}</p>
            </div>}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="next">
        <button onClick={() => toggle(!show)}>{show ? 'Hide Breakdown' : 'Decode Slang'}</button>
        <button className="ghostBtn" onClick={() => {set((i + 1) % posts.length); toggle(true)}}>Next Sample ↻</button>
      </div>
    </div>
  </div>
}

function ReelDemo({item}){
  const [lens, select] = useState(0)
  const [status, setStatus] = useState('Copy Prompt')
  const timer = useRef()

  async function copy(){
    clearTimeout(timer.current)
    try{
      await navigator.clipboard.writeText(item.prompts[lens][1])
      setStatus('Copied ✓')
    }catch{
      setStatus('Copy manually')
    }
    timer.current = setTimeout(() => setStatus('Copy Prompt'), 1800)
  }

  return <div className="drawerDemo">
    <div className="drawerIntro">
      <img className="drawerIcon" src={item.icon} alt=""/>
      <div>
        <small>{item.tag}</small>
        <h3>{item.name}</h3>
      </div>
    </div>
    <p>{item.desc}</p>
    <div className="choices">
      {item.prompts.map(([label], i) => (
        <button aria-pressed={lens === i} key={label} onClick={() => {select(i); setStatus('Copy Prompt')}}>{label}</button>
      ))}
    </div>
    <div className="window">
      <div className="bar"><i/>ReelCraft　/　Camera Preset <span>{item.prompts[lens][0]}</span></div>
      <div className="reelBody">
        <AnimatePresence mode="wait">
          <motion.p
            key={lens}
            initial={{opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -8}}
            transition={{duration: 0.25, ease: EASE}}
          >
            {item.prompts[lens][1]}
          </motion.p>
        </AnimatePresence>
      </div>
      <div className="next">
        <span>Preset {lens + 1} / {item.prompts.length}</span>
        <button onClick={copy}>{status}</button>
      </div>
    </div>
  </div>
}

function ProjectOverviewDrawer({item}){
  return <div className="drawerDemo">
    <div className="drawerIntro">
      <img className="drawerIcon" src={item.icon} alt=""/>
      <div>
        <small>{item.group}　·　{item.tag}</small>
        <h3>{item.name}</h3>
      </div>
    </div>
    <p>{item.desc}</p>
    {item.image && <img className="drawerShot" src={item.image} alt={item.name}/>}
    {item.url && <a className="moreBtn" href={item.url} target="_blank" rel="noreferrer">Open Project ↗</a>}
  </div>
}

export default function Work(){
  const [mode, setMode] = useState('galaxy')
  const [active, setActive] = useState(0)
  const [hovered, setHovered] = useState(-1)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  const sectionRef = useRef(null)

  const total = projects.length
  const current = projects[active] || projects[0]

  const stepNext = useCallback((delta = 1) => {
    setActive(prev => (prev + delta + total) % total)
    if(soundOn) playMorph()
  }, [total, soundOn])

  function zoomIntoPlanet(idx){
    setActive(idx)
    setHovered(-1)
    setMode('focus')
    if(soundOn) playZoomIn()
  }

  function backToGalaxy(){
    setDrawerOpen(false)
    setMode('galaxy')
    if(soundOn) playZoomOut()
  }

  function toggleSound(){
    const next = !soundOn
    setSoundOn(next)
    if(next) playMorph()
  }

  useEffect(()=>{
    function onKey(e){
      if(e.key === 'Escape'){
        if(drawerOpen){ setDrawerOpen(false); return }
        if(mode === 'focus'){ setMode('galaxy'); return }
      }
      if(drawerOpen || mode !== 'focus') return
      if(e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      const el = sectionRef.current
      if(!el) return
      const r = el.getBoundingClientRect()
      if(r.bottom < 80 || r.top > window.innerHeight - 80) return
      stepNext(e.key === 'ArrowRight' ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stepNext, drawerOpen, mode])

  return <section id="work" ref={sectionRef} className={`voidShowcase is-${mode}`}>
    <ParticleStage
      projects={projects}
      activeIndex={active}
      mode={mode}
      hoveredIndex={hovered}
      onSelectPlanet={zoomIntoPlanet}
      onHoverPlanet={setHovered}
      onSwipe={stepNext}
    />

    <div className="voidAura" aria-hidden="true"/>
    <div className="voidVignette" aria-hidden="true"/>

    {/* Ultra-Minimal Top Bar */}
    <div className="voidTop">
      {mode === 'galaxy' ? (
        <div className="galaxyTitle">
          <small>WORK</small>
        </div>
      ) : (
        <div className="focusTopLeft">
          <button type="button" className="overviewBtn" data-magnetic onClick={backToGalaxy}>
            ◎　Overview
          </button>
          <span className="focusCount">{String(active + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
        </div>
      )}
      <button
        type="button"
        className={`soundBtn${soundOn ? ' is-on' : ''}`}
        aria-pressed={soundOn}
        onClick={toggleSound}
        aria-label={soundOn ? 'Mute UI sound' : 'Enable UI sound'}
      >
        <i/>{soundOn ? 'SOUND ON' : 'SOUND OFF'}
      </button>
    </div>

    {/* Focus Mode: Single Clean Right Arrow */}
    <AnimatePresence>
      {mode === 'focus' && (
        <motion.button
          type="button"
          className="nextArrowBtn"
          data-magnetic
          aria-label="Next project"
          onClick={() => stepNext(1)}
          initial={{opacity: 0, x: 18}}
          animate={{opacity: 1, x: 0}}
          exit={{opacity: 0, x: 18}}
          transition={{duration: 0.35, ease: EASE}}
        >
          →
        </motion.button>
      )}
    </AnimatePresence>

    {/* Focus Mode: Ultra-Clean Bottom-Left Info */}
    <div className="voidBottom">
      <AnimatePresence mode="wait">
        {mode === 'focus' && (
          <motion.div
            className="voidInfo"
            key={current.name}
            initial={{opacity: 0, y: 20}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -14}}
            transition={{duration: 0.42, ease: EASE}}
          >
            <h2 className="voidTitle">{current.name}</h2>
            <p className="voidDesc">{current.desc}</p>
            <button type="button" className="moreBtn" data-magnetic onClick={() => setDrawerOpen(true)}>
              More　↗
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>

    {/* Frosted-Glass Detail & Interactive Demo Drawer */}
    <AnimatePresence>
      {drawerOpen && <>
        <motion.div
          className="drawerBackdrop"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.25}}
          onClick={() => setDrawerOpen(false)}
        />
        <motion.aside
          className="labDrawer"
          role="dialog"
          aria-label={current.name}
          initial={{x: '104%', opacity: 0.6}}
          animate={{x: 0, opacity: 1}}
          exit={{x: '104%', opacity: 0.4}}
          transition={{duration: 0.45, ease: EASE}}
        >
          <div className="drawerHead">
            <small>{current.name}</small>
            <button type="button" className="drawerClose" onClick={() => setDrawerOpen(false)} aria-label="Close">×</button>
          </div>
          {current.name === 'Tynk' ? <TynkDemo item={current}/>
            : current.name === 'X-Copilot' ? <CopilotDemo item={current}/>
              : current.name === 'ReelCraft Studio' ? <ReelDemo item={current}/>
                : <ProjectOverviewDrawer item={current}/>}
        </motion.aside>
      </>}
    </AnimatePresence>
  </section>
}
