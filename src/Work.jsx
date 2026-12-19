import {useState, useRef, useEffect, useCallback, lazy, Suspense} from 'react'
import {AnimatePresence, motion} from 'framer-motion'
import {projects} from './data'
import {playZoomIn, playZoomOut, playMorph} from './Sound'
import './work.css'

const WorkInkVessel = lazy(() => import('./WorkInkVessel'))

const EASE = [0.22, 1, 0.36, 1]
const EXIT_EASE = [0.4, 0, 0.2, 1]

export default function Work(){
  const sectionRef = useRef(null)
  const labelRefs = useRef([])
  const hoveredLabelRef = useRef(-1)
  const vesselPulseRef = useRef(null)
  const featureTrackRef = useRef(null)
  const openScrollYRef = useRef(0)
  const suppressAutoCloseUntilRef = useRef(0)

  const [focusedIdx, setFocusedIdx] = useState(0)
  const [activeProject, setActiveProject] = useState(null)
  const [switchDir, setSwitchDir] = useState(1)
  const [featureIdx, setFeatureIdx] = useState(0)
  const [soundOn, setSoundOn] = useState(false)

  const visibleProjects = projects
  const safeIdx = Math.min(focusedIdx, Math.max(0, visibleProjects.length - 1))
  const current = visibleProjects[safeIdx] || visibleProjects[0]
  const activeIdx = activeProject ? visibleProjects.findIndex(p => p.name === activeProject.name) : -1
  const drawerSide = activeIdx % 2 === 0 ? 'right' : 'left'

  const scrollToProject = useCallback((index, silent = false) => {
    const sec = sectionRef.current
    if(!sec || visibleProjects.length <= 1) return
    const secTop = sec.getBoundingClientRect().top + window.scrollY
    const scrollable = Math.max(1, sec.offsetHeight - window.innerHeight)
    const ratio = index / (visibleProjects.length - 1)
    const targetY = secTop + scrollable * ratio
    suppressAutoCloseUntilRef.current = performance.now() + 1350
    openScrollYRef.current = targetY
    if(window.__lenis){
      window.__lenis.scrollTo(targetY, {duration: 1.05})
    }else{
      window.scrollTo({top: targetY, behavior: 'smooth'})
    }
    if(!silent && soundOn) playMorph()
  }, [visibleProjects.length, soundOn])

  const openProject = useCallback((item) => {
    const idx = visibleProjects.findIndex(p => p.name === item.name)
    openScrollYRef.current = window.scrollY
    suppressAutoCloseUntilRef.current = performance.now() + 350
    setSwitchDir(1)
    setActiveProject(item)
    vesselPulseRef.current?.(idx, 1.0)
    if(soundOn) playZoomIn()
  }, [soundOn, visibleProjects])

  const closeDrawer = useCallback(() => {
    setActiveProject(prev => {
      if(!prev) return null
      const idx = visibleProjects.findIndex(p => p.name === prev.name)
      vesselPulseRef.current?.(idx, 0.55)
      if(soundOn) playZoomOut()
      return null
    })
  }, [soundOn, visibleProjects])

  const stepDrawer = useCallback((delta) => {
    setSwitchDir(delta >= 0 ? 1 : -1)
    setActiveProject(prev => {
      if(!prev) return prev
      const list = visibleProjects.length > 0 ? visibleProjects : projects
      const idx = list.findIndex(p => p.name === prev.name)
      const nextIdx = ((idx >= 0 ? idx : 0) + delta + list.length) % list.length
      scrollToProject(nextIdx, true)
      vesselPulseRef.current?.(nextIdx, 0.9)
      return list[nextIdx]
    })
    if(soundOn) playMorph()
  }, [soundOn, visibleProjects, scrollToProject])

  function toggleSound(){
    const next = !soundOn
    setSoundOn(next)
    if(next) playMorph()
  }

  // Auto-collapse open project window when user scrolls away naturally
  useEffect(()=>{
    if(!activeProject) return
    function onScroll(){
      if(performance.now() < suppressAutoCloseUntilRef.current) return
      if(Math.abs(window.scrollY - openScrollYRef.current) > 180){
        closeDrawer()
      }
    }
    window.addEventListener('scroll', onScroll, {passive: true})
    return () => window.removeEventListener('scroll', onScroll)
  }, [activeProject, closeDrawer])

  useEffect(()=>{
    setFeatureIdx(0)
    if(featureTrackRef.current){
      featureTrackRef.current.scrollTo({left: 0, behavior: 'auto'})
    }
  }, [activeProject?.name])

  const scrollToFeature = useCallback((idx) => {
    const track = featureTrackRef.current
    const count = activeProject?.features?.length || 0
    if(!track || !count) return
    const clamped = Math.max(0, Math.min(count - 1, idx))
    setFeatureIdx(clamped)
    track.scrollTo({left: clamped * track.clientWidth, behavior: 'smooth'})
  }, [activeProject])

  const handleFeatureScroll = useCallback((e) => {
    const el = e.currentTarget
    if(!el.clientWidth) return
    const idx = Math.round(el.scrollLeft / el.clientWidth)
    setFeatureIdx(idx)
  }, [])

  useEffect(()=>{
    if(!activeProject) return
    function onKey(e){
      if(e.key === 'Escape'){ closeDrawer(); return }
      if(e.key === 'ArrowRight'){ stepDrawer(1); return }
      if(e.key === 'ArrowLeft'){ stepDrawer(-1); return }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeProject, closeDrawer, stepDrawer])

  const runwayHeight = visibleProjects.length <= 1
    ? '100svh'
    : `${100 + (visibleProjects.length - 1) * 76}svh`

  const hasLinks = Boolean(activeProject?.downloadUrl || activeProject?.websiteUrl || activeProject?.github)
  const isLeftDrawer = drawerSide === 'left'

  return <section
    id="work"
    ref={sectionRef}
    className="inkTunnelSection"
    style={{height: runwayHeight}}
  >
    <div className="inkTunnelSticky">
      {/* Unified Three.js Ink Diffusion Vessel + 3D Particle Project Ions */}
      <Suspense fallback={<div className="inkTunnelCanvas" aria-hidden="true"/>}>
        <WorkInkVessel
          projects={visibleProjects}
          sectionRef={sectionRef}
          labelRefs={labelRefs}
          hoveredLabelRef={hoveredLabelRef}
          vesselPulseRef={vesselPulseRef}
          onSelectProject={openProject}
          onActiveChange={setFocusedIdx}
        />
      </Suspense>

      {/* Hover-Only Minimal Floating Labels (Name + Brief Function Only) */}
      <div className="ionLabelsLayer">
        {visibleProjects.map((item, idx) => {
          const isLeft = idx % 2 === 0
          return <div
            key={item.name}
            ref={el => { labelRefs.current[idx] = el }}
            className={`ionLabelAnchor is-${isLeft ? 'left' : 'right'}`}
            onMouseEnter={() => { hoveredLabelRef.current = idx }}
            onMouseLeave={() => { if(hoveredLabelRef.current === idx) hoveredLabelRef.current = -1 }}
          >
            <span className="ionLabelDot" aria-hidden="true"/>
            <span className="ionLabelLine" aria-hidden="true"/>
            <button
              type="button"
              className="ionLabelCard"
              onClick={() => openProject(item)}
              aria-label={`Inspect ${item.name}`}
            >
              <strong className="ionName">{item.name}</strong>
              <span className="ionBrief">{item.brief || item.tag}</span>
            </button>
          </div>
        })}
      </div>

      {/* Minimal Top HUD */}
      <div className="tunnelTopHud">
        <div className="tunnelBrand">
          <small className="fluidEyebrow"><i/>SELECTED WORK</small>
        </div>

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

      {/* Minimal Bottom HUD */}
      {current && (
        <div className="tunnelBottomHud">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.name}
              className="tunnelFocalInfo"
              initial={{opacity: 0, y: 12, filter: 'blur(6px)'}}
              animate={{opacity: 1, y: 0, filter: 'blur(0px)'}}
              exit={{opacity: 0, y: -10, filter: 'blur(6px)'}}
              transition={{duration: 0.3, ease: EASE}}
            >
              <span className="tunnelCounter">
                {String(safeIdx + 1).padStart(2, '0')} / {String(visibleProjects.length).padStart(2, '0')}
              </span>
              <h2 className="tunnelFocalTitle">{current.name}</h2>
              <span className="tunnelFocalTag">{current.brief || current.tag}</span>
            </motion.div>
          </AnimatePresence>

          <div className="tunnelBottomRight">
            <div className="tunnelDots" role="tablist" aria-label="Jump to project ion">
              {visibleProjects.map((item, idx) => (
                <button
                  key={item.name}
                  type="button"
                  className={`tunnelDot${idx === safeIdx ? ' is-active' : ''}`}
                  onClick={() => scrollToProject(idx)}
                  aria-label={`Jump to ${item.name}`}
                  title={item.name}
                />
              ))}
            </div>

            <button
              type="button"
              className="tunnelOpenBtn"
              onClick={() => openProject(current)}
            >
              Details ↗
            </button>
          </div>
        </div>
      )}
    </div>

    {/* Ink-Unmask & 3D Glass-Refraction Detail Window (Opposite Side of the Clicked Ion) */}
    <AnimatePresence>
      {activeProject && <>
        <motion.div
          className="drawerBackdrop"
          initial={{opacity: 0, backdropFilter: 'blur(0px)'}}
          animate={{opacity: 1, backdropFilter: 'blur(7px)'}}
          exit={{opacity: 0, backdropFilter: 'blur(0px)'}}
          transition={{duration: 0.34, ease: EASE}}
          onClick={closeDrawer}
        />
        <div className={`drawerPerspectiveShell is-${drawerSide}`}>
          <motion.aside
            key="lab-drawer-window"
            layout="position"
            className={`labDrawer is-${drawerSide}`}
            role="dialog"
            aria-modal="true"
            aria-label={activeProject.name}
            initial={{
              opacity: 0,
              x: isLeftDrawer ? -44 : 44,
              y: 12,
              scale: 0.94,
              rotateY: isLeftDrawer ? 12 : -12,
              filter: 'blur(12px)',
              clipPath: isLeftDrawer
                ? 'inset(0% 100% 0% 0% round 22px)'
                : 'inset(0% 0% 0% 100% round 22px)'
            }}
            animate={{
              opacity: 1,
              x: 0,
              y: 0,
              scale: 1,
              rotateY: 0,
              filter: 'blur(0px)',
              clipPath: 'inset(0% 0% 0% 0% round 20px)'
            }}
            exit={{
              opacity: 0,
              x: isLeftDrawer ? -28 : 28,
              y: -14,
              scale: 0.93,
              rotateY: isLeftDrawer ? 9 : -9,
              filter: 'blur(10px)',
              clipPath: isLeftDrawer
                ? 'inset(8% 92% 8% 0% round 24px)'
                : 'inset(8% 0% 8% 92% round 24px)',
              transition: {duration: 0.32, ease: EXIT_EASE}
            }}
            transition={{duration: 0.52, ease: EASE}}
          >
            <i className="drawerSheen" aria-hidden="true"/>

            {/* 1. Header: Logo + Name */}
            <div className="drawerHead">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`head-${activeProject.name}`}
                  className="drawerIdentity"
                  initial={{opacity: 0, x: switchDir * 16, filter: 'blur(5px)'}}
                  animate={{opacity: 1, x: 0, filter: 'blur(0px)'}}
                  exit={{opacity: 0, x: switchDir * -14, filter: 'blur(5px)'}}
                  transition={{duration: 0.28, ease: EASE}}
                >
                  <img className="drawerIcon" src={activeProject.icon} alt=""/>
                  <h3>{activeProject.name}</h3>
                </motion.div>
              </AnimatePresence>
              <div className="drawerHeadBtns">
                <button type="button" className="drawerNavBtn" onClick={() => stepDrawer(-1)} aria-label="Previous project">←</button>
                <button type="button" className="drawerNavBtn" onClick={() => stepDrawer(1)} aria-label="Next project">→</button>
                <button type="button" className="drawerClose" onClick={closeDrawer} aria-label="Close">×</button>
              </div>
            </div>

            <div className="drawerBody">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`body-${activeProject.name}`}
                  className="drawerBodyInner"
                  initial={{opacity: 0, y: 14, x: switchDir * 14, filter: 'blur(6px)'}}
                  animate={{opacity: 1, y: 0, x: 0, filter: 'blur(0px)'}}
                  exit={{opacity: 0, y: -10, x: switchDir * -14, filter: 'blur(6px)'}}
                  transition={{duration: 0.32, ease: EASE}}
                >
                  {/* 2. Overview */}
                  <p className="drawerOverview">{activeProject.desc}</p>

                  {/* 3. Horizontal Swipeable Features & Screenshots */}
                  {activeProject.features?.length > 0 && (
                    <div className="featureCarousel">
                      <div className="featureCarouselBar">
                        <span className="featureCarouselCount">
                          {String(featureIdx + 1).padStart(2, '0')} / {String(activeProject.features.length).padStart(2, '0')}
                        </span>
                        {activeProject.features.length > 1 && (
                          <div className="featureCarouselBtns">
                            <button
                              type="button"
                              className="featureStepBtn"
                              disabled={featureIdx <= 0}
                              onClick={() => scrollToFeature(featureIdx - 1)}
                              aria-label="Previous feature"
                            >←</button>
                            <button
                              type="button"
                              className="featureStepBtn"
                              disabled={featureIdx >= activeProject.features.length - 1}
                              onClick={() => scrollToFeature(featureIdx + 1)}
                              aria-label="Next feature"
                            >→</button>
                          </div>
                        )}
                      </div>

                      <div
                        ref={featureTrackRef}
                        className="featureTrack"
                        onScroll={handleFeatureScroll}
                      >
                        {activeProject.features.map((feat, idx) => (
                          <div className="featureSlide" key={feat.title}>
                            <div className="featureText">
                              <h4>{feat.title}</h4>
                              <p>{feat.desc}</p>
                            </div>
                            {feat.image ? (
                              <a className="featureShotLink" href={feat.image} target="_blank" rel="noreferrer">
                                <img className="featureShot" src={feat.image} alt={feat.title}/>
                              </a>
                            ) : (
                              <div className="featurePlaceholder">
                                <img className="featurePlaceholderIcon" src={activeProject.icon} alt=""/>
                                <span>{String(idx + 1).padStart(2, '0')} · Visual preview coming soon</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {activeProject.features.length > 1 && (
                        <div className="featureDots" role="tablist" aria-label="Feature slides">
                          {activeProject.features.map((feat, idx) => (
                            <button
                              key={feat.title}
                              type="button"
                              className={`featureDot${idx === featureIdx ? ' is-active' : ''}`}
                              onClick={() => scrollToFeature(idx)}
                              aria-label={feat.title}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* 4. Bottom Download & Website Links */}
            <motion.div
              key={`foot-${activeProject.name}`}
              className="drawerFooter"
              initial={{opacity: 0, y: 10}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.34, delay: 0.08, ease: EASE}}
            >
              {activeProject.downloadUrl && (
                <a className="drawerPrimaryBtn" href={activeProject.downloadUrl} target="_blank" rel="noreferrer">
                  {activeProject.downloadLabel || 'Download'} ↗
                </a>
              )}
              {activeProject.websiteUrl && (
                <a
                  className={activeProject.downloadUrl ? 'drawerSecondaryBtn' : 'drawerPrimaryBtn'}
                  href={activeProject.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {activeProject.websiteLabel || 'Website'} ↗
                </a>
              )}
              {activeProject.github && (
                <a className="drawerTextLink" href={activeProject.github} target="_blank" rel="noreferrer">
                  GitHub ↗
                </a>
              )}
              {!hasLinks && (
                <span className="drawerStatusNote">In development · Download link coming soon</span>
              )}
            </motion.div>
          </motion.aside>
        </div>
      </>}
    </AnimatePresence>
  </section>
}
