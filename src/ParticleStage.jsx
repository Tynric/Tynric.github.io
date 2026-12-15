import {useEffect, useRef} from 'react'

// Monochrome Silver-White 3D Planetary & Icon Morphing GPU Engine (16,000 particles)
// - Samples ONLY the core emblem glyph of each project icon (zero colorful background slab!)
// - Sorts particles by polar angle so morphing between icons flows like liquid stardust
// - Supports two seamless continuous modes:
//   1. 'galaxy': all 8 project icons orbit simultaneously as glowing 3D planets in space
//   2. 'focus': all 16,000 particles coalesce smoothly into the giant 3D glyph of the selected project

const COUNT = 16000
const SAMPLE_SIZE = 180
const PLANET_COUNT = 8
const PER_PLANET = 1750 // 8 * 1750 = 14,000 planet particles; remaining 2,000 = orbital rings & stardust

// 8 well-separated 3D constellation orbits with synchronized angular velocity
// so planets never catch up to or pile on top of each other.
export const ORBITS = [
  {radius: 2.35, speed: 0.16, phase: 0.00, yBase:  0.62, yAmp: 0.10, tiltX: 0.24, tiltZ: 0.05},
  {radius: 2.35, speed: 0.16, phase: 0.785, yBase: -0.58, yAmp: 0.10, tiltX: 0.24, tiltZ: 0.05},
  {radius: 2.35, speed: 0.16, phase: 1.571, yBase:  0.54, yAmp: 0.10, tiltX: 0.24, tiltZ: 0.05},
  {radius: 2.35, speed: 0.16, phase: 2.356, yBase: -0.52, yAmp: 0.10, tiltX: 0.24, tiltZ: 0.05},
  {radius: 2.35, speed: 0.16, phase: 3.142, yBase:  0.60, yAmp: 0.10, tiltX: 0.24, tiltZ: 0.05},
  {radius: 2.35, speed: 0.16, phase: 3.927, yBase: -0.56, yAmp: 0.10, tiltX: 0.24, tiltZ: 0.05},
  {radius: 2.35, speed: 0.16, phase: 4.712, yBase:  0.52, yAmp: 0.10, tiltX: 0.24, tiltZ: 0.05},
  {radius: 2.35, speed: 0.16, phase: 5.498, yBase: -0.60, yAmp: 0.10, tiltX: 0.24, tiltZ: 0.05}
]

function getOrbitCenter(index, t){
  const o = ORBITS[index % ORBITS.length]
  const a = o.phase + t * o.speed
  let x = Math.cos(a) * o.radius
  let z = Math.sin(a) * o.radius
  let y = o.yBase + Math.sin(t * 0.9 + index * 1.3) * o.yAmp

  const cx = Math.cos(o.tiltX), sx = Math.sin(o.tiltX)
  const y1 = y * cx - z * sx
  const z1 = y * sx + z * cx
  const cz = Math.cos(o.tiltZ), sz = Math.sin(o.tiltZ)
  const x2 = x * cz - y1 * sz
  const y2 = x * sz + y1 * cz
  return [x2, y2, z1]
}

const VERT = `
precision highp float;
attribute vec3 a_from;
attribute vec3 a_to;
attribute vec3 a_local;    // local glyph offset inside each mini planet (for galaxy mode)
attribute float a_planet;  // 0..7 for planet particles, -1.0 for orbital dust
attribute vec3 a_seed;     // x: stagger [0..1], y: phase, z: size/halo weight

uniform float u_time;
uniform float u_morph;     // 0..1 smooth liquid transition between focus targets
uniform float u_galaxy;    // 0 = focus giant icon, 1 = 8-planet galaxy overview
uniform vec3 u_centers[8]; // live 3D centers of the 8 orbiting planets
uniform float u_hoverIdx;  // -1 or 0..7 hovered planet in galaxy mode
uniform vec2 u_rot;        // smooth camera orbit offset from cursor
uniform vec2 u_drag;       // 360° free drag-to-orbit offset (galaxy mode only)
uniform vec2 u_mouse;      // cursor in NDC
uniform float u_mouseActive;
uniform float u_aspect;
uniform float u_dpr;

varying float v_depth;
varying float v_energy;
varying float v_seed;
varying float v_dim;

float easeInOutQuint(float t) {
  return t < 0.5 ? 16.0 * t * t * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 5.0) / 2.0;
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  // === 1. Focus Mode Position (Silky Polar-Sorted Liquid Morph) ===
  float delay = a_seed.x * 0.22;
  float localT = clamp((u_morph - delay) / (1.0 - 0.22), 0.0, 1.0);
  float eased = easeInOutQuint(localT);

  vec3 focusPos = mix(a_from, a_to, eased);

  // Soft fluid ribbon swirl during transition (smooth & organic, never jerky)
  float flow = sin(localT * 3.14159265);
  float arcAngle = flow * (0.85 + a_seed.y * 0.95);
  focusPos.xz = rot2(arcAngle) * focusPos.xz;
  focusPos.y += sin(a_seed.y * 6.2831 + localT * 3.14159) * flow * 0.22;
  focusPos += normalize(focusPos + vec3(0.0001, 0.0002, 0.0003)) * flow * (0.24 + a_seed.z * 0.34);

  // Gentle face-forward floating sway in Focus mode
  float focusYaw = sin(u_time * 0.68) * 0.24 + u_rot.x * 0.65;
  float focusPitch = cos(u_time * 0.52) * 0.11 + u_rot.y * 0.45;
  focusPos.xz = rot2(focusYaw) * focusPos.xz;
  focusPos.yz = rot2(focusPitch) * focusPos.yz;

  // === 2. Galaxy Mode Position (8 Orbiting Silver-White Icon Planets) ===
  vec3 galPos;
  float hovered = 0.0;
  if (a_planet >= -0.5) {
    int pIdx = int(a_planet + 0.5);
    vec3 center = vec3(0.0);
    if (pIdx == 0) center = u_centers[0];
    else if (pIdx == 1) center = u_centers[1];
    else if (pIdx == 2) center = u_centers[2];
    else if (pIdx == 3) center = u_centers[3];
    else if (pIdx == 4) center = u_centers[4];
    else if (pIdx == 5) center = u_centers[5];
    else if (pIdx == 6) center = u_centers[6];
    else center = u_centers[7];

    hovered = 1.0 - step(0.4, abs(a_planet - u_hoverIdx));
    vec3 lp = a_local * (1.0 + hovered * 0.22);
    // Subtle self-rotation per planet
    lp.xz = rot2(sin(u_time * 0.5 + a_planet * 1.1) * 0.35) * lp.xz;
    galPos = center + lp;
  } else {
    // Faint cosmic orbital rings & deep-space stardust
    galPos = a_local;
    galPos.xz = rot2(u_time * 0.045) * galPos.xz;
  }

  // Global galaxy camera micro-parallax + 360° free drag-to-orbit
  galPos.xz = rot2(u_rot.x * 0.28 + u_drag.x) * galPos.xz;
  galPos.yz = rot2(u_rot.y * 0.20 + u_drag.y) * galPos.yz;

  // === 3. Seamless Continuous Blend between Focus <-> Galaxy ===
  float gEase = easeInOutQuint(clamp(u_galaxy, 0.0, 1.0));
  vec3 pos = mix(focusPos, galPos, gEase);

  // Subtle living breath
  float ph = a_seed.x * 6.2831 + a_seed.y * 4.5;
  pos += vec3(sin(u_time * 0.9 + ph), cos(u_time * 0.8 + ph), sin(u_time * 0.7 - ph)) * 0.007;

  // Perspective camera smoothly pulls back in Galaxy mode (camZ: 4.05 -> 6.15)
  float camZ = mix(4.05, 6.15, gEase);
  float z = pos.z + camZ;
  float fov = 1.78;
  vec2 ndc = vec2((pos.x * fov) / (z * u_aspect), (pos.y * fov) / z);

  // Gentle cursor magnetic ripple in Focus mode
  vec2 toMouse = ndc - u_mouse;
  vec2 toMouseAspect = vec2(toMouse.x * u_aspect, toMouse.y);
  float md = length(toMouseAspect);
  float field = exp(-md * md * 10.5) * u_mouseActive * (1.0 - gEase * 0.75);
  vec2 pushDir = toMouse / max(length(toMouse), 0.001);
  vec2 tangent = vec2(-pushDir.y, pushDir.x);
  ndc += (pushDir * 0.085 + tangent * 0.05) * field * (0.5 + a_seed.z * 0.6);

  gl_Position = vec4(ndc, clamp((pos.z + 3.5) / 7.0, -1.0, 1.0), 1.0);

  float depthFactor = clamp(1.44 - (z - 2.6) * 0.13, 0.72, 1.52);
  float isDust = step(a_planet, -0.5) * gEase;
  float baseSize = mix(2.15 + a_seed.z * 2.25, 1.95 + a_seed.z * 1.95, gEase);
  float size = baseSize * depthFactor * u_dpr * (1.0 - isDust * 0.45 + flow * 0.35 + field * 0.85 + hovered * 0.35);
  gl_PointSize = clamp(size, 1.6, 14.5);

  v_depth = depthFactor;
  v_energy = clamp(flow * 0.65 + field * 1.1 + hovered * 0.75, 0.0, 1.4);
  v_seed = a_seed.y;
  v_dim = mix(1.0, isDust > 0.5 ? 0.34 : (u_hoverIdx >= -0.5 ? mix(0.45, 1.28, hovered) : 1.0), gEase);
}
`

const FRAG = `
precision highp float;
uniform float u_time;

varying float v_depth;
varying float v_energy;
varying float v_seed;
varying float v_dim;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  // Pure monochrome luxury silver-white stardust glow
  float core = exp(-d * d * 24.0);
  float halo = exp(-d * d * 6.2) * 0.48;
  float alpha = (core + halo) * clamp(v_depth * 0.84 + v_energy * 0.25, 0.24, 1.0) * v_dim;

  float twinkle = 0.88 + 0.12 * sin(u_time * 2.8 + v_seed * 22.0);
  vec3 silver = vec3(0.76, 0.83, 0.93);
  vec3 pureWhite = vec3(0.98, 0.99, 1.0);
  vec3 col = mix(silver, pureWhite, clamp(core * 0.68 + v_energy * 0.45, 0.0, 1.0)) * twinkle;

  gl_FragColor = vec4(col, alpha * 0.88);
}
`

function mulberry32(seed){
  let a = seed >>> 0
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeSphereFallback(){
  const pos = new Float32Array(COUNT * 3)
  const rand = mulberry32(42)
  for(let i = 0; i < COUNT; i++){
    const a = rand() * Math.PI * 2
    const b = Math.acos(2 * rand() - 1)
    const r = 1.05 * Math.cbrt(rand())
    pos[i * 3] = r * Math.sin(b) * Math.cos(a)
    pos[i * 3 + 1] = r * Math.cos(b)
    pos[i * 3 + 2] = r * Math.sin(b) * Math.sin(a)
  }
  return pos
}

// Extract ONLY the pure white main emblem glyph (no colorful background slab!)
// and sort points by polar angle so transitions glide like liquid streams.
const GLYPH_CACHE = new Map()
const GLYPH_LOADING = new Map()

function loadEmblemGlyph(src){
  if(GLYPH_CACHE.has(src)) return Promise.resolve(GLYPH_CACHE.get(src))
  if(GLYPH_LOADING.has(src)) return GLYPH_LOADING.get(src)

  const promise = new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = SAMPLE_SIZE
      c.height = SAMPLE_SIZE
      const ctx = c.getContext('2d', {willReadFrequently: true})
      ctx.clearRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE)
      ctx.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)

      const data = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data
      const pts = []
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9

      for(let py = 0; py < SAMPLE_SIZE; py++){
        for(let px = 0; px < SAMPLE_SIZE; px++){
          const k = (py * SAMPLE_SIZE + px) * 4
          if(data[k + 3] < 60) continue
          const r = data[k] / 255
          const g = data[k + 1] / 255
          const b = data[k + 2] / 255
          const maxC = Math.max(r, g, b)
          const minC = Math.min(r, g, b)
          const lum = 0.299 * r + 0.587 * g + 0.114 * b
          const sat = maxC > 0.001 ? (maxC - minC) / maxC : 0

          // Keep ONLY the pure white/silver main logo strokes (strip the colored background!)
          if(lum > 0.74 && sat < 0.30){
            pts.push([px, py, lum])
            if(px < minX) minX = px
            if(px > maxX) maxX = px
            if(py < minY) minY = py
            if(py > maxY) maxY = py
          }
        }
      }

      if(pts.length < 30){
        const fb = makeSphereFallback()
        GLYPH_CACHE.set(src, {full: fb, mini: fb.slice(0, PER_PLANET * 3)})
        resolve(GLYPH_CACHE.get(src))
        return
      }

      // Normalize emblem to fill a clean sculptural bounding box centered at (0, 0)
      const cx = (minX + maxX) * 0.5
      const cy = (minY + maxY) * 0.5
      const span = Math.max(1, Math.max(maxX - minX, maxY - minY))
      const scale = 2.38 / span

      const rand = mulberry32(src.split('').reduce((s, ch) => s * 31 + ch.charCodeAt(0), 11))

      // Build 16,000-point pure Focus Sculpture (100% crisp 3D glyph — zero outer ring!)
      const coreSamples = new Array(COUNT)
      for(let i = 0; i < COUNT; i++){
        const p = pts[Math.floor(rand() * pts.length)]
        const nx = (p[0] - cx) * scale + (rand() - 0.5) * 0.014
        const ny = -(p[1] - cy) * scale + (rand() - 0.5) * 0.014
        // Sculptural 3D pillow thickness for the logo strokes
        const nz = (rand() - 0.5) * 0.26 + (p[2] - 0.78) * 0.18
        const angle = Math.atan2(ny, nx)
        coreSamples[i] = [nx, ny, nz, angle]
      }
      // Polar-angle sort for liquid-smooth, tangle-free morphing between any two logos!
      coreSamples.sort((a, b) => a[3] - b[3])

      const full = new Float32Array(COUNT * 3)
      for(let i = 0; i < COUNT; i++){
        full[i * 3] = coreSamples[i][0]
        full[i * 3 + 1] = coreSamples[i][1]
        full[i * 3 + 2] = coreSamples[i][2]
      }

      // Build compact miniature 3D planet glyph (100% pure emblem — zero ring, well-proportioned to prevent crowding!)
      const mini = new Float32Array(PER_PLANET * 3)
      const miniScale = 0.215
      for(let i = 0; i < PER_PLANET; i++){
        const srcIdx = Math.floor((i / PER_PLANET) * COUNT)
        mini[i * 3] = full[srcIdx * 3] * miniScale
        mini[i * 3 + 1] = full[srcIdx * 3 + 1] * miniScale
        mini[i * 3 + 2] = full[srcIdx * 3 + 2] * miniScale
      }

      const result = {full, mini}
      GLYPH_CACHE.set(src, result)
      resolve(result)
    }
    img.onerror = () => {
      const fb = makeSphereFallback()
      resolve({full: fb, mini: fb.slice(0, PER_PLANET * 3)})
    }
    img.src = src
  })

  GLYPH_LOADING.set(src, promise)
  return promise
}

export default function ParticleStage({
  projects,
  activeIndex,
  mode,
  hoveredIndex,
  onSelectPlanet,
  onHoverPlanet,
  onSwipe
}){
  const canvasRef = useRef(null)
  const labelRefs = useRef([])

  const propsRef = useRef({activeIndex, mode, hoveredIndex, onSwipe, onSelectPlanet})
  propsRef.current = {activeIndex, mode, hoveredIndex, onSwipe, onSelectPlanet}

  // Per-planet user-dragged 3D offset (persists smoothly while in galaxy mode!)
  const planetOffsetsRef = useRef(Array.from({length: PLANET_COUNT}, () => ({tx: 0, ty: 0, tz: 0, x: 0, y: 0, z: 0})))
  const planetDragRef = useRef({idx: -1, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false})
  const suppressClickRef = useRef(false)
  const camStateRef = useRef({cy: 1, sy: 0, cp: 1, sp: 0, camZ: 5.65, aspect: 1.6, cssW: 1200, cssH: 800, zList: new Float32Array(PLANET_COUNT).fill(5.65)})

  function onPlanetDown(idx, e){
    if(propsRef.current.mode !== 'galaxy') return
    if(e.button !== 0 && e.pointerType === 'mouse') return
    e.stopPropagation()
    planetDragRef.current = {idx, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false}
    suppressClickRef.current = false
  }

  const morphTriggerRef = useRef(null)

  // Trigger smooth focus morph whenever activeIndex changes
  useEffect(()=>{
    const item = projects[activeIndex]
    if(!item?.icon) return
    loadEmblemGlyph(item.icon).then(glyph => {
      if(propsRef.current.activeIndex === activeIndex){
        morphTriggerRef.current?.(glyph.full)
      }
    })
  }, [activeIndex, projects])

  useEffect(()=>{
    const canvas = canvasRef.current
    if(!canvas) return

    const gl = canvas.getContext('webgl', {alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance'})
    if(!gl) return

    function compile(type, src){
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
        console.warn('ParticleStage shader error:', gl.getShaderInfoLog(s))
        gl.deleteShader(s)
        return null
      }
      return s
    }

    const vs = compile(gl.VERTEX_SHADER, VERT)
    const fs = compile(gl.FRAGMENT_SHADER, FRAG)
    if(!vs || !fs) return

    const prog = gl.createProgram()
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)

    const rand = mulberry32(20261215)
    const seeds = new Float32Array(COUNT * 3)
    const planetIds = new Float32Array(COUNT)
    const localPositions = new Float32Array(COUNT * 3)

    // Assign particles 0..(8*1750 - 1) to the 8 planets; remaining 2,000 to faint orbital tracks & stars
    for(let i = 0; i < COUNT; i++){
      seeds[i * 3] = rand()
      seeds[i * 3 + 1] = rand()
      seeds[i * 3 + 2] = rand()

      const pIdx = Math.floor(i / PER_PLANET)
      if(pIdx < PLANET_COUNT){
        planetIds[i] = pIdx
        // Placeholder tiny sphere until icon glyph finishes loading (~15ms)
        const a = rand() * Math.PI * 2
        const b = Math.acos(2 * rand() - 1)
        const r = 0.22 * Math.cbrt(rand())
        localPositions[i * 3] = r * Math.sin(b) * Math.cos(a)
        localPositions[i * 3 + 1] = r * Math.cos(b)
        localPositions[i * 3 + 2] = r * Math.sin(b) * Math.sin(a)
      }else{
        planetIds[i] = -1
        // Pure deep-space ambient stardust (no hard drawn rings)
        localPositions[i * 3] = (rand() - 0.5) * 9.0
        localPositions[i * 3 + 1] = (rand() - 0.5) * 5.8
        localPositions[i * 3 + 2] = (rand() - 0.5) * 5.2 - 0.8
      }
    }

    let fromArr = makeSphereFallback()
    let toArr = new Float32Array(fromArr)

    const bufFrom = gl.createBuffer()
    const bufTo = gl.createBuffer()
    const bufLocal = gl.createBuffer()
    const bufPlanet = gl.createBuffer()
    const bufSeed = gl.createBuffer()

    function bindVec(buf, name, data, size){
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
      const loc = gl.getAttribLocation(prog, name)
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0)
    }

    bindVec(bufFrom, 'a_from', fromArr, 3)
    bindVec(bufTo, 'a_to', toArr, 3)
    bindVec(bufLocal, 'a_local', localPositions, 3)
    bindVec(bufPlanet, 'a_planet', planetIds, 1)
    bindVec(bufSeed, 'a_seed', seeds, 3)

    const uTime = gl.getUniformLocation(prog, 'u_time')
    const uMorph = gl.getUniformLocation(prog, 'u_morph')
    const uGalaxy = gl.getUniformLocation(prog, 'u_galaxy')
    const uCenters = gl.getUniformLocation(prog, 'u_centers')
    const uHoverIdx = gl.getUniformLocation(prog, 'u_hoverIdx')
    const uRot = gl.getUniformLocation(prog, 'u_rot')
    const uDrag = gl.getUniformLocation(prog, 'u_drag')
    const uMouse = gl.getUniformLocation(prog, 'u_mouse')
    const uMouseActive = gl.getUniformLocation(prog, 'u_mouseActive')
    const uAspect = gl.getUniformLocation(prog, 'u_aspect')
    const uDpr = gl.getUniformLocation(prog, 'u_dpr')

    let morphT = 1
    let morphStart = performance.now()
    const MORPH_MS = 1420

    function easeQuint(t){
      return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2
    }

    // Seamless mid-flight snapshot so rapid switching NEVER jumps or snaps!
    function startSmoothMorph(nextFull){
      const curSnapshot = new Float32Array(COUNT * 3)
      const mt = morphT
      for(let i = 0; i < COUNT; i++){
        const delay = seeds[i * 3] * 0.22
        const lt = Math.max(0, Math.min(1, (mt - delay) / (1 - 0.22)))
        const e = easeQuint(lt)
        const k = i * 3
        curSnapshot[k] = fromArr[k] + (toArr[k] - fromArr[k]) * e
        curSnapshot[k + 1] = fromArr[k + 1] + (toArr[k + 1] - fromArr[k + 1]) * e
        curSnapshot[k + 2] = fromArr[k + 2] + (toArr[k + 2] - fromArr[k + 2]) * e
      }
      fromArr = curSnapshot
      toArr = nextFull
      gl.bindBuffer(gl.ARRAY_BUFFER, bufFrom)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, fromArr)
      gl.bindBuffer(gl.ARRAY_BUFFER, bufTo)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, toArr)
      morphStart = performance.now()
      morphT = 0
    }

    morphTriggerRef.current = startSmoothMorph

    // Load all 8 project emblem glyphs asynchronously and populate both galaxy planets & active focus shape
    projects.slice(0, PLANET_COUNT).forEach((proj, pIdx) => {
      loadEmblemGlyph(proj.icon).then(glyph => {
        // Upload miniature planet glyph into its dedicated slice of bufLocal
        localPositions.set(glyph.mini, pIdx * PER_PLANET * 3)
        gl.bindBuffer(gl.ARRAY_BUFFER, bufLocal)
        gl.bufferSubData(gl.ARRAY_BUFFER, pIdx * PER_PLANET * 3 * 4, glyph.mini)

        if(pIdx === propsRef.current.activeIndex){
          startSmoothMorph(glyph.full)
        }
      })
    })

    const pointer = {tx: 0, ty: 0, x: 0, y: 0, active: 0, targetActive: 0}
    const rot = {tx: 0, ty: 0, x: 0, y: 0}
    // 360° free drag-to-orbit inertia in Galaxy mode + horizontal swipe in Focus mode
    const drag = {down: false, startX: 0, startY: 0, lastX: 0, lastY: 0, yaw: 0, pitch: 0, vy: 0, vp: 0, moved: false}
    let galaxyBlend = propsRef.current.mode === 'galaxy' ? 1 : 0
    let orbitClock = 0
    let lastNow = performance.now()
    const centersFlat = new Float32Array(PLANET_COUNT * 3)
    let visible = true
    let raf = 0
    const startTime = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')

    function resize(){
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr))
      if(canvas.width !== w || canvas.height !== h){
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
      return dpr
    }

    function onDown(e){
      if(e.button !== 0 && e.pointerType === 'mouse') return
      if(e.target.closest('button, a, aside')) return
      drag.down = true
      drag.moved = false
      drag.startX = drag.lastX = e.clientX
      drag.startY = drag.lastY = e.clientY
      canvas.classList.add('is-dragging')
    }

    function onMove(e){
      const rect = canvas.getBoundingClientRect()
      if(!rect.width || !rect.height) return

      // Handle individual 3D planet drag-to-move in Galaxy mode
      const pDrag = planetDragRef.current
      if(pDrag.idx >= 0){
        const dx = e.clientX - pDrag.lastX
        const dy = e.clientY - pDrag.lastY
        pDrag.lastX = e.clientX
        pDrag.lastY = e.clientY
        if(Math.hypot(e.clientX - pDrag.startX, e.clientY - pDrag.startY) > 7){
          pDrag.moved = true
          suppressClickRef.current = true
        }
        if(pDrag.moved){
          const cam = camStateRef.current
          const z = Math.max(2.6, cam.zList[pDrag.idx] || cam.camZ)
          const fov = 1.78
          // Convert screen pixel delta back into exact world 3D delta (inverted camera rotation)
          const wx = (dx / Math.max(1, cam.cssW)) * 2 * (z * cam.aspect / fov)
          const wy = (-dy / Math.max(1, cam.cssH)) * 2 * (z / fov)
          // Exact inverse of GLSL column-major rot2(pitch) then rot2(yaw)
          const yUnp = wy * cam.cp
          const zUnp = wy * cam.sp
          const xUn = wx * cam.cy - zUnp * cam.sy
          const zUn = wx * cam.sy + zUnp * cam.cy
          const off = planetOffsetsRef.current[pDrag.idx]
          off.tx = Math.max(-3.2, Math.min(3.2, off.tx + xUn))
          off.ty = Math.max(-2.0, Math.min(2.0, off.ty + yUnp))
          off.tz = Math.max(-2.2, Math.min(2.2, off.tz + zUn))
        }
        return
      }

      if(drag.down){
        const dx = e.clientX - drag.lastX
        const dy = e.clientY - drag.lastY
        drag.lastX = e.clientX
        drag.lastY = e.clientY
        if(Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6){
          drag.moved = true
        }
        if(propsRef.current.mode === 'galaxy'){
          drag.vy = dx * 0.0065
          drag.vp = dy * 0.0045
          drag.yaw += drag.vy
          drag.pitch = Math.max(-0.85, Math.min(0.85, drag.pitch + drag.vp))
        }
      }

      const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom
      if(!inside){
        pointer.targetActive = 0
        return
      }
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1)
      pointer.tx = nx
      pointer.ty = ny
      pointer.targetActive = 1
      rot.tx = nx * 0.42
      rot.ty = ny * 0.24
    }

    function onUp(e){
      if(planetDragRef.current.idx >= 0){
        planetDragRef.current.idx = -1
        setTimeout(() => { suppressClickRef.current = false }, 40)
        return
      }
      if(!drag.down) return
      drag.down = false
      canvas.classList.remove('is-dragging')
      if(propsRef.current.mode === 'focus' && drag.moved){
        const totalDx = e.clientX - drag.startX
        const totalDy = e.clientY - drag.startY
        if(Math.abs(totalDx) > 55 && Math.abs(totalDx) > Math.abs(totalDy) * 1.2){
          propsRef.current.onSwipe?.(totalDx < 0 ? 1 : -1)
        }
      }
    }

    function onLeave(){
      pointer.targetActive = 0
      rot.tx = 0
      rot.ty = 0
    }

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
    gl.disable(gl.DEPTH_TEST)

    function render(now){
      raf = 0
      if(!visible) return
      const dt = Math.min(0.05, (now - lastNow) * 0.001)
      lastNow = now

      const dpr = resize()
      const cssW = canvas.clientWidth || 1
      const cssH = canvas.clientHeight || 1
      const aspect = canvas.width / Math.max(1, canvas.height)

      // Smoothly slow planetary orbit when hovering or dragging a planet
      const hoverIdx = propsRef.current.hoveredIndex
      const isDraggingPlanet = planetDragRef.current.idx >= 0
      const orbitSpeedMul = reduced.matches || isDraggingPlanet ? 0 : (hoverIdx >= 0 ? 0.16 : 1.0)
      orbitClock += dt * orbitSpeedMul

      const targetGalaxy = propsRef.current.mode === 'galaxy' ? 1 : 0
      galaxyBlend += (targetGalaxy - galaxyBlend) * (reduced.matches ? 1 : 0.055)
      if(Math.abs(targetGalaxy - galaxyBlend) < 0.001) galaxyBlend = targetGalaxy

      if(morphT < 1){
        morphT = reduced.matches ? 1 : Math.min(1, (now - morphStart) / MORPH_MS)
      }

      pointer.x += (pointer.tx - pointer.x) * 0.10
      pointer.y += (pointer.ty - pointer.y) * 0.10
      pointer.active += (pointer.targetActive - pointer.active) * 0.08
      rot.x += (rot.tx - rot.x) * 0.045
      rot.y += (rot.ty - rot.y) * 0.045

      // Smooth inertia damping after 360° galaxy drag release
      if(!drag.down){
        drag.yaw += drag.vy
        drag.pitch = Math.max(-0.85, Math.min(0.85, drag.pitch + drag.vp))
        drag.vy *= 0.935
        drag.vp *= 0.92
        if(propsRef.current.mode !== 'galaxy'){
          drag.pitch *= 0.92
        }
      }

      const gEase = easeQuint(Math.max(0, Math.min(1, galaxyBlend)))
      const camZ = 4.05 + (6.15 - 4.05) * gEase
      const fov = 1.78
      const cy = Math.cos(rot.x * 0.28 + drag.yaw), sy = Math.sin(rot.x * 0.28 + drag.yaw)
      const cp = Math.cos(rot.y * 0.20 + drag.pitch), sp = Math.sin(rot.y * 0.20 + drag.pitch)

      const cam = camStateRef.current
      cam.cy = cy; cam.sy = sy; cam.cp = cp; cam.sp = sp
      cam.camZ = camZ; cam.aspect = aspect; cam.cssW = cssW; cam.cssH = cssH

      for(let i = 0; i < PLANET_COUNT; i++){
        const [bx, by, bz] = getOrbitCenter(i, orbitClock)
        const off = planetOffsetsRef.current[i]
        off.x += (off.tx - off.x) * 0.22
        off.y += (off.ty - off.y) * 0.22
        off.z += (off.tz - off.z) * 0.22
        const ox = bx + off.x
        const oy = by + off.y
        const oz = bz + off.z
        centersFlat[i * 3] = ox
        centersFlat[i * 3 + 1] = oy
        centersFlat[i * 3 + 2] = oz

        const btn = labelRefs.current[i]
        if(btn){
          if(gEase > 0.35){
            // Match exact GLSL column-major mat2(c, -s, s, c) rotation + perspective projection
            const rx = ox * cy + oz * sy
            const rz1 = -ox * sy + oz * cy
            const ry = oy * cp + rz1 * sp
            const rz = -oy * sp + rz1 * cp
            const z = rz + camZ
            cam.zList[i] = z
            const ndcX = (rx * fov) / (z * aspect)
            const ndcY = (ry * fov) / z
            const sx = (ndcX * 0.5 + 0.5) * cssW
            const syScreen = (-ndcY * 0.5 + 0.5) * cssH
            const depthScale = Math.max(0.76, Math.min(1.16, 5.9 / z))
            const op = Math.min(1, (gEase - 0.35) / 0.45) * (0.52 + 0.48 * Math.min(1, depthScale))
            btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${syScreen.toFixed(1)}px, 0) translate(-50%, -50%) scale(${depthScale.toFixed(3)})`
            btn.style.opacity = op.toFixed(3)
            btn.style.pointerEvents = 'auto'
            btn.style.zIndex = String(Math.round(depthScale * 100))
          }else{
            btn.style.opacity = '0'
            btn.style.pointerEvents = 'none'
          }
        }
      }

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      gl.uniform1f(uTime, reduced.matches ? 0 : (now - startTime) * 0.001)
      gl.uniform1f(uMorph, morphT)
      gl.uniform1f(uGalaxy, galaxyBlend)
      gl.uniform3fv(uCenters, centersFlat)
      gl.uniform1f(uHoverIdx, propsRef.current.mode === 'galaxy' ? hoverIdx : -1)
      gl.uniform2f(uRot, rot.x, rot.y)
      gl.uniform2f(uDrag, drag.yaw, drag.pitch)
      gl.uniform2f(uMouse, pointer.x, pointer.y)
      gl.uniform1f(uMouseActive, pointer.active)
      gl.uniform1f(uAspect, aspect)
      gl.uniform1f(uDpr, dpr)

      gl.drawArrays(gl.POINTS, 0, COUNT)
      raf = requestAnimationFrame(render)
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if(visible && !raf){
        lastNow = performance.now()
        raf = requestAnimationFrame(render)
      }
    }, {threshold: 0.01})
    io.observe(canvas)

    const stageEl = canvas.parentElement
    stageEl.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove, {passive: true})
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    document.addEventListener('mouseleave', onLeave)
    window.addEventListener('resize', resize)
    resize()
    raf = requestAnimationFrame(render)

    return ()=>{
      cancelAnimationFrame(raf)
      io.disconnect()
      stageEl.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('resize', resize)
      gl.deleteBuffer(bufFrom)
      gl.deleteBuffer(bufTo)
      gl.deleteBuffer(bufLocal)
      gl.deleteBuffer(bufPlanet)
      gl.deleteBuffer(bufSeed)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [projects])

  return <div className="galaxyCanvasLayer">
    <canvas className="particleCanvas" ref={canvasRef} aria-hidden="true"/>
    {/* Live 3D-projected clickable planet anchors in Galaxy Overview mode */}
    <div className="planetAnchors" aria-hidden={mode !== 'galaxy'}>
      {projects.slice(0, PLANET_COUNT).map((item, i) => (
        <button
          key={item.name}
          type="button"
          ref={el => {labelRefs.current[i] = el}}
          className={`planetNode${hoveredIndex === i ? ' is-hovered' : ''}`}
          tabIndex={mode === 'galaxy' ? 0 : -1}
          onPointerDown={e => onPlanetDown(i, e)}
          onPointerEnter={() => onHoverPlanet(i)}
          onPointerLeave={() => onHoverPlanet(-1)}
          onClick={() => { if(!suppressClickRef.current) onSelectPlanet(i) }}
          aria-label={`Inspect ${item.name}`}
        >
          <span className="planetLabel">{item.name}</span>
        </button>
      ))}
    </div>
  </div>
}
