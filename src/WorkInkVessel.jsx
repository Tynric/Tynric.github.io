import {useEffect, useRef} from 'react'
import * as THREE from 'three'

// === 1. Real-Time Ping-Pong FBO Ink Advection & Curl-Vortex Simulation Shader ===
// Stores live persistent ink density in a 320x320 feedback buffer:
//   R = dense sumi-e filament ink, G = diffused smoky mist, B = ion-excited scatter
const SIM_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const SIM_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uTime;
uniform float uDt;
uniform float uDepth;
uniform float uScrollVel;
uniform vec2 uMouse;
uniform vec2 uMouseVel;
uniform vec4 uIon;    // xy: screen uv of active ion, z: energy, w: burst pulse
uniform float uInit;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm2(vec2 p) {
  return noise(p) * 0.65 + noise(p * 2.07 + vec2(4.1, 1.9)) * 0.35;
}

// Divergence-free 2D curl noise for authentic Kelvin-Helmholtz ink eddies
vec2 curlVel(vec2 p) {
  float e = 0.04;
  float n1 = fbm2(p + vec2(0.0, e));
  float n2 = fbm2(p - vec2(0.0, e));
  float n3 = fbm2(p + vec2(e, 0.0));
  float n4 = fbm2(p - vec2(e, 0.0));
  return vec2((n1 - n2), -(n3 - n4)) / (2.0 * e);
}

void main() {
  if (uInit > 0.5) {
    float dx = abs(vUv.x - 0.5);
    float seed = exp(-dx * dx * 18.0) * smoothstep(0.12, 0.92, vUv.y);
    float n = fbm2(vUv * 5.0 + vec2(1.3, 2.7));
    gl_FragColor = vec4(seed * n * 0.85, seed * 0.55, 0.0, 1.0);
    return;
  }

  vec2 uv = vUv;

  // 1. Curl-noise turbulent eddies + vertical scroll-coupled liquid flow
  vec2 flowCoord = vec2(uv.x * 3.4, uv.y * 3.4 - uDepth * 2.4 + uTime * 0.08);
  vec2 vel = curlVel(flowCoord) * 0.0028;

  // Natural gravity sink + scroll descent drag
  vel.y -= 0.0014 + clamp(uScrollVel, -1.6, 1.6) * 0.0065;

  // Gentle inward wall reflection so ink stays gracefully inside the glass tank
  vel.x += (0.5 - uv.x) * smoothstep(0.32, 0.50, abs(uv.x - 0.5)) * 0.0055;

  // 2. Mouse stirring vortex (physically swirls the ink like a glass rod)
  vec2 mDiff = uv - uMouse;
  float md = length(mDiff);
  float mInfl = exp(-md * md * 65.0);
  vec2 mTang = vec2(-mDiff.y, mDiff.x) / max(md, 0.001);
  vel += (uMouseVel * 0.14 + mTang * 0.0045) * mInfl;

  // 3. Active 3D Project Ion thermal convection & radial burst wake
  vec2 iDiff = uv - uIon.xy;
  float id = length(iDiff);
  float iInfl = exp(-id * id * 36.0) * uIon.z;
  vec2 iDir = iDiff / max(id, 0.001);
  vec2 iTang = vec2(-iDir.y, iDir.x);
  vel += (iTang * 0.0055 + iDir * (0.0022 + uIon.w * 0.012)) * iInfl;

  // Semi-Lagrangian advection + soft diffusion blur (5-tap)
  vec2 prevUv = clamp(uv - vel * (uDt * 60.0), vec2(0.003), vec2(0.997));
  vec4 c0 = texture2D(uPrev, prevUv);
  vec4 c1 = texture2D(uPrev, prevUv + vec2(uTexel.x, 0.0));
  vec4 c2 = texture2D(uPrev, prevUv - vec2(uTexel.x, 0.0));
  vec4 c3 = texture2D(uPrev, prevUv + vec2(0.0, uTexel.y));
  vec4 c4 = texture2D(uPrev, prevUv - vec2(0.0, uTexel.y));
  vec4 adv = c0 * 0.60 + (c1 + c2 + c3 + c4) * 0.10;

  // Gentle organic dissipation (filament fades into softer mist)
  float dense = adv.r * 0.986;
  float mist  = max(adv.g * 0.991, adv.r * 0.62);
  float glow  = adv.b * 0.962;

  // 4. Top continuous ink drop emitters plunging into the vessel
  float e1x = 0.50 + sin(uTime * 0.42 + uDepth * 3.0) * 0.11;
  float e2x = 0.50 - cos(uTime * 0.31 - uDepth * 2.2) * 0.17;
  float drop1 = exp(-dot(uv - vec2(e1x, 0.96), uv - vec2(e1x, 0.96)) * 220.0);
  float drop2 = exp(-dot(uv - vec2(e2x, 0.93), uv - vec2(e2x, 0.93)) * 260.0) * (0.45 + abs(uScrollVel) * 0.6);
  float bottomFeed = exp(-dot(uv - vec2(e1x, 0.04), uv - vec2(e1x, 0.04)) * 180.0) * max(0.0, -uScrollVel) * 0.7;

  float inject = (drop1 * 0.16 + drop2 * 0.13 + bottomFeed * 0.16) * (0.7 + 0.3 * sin(uTime * 2.1));
  dense = clamp(dense + inject, 0.0, 1.0);
  mist  = clamp(mist + inject * 0.75, 0.0, 1.0);

  // 5. Ion ink-plume injection (when an ion emerges or is hovered, it bleeds fresh ink)
  float ionRing = exp(-pow((id - 0.075) * 26.0, 2.0)) * (uIon.z * 0.055 + uIon.w * 0.24);
  dense = clamp(dense + ionRing * 0.85, 0.0, 1.0);
  mist  = clamp(mist + ionRing * 0.95, 0.0, 1.0);
  glow  = clamp(glow + exp(-id * id * 58.0) * (uIon.z * 0.07 + uIon.w * 0.26), 0.0, 1.0);

  // Mouse stir adds subtle wispy smoke
  float mSpeed = clamp(length(uMouseVel) * 14.0, 0.0, 1.0);
  mist = clamp(mist + mInfl * mSpeed * 0.14, 0.0, 1.0);
  glow = clamp(glow + mInfl * mSpeed * 0.08, 0.0, 1.0);

  gl_FragColor = vec4(dense, mist, glow, 1.0);
}
`

// === 2. Pure Monochrome Sumi-e Ink & Glass Vessel Display Shader ===
const DISPLAY_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uInk;
uniform vec2 uTexel;
uniform vec2 uRes;
uniform float uTime;
uniform float uDepth;

void main() {
  vec2 uv = vUv;
  vec4 ink = texture2D(uInk, uv);

  // Compute spatial gradient normal of the billowing ink clouds for volumetric 3D rim shading
  float rL = texture2D(uInk, uv - vec2(uTexel.x * 2.0, 0.0)).r;
  float rR = texture2D(uInk, uv + vec2(uTexel.x * 2.0, 0.0)).r;
  float rD = texture2D(uInk, uv - vec2(0.0, uTexel.y * 2.0)).r;
  float rU = texture2D(uInk, uv + vec2(0.0, uTexel.y * 2.0)).r;
  vec3 N = normalize(vec3((rL - rR) * 3.8, (rD - rU) * 3.8, 0.52));

  // Soft overhead laboratory top-light + subtle left rim light through the glass tank
  vec3 L1 = normalize(vec3(0.18, 0.85, 0.48));
  vec3 L2 = normalize(vec3(-0.75, 0.25, 0.60));
  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float rim   = pow(1.0 - max(N.z, 0.0), 2.2);

  // Subtle top-down volumetric caustic shafts through the liquid
  float shaft1 = exp(-pow((uv.x - 0.36 - sin(uTime * 0.18) * 0.04) * 5.2, 2.0));
  float shaft2 = exp(-pow((uv.x - 0.64 + cos(uTime * 0.15) * 0.04) * 6.0, 2.0)) * 0.7;
  float caustics = (shaft1 + shaft2) * smoothstep(0.15, 0.98, uv.y) * (1.0 - ink.r * 0.55) * 0.048;

  // Strictly Monochrome Sumi-e Liquid Palette (obsidian -> charcoal -> muted ash)
  vec3 abyss  = vec3(0.018, 0.019, 0.020);
  vec3 sumi   = vec3(0.068, 0.070, 0.074);
  vec3 smoke  = vec3(0.172, 0.176, 0.184);
  vec3 rimAsh = vec3(0.345, 0.352, 0.365);

  vec3 col = mix(abyss, sumi, clamp(ink.g * 0.95, 0.0, 1.0));
  float foldLight = (diff1 * 0.68 + diff2 * 0.32) * smoothstep(0.06, 0.72, ink.r);
  col = mix(col, smoke, clamp(foldLight * 0.84 + ink.r * 0.26, 0.0, 0.90));
  col += rimAsh * (rim * smoothstep(0.08, 0.55, ink.r) * 0.38 + ink.b * 0.30 + caustics);

  // Cylindrical Glass Vessel Optical Walls (left & right specular meniscus reflections)
  float wallL = exp(-pow((uv.x - 0.028) * 42.0, 2.0));
  float wallR = exp(-pow((uv.x - 0.972) * 42.0, 2.0));
  float wallInner = exp(-pow((uv.x - 0.048) * 22.0, 2.0)) + exp(-pow((uv.x - 0.952) * 22.0, 2.0));
  float glassSheen = (wallL + wallR) * 0.16 + wallInner * (0.035 + ink.g * 0.045);
  col += vec3(0.42, 0.43, 0.45) * glassSheen;

  // Liquid surface meniscus shimmer near top of scroll
  float meniscusY = 0.965 + sin(uv.x * 10.0 + uTime * 0.9) * 0.004;
  float meniscus = exp(-pow((uv.y - meniscusY) * 32.0, 2.0)) * (1.0 - smoothstep(0.0, 0.18, uDepth));
  col += vec3(0.36, 0.37, 0.39) * meniscus * 0.38;

  // Frame outer glass rim cleanly
  float frameMask = smoothstep(0.0, 0.045, uv.x) * smoothstep(0.0, 0.045, 1.0 - uv.x);
  col = mix(vec3(0.012, 0.012, 0.014), col, 0.32 + 0.68 * frameMask);

  gl_FragColor = vec4(col, 1.0);
}
`

// === 3. Monochrome 3D Particle Emblem Ion Shader ===
// Particles condense smoothly from swirling ink dust into each project's crisp 3D glyph,
// then disperse back into liquid dust when scrolled away.
const ION_PARTICLE_VERT = `
attribute vec3 aScatter;
attribute vec3 aSeed;

uniform float uTime;
uniform float uFocus;
uniform float uHover;
uniform float uDpr;
uniform float uScrollVel;

varying float vAlpha;
varying float vEnergy;
varying float vSeed;

void main() {
  // Staggered condensation so particles stream into place like suspended ions
  float delay = aSeed.x * 0.30;
  float localT = clamp((uFocus - delay) / (1.0 - 0.30), 0.0, 1.0);
  float e = localT * localT * localT * (localT * (localT * 6.0 - 15.0) + 10.0);

  // Swirling fluid vortex as particles condense or scatter back into ink
  float swirl = (1.0 - e) * (1.35 + aSeed.y * 1.15);
  float cs = cos(swirl);
  float sn = sin(swirl);
  vec3 scattered = aScatter;
  scattered.xz = mat2(cs, -sn, sn, cs) * scattered.xz;
  scattered.y += clamp(uScrollVel, -1.4, 1.4) * (1.0 - e) * 0.42;

  vec3 pos = mix(scattered, position, e);

  // Living underwater Brownian breath + gentle liquid current ripple across the granular logo
  float ph = aSeed.y * 6.2831 + aSeed.x * 4.2;
  float breath = mix(0.065, 0.022, e) * (1.0 + uHover * 0.75);
  float wave = sin(position.y * 3.4 - uTime * 1.85 + position.x * 1.8) * 0.028 * e;
  pos += vec3(
    sin(uTime * 1.25 + ph) * breath + wave,
    cos(uTime * 1.05 + ph * 1.15) * breath,
    sin(uTime * 0.92 - ph) * breath + cos(position.x * 3.0 + uTime * 1.5) * 0.022 * e
  );

  // Gentle expansion on hover
  pos *= 1.0 + uHover * 0.085;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float dist = max(1.0, -mvPos.z);
  float baseSize = mix(1.6, 2.75 + aSeed.z * 2.35, e);
  gl_PointSize = clamp((baseSize * 11.2 / dist) * uDpr * (1.0 + uHover * 0.18), 1.8, 13.0);

  vAlpha = mix(0.10, 0.96, e) * smoothstep(0.02, 0.20, uFocus);
  vEnergy = clamp((1.0 - e) * 0.32 + uHover * 0.55 + aSeed.z * 0.30, 0.0, 1.0);
  vSeed = aSeed.y;
}
`

const ION_PARTICLE_FRAG = `
uniform float uTime;

varying float vAlpha;
varying float vEnergy;
varying float vSeed;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  // Pure monochrome silver-ash granular particle glow (zero color saturation)
  float core = exp(-d * d * 20.0);
  float halo = exp(-d * d * 5.8) * 0.46;
  float twinkle = 0.88 + 0.12 * sin(uTime * 2.6 + vSeed * 19.0);

  vec3 ash    = vec3(0.72, 0.73, 0.75);
  vec3 silver = vec3(0.96, 0.97, 0.98);
  vec3 col = mix(ash, silver, clamp(core * 0.72 + vEnergy * 0.38, 0.0, 1.0)) * twinkle;

  gl_FragColor = vec4(col, (core + halo) * vAlpha * 0.94);
}
`

// === 4. Pure Monochrome Icon Glyph Particle Sampler (from ParticleStage) ===
// Strips colorful icon background slabs and samples ONLY the clean logo glyph strokes into 3D points.
const POINTS_PER_ION = 1550
const SAMPLE_SIZE = 180
const GLYPH_CACHE = new Map()
const GLYPH_LOADING = new Map()

function mulberry32(seed){
  let a = seed >>> 0
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeSphereFallback(seedNum){
  const pos = new Float32Array(POINTS_PER_ION * 3)
  const rand = mulberry32(seedNum)
  for(let i = 0; i < POINTS_PER_ION; i++){
    const a = rand() * Math.PI * 2
    const b = Math.acos(2 * rand() - 1)
    const r = 0.85 * Math.cbrt(rand())
    pos[i * 3] = r * Math.sin(b) * Math.cos(a)
    pos[i * 3 + 1] = r * Math.cos(b)
    pos[i * 3 + 2] = r * Math.sin(b) * Math.sin(a)
  }
  return pos
}

function loadEmblemPoints(src, seedFallback){
  if(!src) return Promise.resolve(makeSphereFallback(seedFallback))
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
      let pts = []
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9

      // Pass 1: keep ONLY pure white/silver main emblem strokes (strip colorful background slab!)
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

          if(lum > 0.74 && sat < 0.30){
            pts.push([px, py, lum])
            if(px < minX) minX = px
            if(px > maxX) maxX = px
            if(py < minY) minY = py
            if(py > maxY) maxY = py
          }
        }
      }

      // Pass 2 fallback: if icon has no bright white strokes, sample high-contrast luminance
      if(pts.length < 30){
        pts = []
        minX = 1e9; maxX = -1e9; minY = 1e9; maxY = -1e9
        for(let py = 0; py < SAMPLE_SIZE; py++){
          for(let px = 0; px < SAMPLE_SIZE; px++){
            const k = (py * SAMPLE_SIZE + px) * 4
            if(data[k + 3] < 80) continue
            const lum = (0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]) / 255
            if(lum > 0.42){
              pts.push([px, py, lum])
              if(px < minX) minX = px
              if(px > maxX) maxX = px
              if(py < minY) minY = py
              if(py > maxY) maxY = py
            }
          }
        }
      }

      if(pts.length < 30){
        const fb = makeSphereFallback(seedFallback)
        GLYPH_CACHE.set(src, fb)
        resolve(fb)
        return
      }

      const cx = (minX + maxX) * 0.5
      const cy = (minY + maxY) * 0.5
      const span = Math.max(1, Math.max(maxX - minX, maxY - minY))
      const scale = 1.92 / span

      const rand = mulberry32(src.split('').reduce((s, ch) => s * 31 + ch.charCodeAt(0), 17))
      const samples = new Array(POINTS_PER_ION)
      for(let i = 0; i < POINTS_PER_ION; i++){
        const p = pts[Math.floor(rand() * pts.length)]
        const nx = (p[0] - cx) * scale + (rand() - 0.5) * 0.014
        const ny = -(p[1] - cy) * scale + (rand() - 0.5) * 0.014
        const nz = (rand() - 0.5) * 0.24 + (p[2] - 0.78) * 0.16
        samples[i] = [nx, ny, nz, Math.atan2(ny, nx)]
      }
      samples.sort((a, b) => a[3] - b[3])

      const out = new Float32Array(POINTS_PER_ION * 3)
      for(let i = 0; i < POINTS_PER_ION; i++){
        out[i * 3] = samples[i][0]
        out[i * 3 + 1] = samples[i][1]
        out[i * 3 + 2] = samples[i][2]
      }
      GLYPH_CACHE.set(src, out)
      resolve(out)
    }
    img.onerror = () => resolve(makeSphereFallback(seedFallback))
    img.src = src
  })

  GLYPH_LOADING.set(src, promise)
  return promise
}

export default function WorkInkVessel({
  projects,
  sectionRef,
  labelRefs,
  hoveredLabelRef,
  onSelectProject,
  onActiveChange
}){
  const mountRef = useRef(null)
  const onSelectRef = useRef(onSelectProject)
  const onActiveRef = useRef(onActiveChange)
  onSelectRef.current = onSelectProject
  onActiveRef.current = onActiveChange

  useEffect(()=>{
    const container = mountRef.current
    if(!container || !projects.length) return

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    })
    renderer.setPixelRatio(dpr)
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60
    )
    camera.position.set(0, 0, 8.6)

    // 1. Real-Time Ping-Pong FBO Fluid Ink Simulation (320x320)
    const SIM_SIZE = 320
    const rtOpts = {
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false,
      stencilBuffer: false
    }
    let rtA = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOpts)
    let rtB = new THREE.WebGLRenderTarget(SIM_SIZE, SIM_SIZE, rtOpts)

    const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const quadGeo = new THREE.PlaneGeometry(2, 2)

    const simUniforms = {
      uPrev: {value: null},
      uTexel: {value: new THREE.Vector2(1 / SIM_SIZE, 1 / SIM_SIZE)},
      uTime: {value: 0},
      uDt: {value: 1 / 60},
      uDepth: {value: 0},
      uScrollVel: {value: 0},
      uMouse: {value: new THREE.Vector2(0.5, 0.5)},
      uMouseVel: {value: new THREE.Vector2(0, 0)},
      uIon: {value: new THREE.Vector4(0.5, 0.5, 0, 0)},
      uInit: {value: 1}
    }
    const simScene = new THREE.Scene()
    const simMat = new THREE.ShaderMaterial({
      vertexShader: SIM_VERT,
      fragmentShader: SIM_FRAG,
      uniforms: simUniforms,
      depthWrite: false,
      depthTest: false
    })
    simScene.add(new THREE.Mesh(quadGeo, simMat))

    const dispUniforms = {
      uInk: {value: rtA.texture},
      uTexel: {value: new THREE.Vector2(1 / SIM_SIZE, 1 / SIM_SIZE)},
      uRes: {value: new THREE.Vector2(container.clientWidth, container.clientHeight)},
      uTime: {value: 0},
      uDepth: {value: 0}
    }
    const dispScene = new THREE.Scene()
    const dispMat = new THREE.ShaderMaterial({
      vertexShader: SIM_VERT,
      fragmentShader: DISPLAY_FRAG,
      uniforms: dispUniforms,
      depthWrite: false,
      depthTest: false
    })
    dispScene.add(new THREE.Mesh(quadGeo, dispMat))

    // Seed frame 0 into rtA
    renderer.setRenderTarget(rtA)
    renderer.render(simScene, orthoCam)
    renderer.setRenderTarget(null)
    simUniforms.uInit.value = 0

    // 2. Shared Subtle Orbital Geometries (whisper-thin monochrome ion rings)
    const Y_STEP = 5.4
    const totalHeight = Math.max(0, projects.length - 1) * Y_STEP

    const torusGeo1 = new THREE.TorusGeometry(1.38, 0.0055, 8, 88)
    const torusGeo2 = new THREE.TorusGeometry(1.66, 0.004, 6, 92)
    const electronGeo = new THREE.SphereGeometry(0.032, 10, 8)
    const hitGeo = new THREE.SphereGeometry(1.58, 12, 10)
    const hitMat = new THREE.MeshBasicMaterial({visible: false})

    // 3. Suspended Liquid Micro-Ions in 3D Parallax (soft circular bokeh particles, never hard squares)
    const microCount = 220
    const microPos = new Float32Array(microCount * 3)
    const microSize = new Float32Array(microCount)
    for(let i = 0; i < microCount; i++){
      microPos[i * 3] = (Math.random() - 0.5) * 12.5
      microPos[i * 3 + 1] = 4.0 - Math.random() * (totalHeight + 9)
      microPos[i * 3 + 2] = (Math.random() - 0.5) * 5.8
      microSize[i] = 0.7 + Math.random() * 1.35
    }
    const microGeo = new THREE.BufferGeometry()
    microGeo.setAttribute('position', new THREE.BufferAttribute(microPos, 3))
    microGeo.setAttribute('aSize', new THREE.BufferAttribute(microSize, 1))
    const microMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {uDpr: {value: dpr}},
      vertexShader: `
        attribute float aSize;
        uniform float uDpr;
        varying float vAlpha;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          float dist = max(1.0, -mvPos.z);
          gl_PointSize = clamp((aSize * 11.5 / dist) * uDpr, 1.4, 6.2);
          vAlpha = clamp(1.05 - dist * 0.065, 0.12, 0.42);
        }
      `,
      fragmentShader: `
        precision mediump float;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float soft = exp(-d * d * 18.0);
          gl_FragColor = vec4(vec3(0.76, 0.77, 0.79), soft * vAlpha);
        }
      `
    })
    const microField = new THREE.Points(microGeo, microMat)
    scene.add(microField)

    // 4. Create 8 Monochrome 3D Particle-Emblem Project Ions
    let disposed = false
    const hitTargets = []
    const ions = projects.map((item, i) => {
      const isLeft = i % 2 === 0
      const group = new THREE.Group()

      const baseX = isLeft ? -1.95 - (i % 3) * 0.16 : 1.95 + (i % 3) * 0.16
      const baseY = -i * Y_STEP
      const baseZ = isLeft ? 0.35 : -0.25
      group.position.set(baseX, baseY, baseZ)

      // Particle emblem geometry (initial sphere until icon glyph finishes sampling ~10ms)
      const rand = mulberry32(9001 + i * 313)
      const initPos = makeSphereFallback(400 + i * 71)
      const scatterPos = new Float32Array(POINTS_PER_ION * 3)
      const seeds = new Float32Array(POINTS_PER_ION * 3)
      for(let k = 0; k < POINTS_PER_ION; k++){
        const a = rand() * Math.PI * 2
        const b = Math.acos(2 * rand() - 1)
        const r = 1.65 + rand() * 1.95
        scatterPos[k * 3] = r * Math.sin(b) * Math.cos(a)
        scatterPos[k * 3 + 1] = r * Math.cos(b) * 0.85
        scatterPos[k * 3 + 2] = r * Math.sin(b) * Math.sin(a)

        seeds[k * 3] = rand()
        seeds[k * 3 + 1] = rand()
        seeds[k * 3 + 2] = rand()
      }

      const pGeo = new THREE.BufferGeometry()
      pGeo.setAttribute('position', new THREE.BufferAttribute(initPos, 3))
      pGeo.setAttribute('aScatter', new THREE.BufferAttribute(scatterPos, 3))
      pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3))

      const pMat = new THREE.ShaderMaterial({
        vertexShader: ION_PARTICLE_VERT,
        fragmentShader: ION_PARTICLE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: {value: 0},
          uFocus: {value: 0},
          uHover: {value: 0},
          uDpr: {value: dpr},
          uScrollVel: {value: 0}
        }
      })

      const particleMesh = new THREE.Points(pGeo, pMat)
      particleMesh.frustumCulled = false
      group.add(particleMesh)

      // Asynchronously sample the pure monochrome glyph strokes from the project's icon
      loadEmblemPoints(item.icon, 400 + i * 71).then((glyphPts) => {
        if(disposed) return
        const posAttr = pGeo.attributes.position
        posAttr.array.set(glyphPts)
        posAttr.needsUpdate = true
      })

      // Whisper-thin monochrome ionic orbitals + valence dot
      const makeOrbit = (geo, radius, color, opacity, rot) => {
        const mat = new THREE.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false})
        const grp = new THREE.Group()
        grp.add(new THREE.Mesh(geo, mat))
        const eMat = new THREE.MeshBasicMaterial({color: 0xe6e7ea, transparent: true, opacity: 0.78})
        const e = new THREE.Mesh(electronGeo, eMat)
        e.position.set(radius, 0, 0)
        grp.add(e)
        grp.rotation.set(rot[0], rot[1], rot[2])
        group.add(grp)
        return {grp, mat, eMat}
      }

      const o1 = makeOrbit(torusGeo1, 1.38, 0xa8acb2, 0.20, [0.95 + i * 0.2, 0.35, i * 0.5])
      const o2 = makeOrbit(torusGeo2, 1.66, 0x7e8288, 0.13, [-0.82 + i * 0.18, -0.55, i * 0.35])

      const hitMesh = new THREE.Mesh(hitGeo, hitMat)
      hitMesh.userData = {index: i, item}
      group.add(hitMesh)
      hitTargets.push(hitMesh)

      scene.add(group)

      return {
        index: i,
        item,
        isLeft,
        group,
        baseX,
        baseY,
        baseZ,
        particleMesh,
        pGeo,
        pMat,
        o1,
        o2,
        hoverVal: 0,
        lastHoverAt: 0
      }
    })

    // Subtle Ionic Filament Curve connecting the suspended ions
    const bondPts = ions.map(ion => new THREE.Vector3(ion.baseX, ion.baseY, ion.baseZ))
    let bondGeo = null, bondMat = null, bondLine = null
    if(bondPts.length > 1){
      const curve = new THREE.CatmullRomCurve3(bondPts)
      bondGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(projects.length * 24))
      bondMat = new THREE.LineBasicMaterial({
        color: 0x6e7075,
        transparent: true,
        opacity: 0.13,
        depthWrite: false
      })
      bondLine = new THREE.Line(bondGeo, bondMat)
      scene.add(bondLine)
    }

    const scroll = {target: 0, current: 0, vel: 0}
    const mouse = {tx: 0.5, ty: 0.5, x: 0.5, y: 0.5, vx: 0, vy: 0, ndc: new THREE.Vector2(99, 99)}
    const raycaster = new THREE.Raycaster()
    const projVec = new THREE.Vector3()
    let hoveredIdx = -1
    let lastHoveredIdx = -1
    let lastActiveIdx = -1
    let ionBurst = 0.65
    let visible = true
    let raf = 0
    let lastNow = performance.now()
    const start = lastNow

    function updateScrollTarget(){
      const sec = sectionRef?.current
      if(!sec) return
      const r = sec.getBoundingClientRect()
      const scrollable = Math.max(1, r.height - window.innerHeight)
      scroll.target = Math.max(0, Math.min(1, -r.top / scrollable))
    }

    function updateSize(){
      const w = Math.max(1, container.clientWidth)
      const h = Math.max(1, container.clientHeight)
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5)
      renderer.setPixelRatio(nextDpr)
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.fov = w < 760 ? 56 : 44
      camera.updateProjectionMatrix()
      dispUniforms.uRes.value.set(w, h)
      microMat.uniforms.uDpr.value = nextDpr
      ions.forEach(ion => { ion.pMat.uniforms.uDpr.value = nextDpr })
      if(bondLine) bondLine.visible = w >= 820
      updateScrollTarget()
    }

    function onPointerMove(e){
      const rect = renderer.domElement.getBoundingClientRect()
      if(!rect.width || !rect.height) return
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      const uy = 1 - ny
      mouse.vx = (nx - mouse.tx) * 1.4
      mouse.vy = (uy - mouse.ty) * 1.4
      mouse.tx = nx
      mouse.ty = uy
      mouse.ndc.set(nx * 2 - 1, -(ny * 2 - 1))
    }

    function onPointerLeave(){
      mouse.ndc.set(99, 99)
      hoveredIdx = -1
      renderer.domElement.style.cursor = 'default'
    }

    function onClick(){
      if(hoveredIdx >= 0 && ions[hoveredIdx]){
        ionBurst = 1.0
        onSelectRef.current?.(ions[hoveredIdx].item)
      }
    }

    function render(now){
      raf = 0
      if(!visible) return

      const dt = Math.min(0.033, Math.max(0.008, (now - lastNow) * 0.001))
      lastNow = now
      const t = (now - start) * 0.001
      const w = container.clientWidth
      const h = container.clientHeight
      const isNarrow = w < 820

      // Smooth vertical descent inside the ink tank
      const prev = scroll.current
      scroll.current += (scroll.target - scroll.current) * (reduced ? 0.4 : 0.085)
      const rawVel = (scroll.current - prev) * 46
      scroll.vel += (rawVel - scroll.vel) * 0.18

      mouse.x += (mouse.tx - mouse.x) * 0.14
      mouse.y += (mouse.ty - mouse.y) * 0.14
      mouse.vx *= 0.84
      mouse.vy *= 0.84

      const camY = -scroll.current * totalHeight
      camera.position.x = (mouse.x - 0.5) * 0.68
      camera.position.y = camY + (mouse.y - 0.5) * 0.32
      camera.position.z = isNarrow ? 9.8 : 8.5
      camera.lookAt(camera.position.x * 0.28, camY, 0)

      // Raycast 3D Particle Ions
      raycaster.setFromCamera(mouse.ndc, camera)
      const hits = raycaster.intersectObjects(hitTargets, false)
      hoveredIdx = hits.length > 0 ? hits[0].object.userData.index : -1
      renderer.domElement.style.cursor = hoveredIdx >= 0 ? 'pointer' : 'default'
      if(hoveredIdx !== lastHoveredIdx){
        lastHoveredIdx = hoveredIdx
        if(hoveredIdx >= 0) ionBurst = Math.max(ionBurst, 0.85)
      }

      microField.rotation.y = Math.sin(t * 0.08) * 0.08
      microField.position.y = Math.sin(t * 0.25) * 0.14

      let bestIdx = 0
      let bestDist = Infinity
      let activeIonUvX = 0.5
      let activeIonUvY = 0.5
      let activeIonEnergy = 0

      ions.forEach((ion) => {
        const dy = ion.baseY - camY
        const absDy = Math.abs(dy)
        const rawFocus = THREE.MathUtils.clamp(1 - absDy / 3.85, 0, 1)
        const focus = rawFocus * rawFocus * (3 - 2 * rawFocus)

        const directHover = (hoveredIdx === ion.index || hoveredLabelRef?.current === ion.index) && focus > 0.28
        if(directHover) ion.lastHoverAt = now
        const isRevealed = directHover || (focus > 0.28 && (now - ion.lastHoverAt) < 220)
        const isHov = directHover || isRevealed
        ion.hoverVal += ((isHov ? 1 : 0) - ion.hoverVal) * 0.12

        // Buoyant liquid suspension
        const targetX = isNarrow ? (ion.isLeft ? -0.95 : 0.95) : ion.baseX
        ion.group.position.x = targetX + Math.sin(t * 0.62 + ion.index * 1.4) * 0.12
        ion.group.position.y = ion.baseY + Math.cos(t * 0.52 + ion.index) * 0.11
        ion.group.position.z = ion.baseZ + focus * 0.78 + ion.hoverVal * 0.52

        const scale = (isNarrow ? 0.78 : 1.0) * (0.72 + focus * 0.28 + ion.hoverVal * 0.08)
        ion.group.scale.setScalar(scale)

        // Subtle 3D face-forward sway for the particle logo (signature ParticleStage feel)
        ion.particleMesh.rotation.y = Math.sin(t * 0.62 + ion.index * 1.2) * 0.24 + (mouse.x - 0.5) * 0.42
        ion.particleMesh.rotation.x = Math.cos(t * 0.48 + ion.index) * 0.10 - (mouse.y - 0.5) * 0.22

        // Spin whisper-thin ionic orbitals
        const boost = 1 + ion.hoverVal * 2.4 + Math.abs(scroll.vel) * 1.6
        ion.o1.grp.rotation.z += 0.011 * boost
        ion.o1.grp.rotation.x += 0.0035 * boost
        ion.o2.grp.rotation.z -= 0.008 * boost
        ion.o2.grp.rotation.y += 0.004 * boost

        ion.o1.grp.scale.setScalar(1 + ion.hoverVal * 0.12 + (1 - focus) * 0.25)
        ion.o2.grp.scale.setScalar(1 + ion.hoverVal * 0.18 + (1 - focus) * 0.34)

        // Update particle shader uniforms & orbital opacities
        ion.pMat.uniforms.uTime.value = t
        ion.pMat.uniforms.uFocus.value = focus
        ion.pMat.uniforms.uHover.value = ion.hoverVal
        ion.pMat.uniforms.uScrollVel.value = scroll.vel

        ion.o1.mat.opacity = focus * (0.18 + ion.hoverVal * 0.28)
        ion.o2.mat.opacity = focus * (0.11 + ion.hoverVal * 0.20)
        ion.o1.eMat.opacity = focus * 0.80
        ion.o2.eMat.opacity = focus * 0.65
        ion.group.visible = focus > 0.01

        // Project 3D Ion to viewport for floating specimen tag & fluid FBO coupling
        projVec.copy(ion.group.position).project(camera)
        const sx = (projVec.x * 0.5 + 0.5) * w
        const sy = (-projVec.y * 0.5 + 0.5) * h

        if(absDy < bestDist){
          bestDist = absDy
          bestIdx = ion.index
          activeIonUvX = projVec.x * 0.5 + 0.5
          activeIonUvY = projVec.y * 0.5 + 0.5
          activeIonEnergy = focus * (0.82 + ion.hoverVal * 0.55)
        }

        const labelEl = labelRefs?.current?.[ion.index]
        if(labelEl){
          const offsetX = isNarrow ? 0 : (ion.isLeft ? 94 : -94)
          const offsetY = isNarrow ? 92 : 0
          const shiftX = (!isNarrow && !ion.isLeft) ? ' translateX(-100%)' : ''
          labelEl.style.transform = `translate3d(${(sx + offsetX).toFixed(1)}px, ${(sy + offsetY).toFixed(1)}px, 0)${shiftX}`
          labelEl.classList.toggle('is-revealed', isRevealed && projVec.z < 1)
        }
      })

      if(bestIdx !== lastActiveIdx){
        lastActiveIdx = bestIdx
        ionBurst = 1.0
        onActiveRef.current?.(bestIdx)
      }

      ionBurst *= 0.92
      if(ionBurst < 0.005) ionBurst = 0

      // Step 1: Ping-Pong Fluid Advection Pass (rtA -> rtB, then swap)
      simUniforms.uPrev.value = rtA.texture
      simUniforms.uTime.value = t
      simUniforms.uDt.value = dt
      simUniforms.uDepth.value = scroll.current
      simUniforms.uScrollVel.value = scroll.vel
      simUniforms.uMouse.value.set(mouse.x, mouse.y)
      simUniforms.uMouseVel.value.set(mouse.vx, mouse.vy)
      simUniforms.uIon.value.set(activeIonUvX, activeIonUvY, activeIonEnergy, ionBurst)

      renderer.setRenderTarget(rtB)
      renderer.render(simScene, orthoCam)
      renderer.setRenderTarget(null)
      const tmp = rtA; rtA = rtB; rtB = tmp

      // Step 2: Render Volumetric Ink Vessel Display + 3D Particle Ions
      dispUniforms.uInk.value = rtA.texture
      dispUniforms.uTime.value = t
      dispUniforms.uDepth.value = scroll.current

      renderer.autoClear = false
      renderer.clear()
      renderer.render(dispScene, orthoCam)
      renderer.clearDepth()
      renderer.render(scene, camera)

      raf = requestAnimationFrame(render)
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if(visible && !raf){
        lastNow = performance.now()
        raf = requestAnimationFrame(render)
      }
    }, {threshold: 0.01})
    io.observe(sectionRef?.current || container)

    window.addEventListener('scroll', updateScrollTarget, {passive: true})
    window.addEventListener('resize', updateSize)
    renderer.domElement.addEventListener('pointermove', onPointerMove, {passive: true})
    renderer.domElement.addEventListener('pointerleave', onPointerLeave)
    renderer.domElement.addEventListener('click', onClick)

    updateSize()
    updateScrollTarget()
    scroll.current = scroll.target
    raf = requestAnimationFrame(render)

    return ()=>{
      disposed = true
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('scroll', updateScrollTarget)
      window.removeEventListener('resize', updateSize)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave)
      renderer.domElement.removeEventListener('click', onClick)
      ions.forEach(ion => {
        ion.pGeo.dispose()
        ion.pMat.dispose()
        ion.o1.mat.dispose(); ion.o1.eMat.dispose()
        ion.o2.mat.dispose(); ion.o2.eMat.dispose()
      })
      torusGeo1.dispose(); torusGeo2.dispose()
      electronGeo.dispose()
      hitGeo.dispose(); hitMat.dispose()
      microGeo.dispose(); microMat.dispose()
      if(bondGeo) bondGeo.dispose()
      if(bondMat) bondMat.dispose()
      quadGeo.dispose()
      simMat.dispose()
      dispMat.dispose()
      rtA.dispose()
      rtB.dispose()
      renderer.dispose()
      if(renderer.domElement.parentNode === container){
        container.removeChild(renderer.domElement)
      }
    }
  }, [projects, sectionRef, labelRefs])

  return <div className="inkTunnelCanvas" ref={mountRef}/>
}
