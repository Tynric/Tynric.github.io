import {useEffect, useRef, useState} from 'react'
import {AnimatePresence, motion} from 'framer-motion'
import * as THREE from 'three'
import {faXTwitter, faGithub, faYoutube, faInstagram, faTiktok} from '@fortawesome/free-brands-svg-icons'
import {contact} from './data'
import './platforms.css'

const PLATFORMS = [
  {
    id: 'x',
    name: 'X',
    displayName: 'Tintycke',
    verified: true,
    handle: '@Tynric_carter',
    avatar: '/images/avatars/x.jpg',
    stats: '6.4K Followers · 12K Posts',
    bio: 'Digital Creator. Building with Codex & AI agents, exploring global finance routes, and sharing daily build notes.',
    icon: faXTwitter,
    ctaBg: '#ffffff',
    ctaInk: '#07080b',
    links: [
      {label: 'Open @Tynric_carter ↗', url: 'https://x.com/Tynric_carter'}
    ]
  },
  {
    id: 'x2',
    name: 'X',
    displayName: 'TynricCarter',
    verified: true,
    handle: '@TynricCarter',
    avatar: '/images/avatars/x2.jpg',
    stats: '73 Followers · 468 Posts',
    bio: 'Bay Area, CA. Student building little AI projects, tinkering with servers, and posting whatever catches my curiosity.',
    icon: faXTwitter,
    ctaBg: '#ffffff',
    ctaInk: '#07080b',
    links: [
      {label: 'Open @TynricCarter ↗', url: 'https://x.com/TynricCarter'}
    ]
  },
  {
    id: 'github',
    name: 'GitHub',
    displayName: 'Tynric',
    handle: '@' + contact.github,
    avatar: '/images/avatars/github.png',
    stats: '85 Contributions · Public',
    bio: 'Public repositories including Xtranslation (JavaScript) and X-Workflow (TypeScript), plus ongoing agent tools.',
    icon: faGithub,
    ctaBg: '#ffffff',
    ctaInk: '#0d1117',
    links: [
      {label: 'Visit GitHub ↗', url: 'https://github.com/' + contact.github}
    ]
  },
  {
    id: 'youtube',
    name: 'YouTube',
    displayName: 'Tynric Carter',
    handle: '@TynricCarter',
    avatar: '/images/avatars/youtube.jpg',
    stats: 'Joined Nov 2026',
    bio: 'Official YouTube channel — reserved for upcoming AI agent demos, motion studies, and video releases.',
    icon: faYoutube,
    ctaBg: '#ff1a1a',
    ctaInk: '#ffffff',
    links: [
      {label: 'Open YouTube ↗', url: 'https://www.youtube.com/@TynricCarter'}
    ]
  },
  {
    id: 'instagram',
    name: 'Instagram',
    displayName: 'TynricCarter',
    handle: '@tynric_carter',
    avatar: '/images/avatars/instagram.jpg',
    stats: 'INTP · 2 Posts',
    bio: 'INTP. Personal portraits, short reels, and casual moments — connected with Threads @tynric_carter.',
    icon: faInstagram,
    ctaBg: '#e1306c',
    ctaInk: '#ffffff',
    links: [
      {label: 'Open Instagram ↗', url: 'https://www.instagram.com/tynric_carter/'}
    ]
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    displayName: 'Tynric_carter',
    handle: '@tynric_carter',
    avatar: '/images/avatars/tiktok.jpg',
    stats: '104 Likes · 2 Videos',
    bio: 'Casual short clips and candid snapshots on TikTok — over 2.2K combined views across published videos.',
    icon: faTiktok,
    ctaBg: '#25f4ee',
    ctaInk: '#050608',
    links: [
      {label: 'Open TikTok ↗', url: 'https://www.tiktok.com/@tynric_carter'}
    ]
  },
  {
    id: 'douyin',
    name: 'Douyin',
    displayName: 'Tynric_carter',
    handle: '@Tynric_carter',
    avatar: '/images/avatars/douyin.jpg',
    stats: 'Douyin Profile',
    bio: 'Find @Tynric_carter directly in Douyin for short-form clips and updates.',
    icon: faTiktok,
    ctaBg: '#ff0050',
    ctaInk: '#ffffff',
    links: [
      {label: 'Open Douyin ↗', url: 'https://www.douyin.com/search/Tynric_carter?type=user'}
    ]
  }
]

const TEX_W = 1024
const TEX_H = 640

function drawFaPath(ctx, iconDef, cx, cy, size, fill){
  const [w, h, , , d] = iconDef.icon
  const scale = size / Math.max(w, h)
  ctx.save()
  ctx.translate(cx - (w * scale) / 2, cy - (h * scale) / 2)
  ctx.scale(scale, scale)
  ctx.fillStyle = fill
  ctx.fill(new Path2D(d))
  ctx.restore()
}

function drawFrontCanvas(card, idx){
  const c = document.createElement('canvas')
  c.width = TEX_W
  c.height = TEX_H
  const ctx = c.getContext('2d')

  // Authentic full-color brand card backdrops
  if(card.id === 'x' || card.id === 'x2'){
    const g = ctx.createLinearGradient(0, 0, TEX_W, TEX_H)
    g.addColorStop(0, card.id === 'x2' ? '#131824' : '#181a20')
    g.addColorStop(0.55, '#07080b')
    g.addColorStop(1, '#000000')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    const r = ctx.createRadialGradient(TEX_W * 0.5, TEX_H * 0.44, 20, TEX_W * 0.5, TEX_H * 0.44, 420)
    r.addColorStop(0, card.id === 'x2' ? 'rgba(136,184,255,0.22)' : 'rgba(255,255,255,0.16)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = r
    ctx.fillRect(0, 0, TEX_W, TEX_H)
  }else if(card.id === 'github'){
    const g = ctx.createLinearGradient(0, 0, TEX_W, TEX_H)
    g.addColorStop(0, '#24292f')
    g.addColorStop(0.5, '#161b22')
    g.addColorStop(1, '#0d1117')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    const r = ctx.createRadialGradient(TEX_W * 0.52, TEX_H * 0.44, 20, TEX_W * 0.52, TEX_H * 0.44, 440)
    r.addColorStop(0, 'rgba(137,87,229,0.42)')
    r.addColorStop(1, 'rgba(137,87,229,0)')
    ctx.fillStyle = r
    ctx.fillRect(0, 0, TEX_W, TEX_H)
  }else if(card.id === 'youtube'){
    const g = ctx.createLinearGradient(0, 0, TEX_W, TEX_H)
    g.addColorStop(0, '#36090a')
    g.addColorStop(0.55, '#190506')
    g.addColorStop(1, '#0c0304')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    const r = ctx.createRadialGradient(TEX_W * 0.5, TEX_H * 0.44, 20, TEX_W * 0.5, TEX_H * 0.44, 440)
    r.addColorStop(0, 'rgba(255,0,0,0.44)')
    r.addColorStop(1, 'rgba(255,0,0,0)')
    ctx.fillStyle = r
    ctx.fillRect(0, 0, TEX_W, TEX_H)
  }else if(card.id === 'instagram'){
    const r = ctx.createRadialGradient(TEX_W * 0.24, TEX_H * 0.96, 30, TEX_W * 0.35, TEX_H * 0.65, TEX_W * 0.96)
    r.addColorStop(0, '#feda75')
    r.addColorStop(0.24, '#fa7e1e')
    r.addColorStop(0.52, '#d62976')
    r.addColorStop(0.76, '#962fbf')
    r.addColorStop(1, '#4f5bd5')
    ctx.fillStyle = r
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    const vig = ctx.createLinearGradient(0, 0, 0, TEX_H)
    vig.addColorStop(0, 'rgba(0,0,0,0.12)')
    vig.addColorStop(0.5, 'rgba(0,0,0,0)')
    vig.addColorStop(1, 'rgba(0,0,0,0.34)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, TEX_W, TEX_H)
  }else if(card.id === 'tiktok'){
    ctx.fillStyle = '#050608'
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    const c1 = ctx.createRadialGradient(TEX_W * 0.32, TEX_H * 0.36, 10, TEX_W * 0.32, TEX_H * 0.36, 390)
    c1.addColorStop(0, 'rgba(37,244,238,0.30)')
    c1.addColorStop(1, 'rgba(37,244,238,0)')
    ctx.fillStyle = c1
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    const c2 = ctx.createRadialGradient(TEX_W * 0.70, TEX_H * 0.64, 10, TEX_W * 0.70, TEX_H * 0.64, 390)
    c2.addColorStop(0, 'rgba(254,44,85,0.30)')
    c2.addColorStop(1, 'rgba(254,44,85,0)')
    ctx.fillStyle = c2
    ctx.fillRect(0, 0, TEX_W, TEX_H)
  }else{
    ctx.fillStyle = '#09070d'
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    const c1 = ctx.createRadialGradient(TEX_W * 0.68, TEX_H * 0.34, 10, TEX_W * 0.68, TEX_H * 0.34, 410)
    c1.addColorStop(0, 'rgba(255,0,80,0.36)')
    c1.addColorStop(1, 'rgba(255,0,80,0)')
    ctx.fillStyle = c1
    ctx.fillRect(0, 0, TEX_W, TEX_H)
    const c2 = ctx.createRadialGradient(TEX_W * 0.28, TEX_H * 0.68, 10, TEX_W * 0.28, TEX_H * 0.68, 390)
    c2.addColorStop(0, 'rgba(0,242,234,0.26)')
    c2.addColorStop(1, 'rgba(0,242,234,0)')
    ctx.fillStyle = c2
    ctx.fillRect(0, 0, TEX_W, TEX_H)
  }

  // Subtle diagonal studio glass sheen
  const sheen = ctx.createLinearGradient(0, 0, TEX_W, TEX_H)
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)')
  sheen.addColorStop(0.35, 'rgba(255,255,255,0.02)')
  sheen.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, TEX_W, TEX_H)

  // Top telemetry index & flip icon
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.font = '600 26px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText(`0${idx + 1}`, 56, 72)
  ctx.textAlign = 'right'
  ctx.fillText('CLICK TO FLIP  ↻', TEX_W - 56, 72)
  ctx.textAlign = 'left'

  // Center Authentic Brand Emblem
  const cx = TEX_W * 0.5
  const cy = TEX_H * 0.46
  if(card.id === 'youtube'){
    ctx.save()
    ctx.shadowColor = 'rgba(255, 0, 0, 0.55)'
    ctx.shadowBlur = 46
    ctx.fillStyle = '#FF0000'
    ctx.beginPath()
    ctx.roundRect(cx - 122, cy - 84, 244, 168, 42)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(cx - 32, cy - 42)
    ctx.lineTo(cx + 52, cy)
    ctx.lineTo(cx - 32, cy + 42)
    ctx.closePath()
    ctx.fill()
  }else if(card.id === 'tiktok' || card.id === 'douyin'){
    drawFaPath(ctx, card.icon, cx - 10, cy - 7, 178, '#25F4EE')
    drawFaPath(ctx, card.icon, cx + 10, cy + 7, 178, '#FE2C55')
    drawFaPath(ctx, card.icon, cx, cy, 178, '#FFFFFF')
  }else{
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 32
    drawFaPath(ctx, card.icon, cx, cy, 174, '#FFFFFF')
    ctx.restore()
  }

  // Bottom Brand Name & Handle
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 54px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText(card.name, 56, TEX_H - 96)
  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.font = '500 28px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText(card.handle, 56, TEX_H - 50)

  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255,255,255,0.68)'
  ctx.font = '500 24px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText(card.stats, TEX_W - 56, TEX_H - 50)
  ctx.textAlign = 'left'

  return c
}

function wrapLines(ctx, text, maxWidth){
  const words = text.split(' ')
  const lines = []
  let line = ''
  for(const word of words){
    const test = line ? `${line} ${word}` : word
    if(ctx.measureText(test).width > maxWidth && line){
      lines.push(line)
      line = word
    }else{
      line = test
    }
  }
  if(line) lines.push(line)
  return lines
}

function paintBackCanvas(canvas, card, avatarImg){
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, TEX_W, TEX_H)

  // Deep dark brand-tinted profile back
  const bgMap = {
    x: ['#12151c', '#07080c', 'rgba(220,234,255,0.18)'],
    x2: ['#101624', '#06080e', 'rgba(136,184,255,0.24)'],
    github: ['#171c26', '#0b0e14', 'rgba(137,87,229,0.34)'],
    youtube: ['#22090b', '#0d0506', 'rgba(255,24,24,0.30)'],
    instagram: ['#220e1e', '#0f0812', 'rgba(214,41,118,0.36)'],
    tiktok: ['#0c1215', '#06080b', 'rgba(37,244,238,0.26)'],
    douyin: ['#1b0b13', '#09060b', 'rgba(255,0,80,0.30)']
  }
  const [cTop, cBot, aura] = bgMap[card.id] || bgMap.x
  const bg = ctx.createLinearGradient(0, 0, TEX_W, TEX_H)
  bg.addColorStop(0, cTop)
  bg.addColorStop(1, cBot)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, TEX_W, TEX_H)

  const glow = ctx.createRadialGradient(TEX_W * 0.25, TEX_H * 0.12, 20, TEX_W * 0.25, TEX_H * 0.12, 560)
  glow.addColorStop(0, aura)
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, TEX_W, TEX_H)

  // Top Header Box
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(48, 46, TEX_W - 96, 168, 28)
  ctx.fill()
  ctx.stroke()

  // Circular Avatar
  const avX = 132, avY = 130, avR = 54
  ctx.save()
  ctx.beginPath()
  ctx.arc(avX, avY, avR, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()
  if(avatarImg){
    const s = Math.max((avR * 2) / avatarImg.width, (avR * 2) / avatarImg.height)
    const dw = avatarImg.width * s
    const dh = avatarImg.height * s
    ctx.drawImage(avatarImg, avX - dw / 2, avY - dh / 2, dw, dh)
  }else{
    ctx.fillStyle = '#232833'
    ctx.fillRect(avX - avR, avY - avR, avR * 2, avR * 2)
  }
  ctx.restore()
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(avX, avY, avR, 0, Math.PI * 2)
  ctx.stroke()

  // Display Name + Verified Checkmark + Handle
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 44px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText(card.displayName, 214, 122)
  if(card.verified){
    const tw = ctx.measureText(card.displayName).width
    ctx.fillStyle = '#1d9bf0'
    ctx.beginPath()
    ctx.arc(214 + tw + 26, 108, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 20px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('✓', 214 + tw + 26, 115)
    ctx.textAlign = 'left'
  }
  ctx.fillStyle = '#a8c6ed'
  ctx.font = '500 27px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText(card.handle, 214, 166)

  // Brand pill on top-right
  ctx.fillStyle = 'rgba(255,255,255,0.10)'
  ctx.beginPath()
  ctx.roundRect(TEX_W - 252, 92, 174, 58, 29)
  ctx.fill()
  drawFaPath(ctx, card.icon, TEX_W - 216, 121, 28, '#ffffff')
  ctx.fillStyle = '#ffffff'
  ctx.font = '600 24px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText(card.id === 'x' || card.id === 'x2' ? 'Profile' : card.name, TEX_W - 188, 130)

  // Stats Line
  ctx.fillStyle = 'rgba(220,230,248,0.72)'
  ctx.font = '600 25px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText(card.stats.toUpperCase(), 54, 276)

  // Wrapped Bio
  ctx.fillStyle = 'rgba(235,240,250,0.92)'
  ctx.font = '400 32px "Archivo Variable", system-ui, sans-serif'
  const lines = wrapLines(ctx, card.bio, TEX_W - 108)
  lines.slice(0, 3).forEach((line, idx) => {
    ctx.fillText(line, 54, 342 + idx * 48)
  })

  // Bottom Direct-Visit CTA Pill Visual
  ctx.fillStyle = card.ctaBg
  ctx.beginPath()
  ctx.roundRect(54, TEX_H - 118, 370, 68, 34)
  ctx.fill()
  ctx.fillStyle = card.ctaInk
  ctx.font = '700 26px "Archivo Variable", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(`CLICK TO OPEN ${card.name.toUpperCase()}  ↗`, 54 + 185, TEX_H - 75)
  ctx.textAlign = 'left'

  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255,255,255,0.52)'
  ctx.font = '500 22px "Archivo Variable", system-ui, sans-serif'
  ctx.fillText('FLIPPED PROFILE CARD', TEX_W - 54, TEX_H - 77)
  ctx.textAlign = 'left'
}

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

// Vante-style rounded SDF curved card shader with non-mirrored backfaces & smooth front/back flip blend
const FRAG = `
uniform sampler2D u_front;
uniform sampler2D u_back;
uniform float u_aspect;
uniform float u_radius;
uniform float u_hover;
uniform float u_showBack;
varying vec2 vUv;

void main() {
  vec2 q = (abs(vUv - 0.5) - 0.5) * vec2(u_aspect, 1.0) + u_radius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - u_radius;
  float px = fwidth(d);
  float a = 1.0 - smoothstep(-px, px, d);
  if (a < 0.01) discard;

  vec2 uv = vUv;
  bool mirrorX = (!gl_FrontFacing) != (u_showBack > 0.5);
  if (mirrorX) uv.x = 1.0 - uv.x;
  if (u_showBack > 0.5) uv.y = 1.0 - uv.y;

  vec3 frontCol = texture2D(u_front, uv).rgb;
  vec3 backCol  = texture2D(u_back, uv).rgb;
  vec3 col = mix(frontCol, backCol, u_showBack);

  float edge = smoothstep(-0.015 - px, -0.015, d);
  col = mix(col, vec3(1.0), edge * (0.14 + u_hover * 0.34));
  gl_FragColor = vec4(col, a);
}
`

const EASE = [0.22, 1, 0.36, 1]

export default function Platforms(){
  const canvasRef = useRef(null)
  const pillRef = useRef(null)
  const [selectedCard, setSelectedCard] = useState(null)
  const flippedSetRef = useRef(new Set())

  useEffect(()=>{
    const canvas = canvasRef.current
    if(!canvas) return

    const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'})
    renderer.setClearColor(0, 0)
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace

    const scene = new THREE.Scene()
    const FOV = 35
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
    camera.position.set(0, 0.12, 0)

    // Closed 360° Vante-inspired curved panoramic ribbon rail (shallow close arc + receding elevated back run)
    const SAMPLES = 1200
    const pathP = []
    const pathT = []
    const pts = []
    for(let i = 0; i < 160; i++){
      const t = i / 160
      const ph = t * Math.PI * 2
      const cs = Math.cos(ph)
      // Near pass (cs < 0): shallow curved arc 5.6..7.6 units from camera; far pass sweeps to 15.2 units
      const depth = cs > 0 ? 7.6 + 7.6 * Math.pow(cs, 0.92) : 7.6 + 2.0 * cs
      const x = Math.sin(ph) * depth * 0.60
      const y = Math.sin(ph - 0.5) * 0.72 + Math.max(0, cs) * 0.85 - 0.15
      pts.push(new THREE.Vector3(x, y, -depth))
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal')
    curve.arcLengthDivisions = 1600
    const PATH_L = curve.getLength()
    for(let i = 0; i <= SAMPLES; i++){
      const u = i / SAMPLES
      pathP.push(curve.getPointAt(u))
      pathT.push(curve.getTangentAt(u))
    }

    function sampleRail(s, op, ot){
      let wrapped = s % PATH_L
      if(wrapped < 0) wrapped += PATH_L
      const f = (wrapped / PATH_L) * SAMPLES
      const i = Math.min(SAMPLES - 1, Math.floor(f))
      const k = f - i
      op.lerpVectors(pathP[i], pathP[i + 1], k)
      ot.lerpVectors(pathT[i], pathT[i + 1], k).normalize()
    }

    // Build front/back textures for all 6 platforms (12 slots around the continuous closed ribbon)
    const texPairs = PLATFORMS.map((card, idx) => {
      const frontCanvas = drawFrontCanvas(card, idx)
      const backCanvas = document.createElement('canvas')
      backCanvas.width = TEX_W
      backCanvas.height = TEX_H
      paintBackCanvas(backCanvas, card, null)

      const frontTex = new THREE.CanvasTexture(frontCanvas)
      frontTex.colorSpace = THREE.NoColorSpace
      frontTex.anisotropy = 4
      const backTex = new THREE.CanvasTexture(backCanvas)
      backTex.colorSpace = THREE.NoColorSpace
      backTex.anisotropy = 4
      return {frontTex, backTex, backCanvas, card}
    })

    // Load each platform's own authentic profile avatar & refresh its back texture
    texPairs.forEach(({backCanvas, backTex, card}) => {
      const av = new Image()
      av.onload = () => {
        paintBackCanvas(backCanvas, card, av)
        backTex.needsUpdate = true
      }
      av.onerror = () => {
        const fb = new Image()
        fb.onload = () => {
          paintBackCanvas(backCanvas, card, fb)
          backTex.needsUpdate = true
        }
        fb.src = '/images/carter.webp'
      }
      av.src = card.avatar || '/images/carter.webp'
    })

    const SLOT_COUNT = 14
    const STEP = PATH_L / SLOT_COUNT
    const CARD_W = STEP * 0.92
    const CARD_H = CARD_W / (TEX_W / TEX_H)
    const NX = 28, NY = 3

    const cards = Array.from({length: SLOT_COUNT}, (_, slotIdx) => {
      const pIdx = slotIdx % PLATFORMS.length
      const {frontTex, backTex, card} = texPairs[pIdx]
      const geo = new THREE.PlaneGeometry(1, 1, NX, NY)
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        side: THREE.DoubleSide,
        uniforms: {
          u_front: {value: frontTex},
          u_back: {value: backTex},
          u_aspect: {value: CARD_W / CARD_H},
          u_radius: {value: 0.032},
          u_hover: {value: 0},
          u_showBack: {value: 0}
        }
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.frustumCulled = false
      mesh.userData = {slotIdx, pIdx, card}
      scene.add(mesh)
      return {slotIdx, pIdx, card, geo, mat, mesh, flipCur: 0, hoverCur: 0}
    })

    function resize(){
      const w = Math.max(1, canvas.clientWidth)
      const h = Math.max(1, canvas.clientHeight)
      const asp = w / h
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(w, h, false)
      camera.aspect = asp
      camera.fov = asp < 16 / 9 ? Math.atan(0.561 / asp) * 360 / Math.PI : FOV
      camera.updateProjectionMatrix()
    }
    resize()
    window.addEventListener('resize', resize)

    const raycaster = new THREE.Raycaster()
    const mouseNdc = new THREE.Vector2(-9, -9)
    let hoveredCard = null

    const drag = {down: false, startX: 0, lastX: 0, moved: false, vel: 0}
    let head = 0
    let visible = true
    let raf = 0
    let lastNow = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')

    function updateRay(e){
      const r = canvas.getBoundingClientRect()
      if(!r.width || !r.height) return
      mouseNdc.x = ((e.clientX - r.left) / r.width) * 2 - 1
      mouseNdc.y = -(((e.clientY - r.top) / r.height) * 2 - 1)
      raycaster.setFromCamera(mouseNdc, camera)
      const hits = raycaster.intersectObjects(cards.map(c => c.mesh), false)
      hoveredCard = hits.length > 0 ? cards[hits[0].object.userData.slotIdx] : null

      const pill = pillRef.current
      if(pill){
        if(hoveredCard && !drag.down){
          const isFlipped = flippedSetRef.current.has(hoveredCard.card.id)
          pill.textContent = isFlipped
            ? `${hoveredCard.card.name} · Click to open ↗`
            : `${hoveredCard.card.name} · Click to flip ↻`
          pill.style.opacity = '1'
          pill.style.transform = `translate3d(${e.clientX - r.left + 16}px, ${e.clientY - r.top + 16}px, 0)`
          canvas.style.cursor = 'pointer'
        }else{
          pill.style.opacity = '0'
          canvas.style.cursor = drag.down ? 'grabbing' : 'grab'
        }
      }
    }

    function onDown(e){
      if(e.button !== 0 && e.pointerType === 'mouse') return
      drag.down = true
      drag.moved = false
      drag.startX = drag.lastX = e.clientX
      canvas.style.cursor = 'grabbing'
    }

    function onMove(e){
      if(drag.down){
        const dx = e.clientX - drag.lastX
        drag.lastX = e.clientX
        if(Math.abs(e.clientX - drag.startX) > 6) drag.moved = true
        drag.vel = dx * 0.028
        head += drag.vel
      }
      updateRay(e)
    }

    function onUp(e){
      if(!drag.down) return
      drag.down = false
      const wasClick = !drag.moved
      updateRay(e)

      if(wasClick && hoveredCard){
        const card = hoveredCard.card
        const isFlipped = flippedSetRef.current.has(card.id)
        if(!isFlipped){
          flippedSetRef.current.add(card.id)
          setSelectedCard(card)
        }else{
          // Already flipped: clicking opens the primary account directly!
          window.open(card.links[0].url, '_blank', 'noopener,noreferrer')
        }
      }
    }

    function onLeave(){
      hoveredCard = null
      if(pillRef.current) pillRef.current.style.opacity = '0'
    }

    canvas.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove, {passive: true})
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    canvas.addEventListener('pointerleave', onLeave)

    const op = new THREE.Vector3()
    const ot = new THREE.Vector3()
    const up = new THREE.Vector3()
    const norm = new THREE.Vector3()
    const Y = new THREE.Vector3(0, 1, 0)
    const vp = new THREE.Vector3()

    function poseCard(c, currentHead){
      const pos = c.geo.attributes.position
      const centre = currentHead + c.slotIdx * STEP
      const flipAngle = c.flipCur * Math.PI
      const csF = Math.cos(flipAngle)
      const snF = Math.sin(flipAngle)

      for(let iy = 0; iy <= NY; iy++){
        const lv = 0.5 - iy / NY
        for(let ix = 0; ix <= NX; ix++){
          const k = iy * (NX + 1) + ix
          const lu = ix / NX - 0.5
          sampleRail(centre + lu * CARD_W, op, ot)
          up.copy(Y).addScaledVector(ot, -Y.dot(ot)).normalize()
          norm.crossVectors(ot, up).normalize()

          // Physical 3D flip rotation around the ribbon's local tangent axis!
          const localY = lv * CARD_H * csF
          const localN = lv * CARD_H * snF
          vp.copy(op).addScaledVector(up, localY).addScaledVector(norm, localN)
          pos.setXYZ(k, vp.x, vp.y, vp.z)
        }
      }
      pos.needsUpdate = true
      c.geo.computeBoundingSphere()
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if(visible && !raf){
        lastNow = performance.now()
        raf = requestAnimationFrame(loop)
      }
    }, {threshold: 0.01})
    io.observe(canvas)

    function loop(now){
      raf = 0
      if(!visible) return
      const dt = Math.min(0.05, (now - lastNow) * 0.001)
      lastNow = now

      // Continuous perpetual rotation (NEVER stops into a grid!), slows gently on hover
      if(!drag.down){
        const baseSpeed = reduced.matches ? 0 : (hoveredCard ? 0.55 : 2.35)
        head += dt * baseSpeed + drag.vel
        drag.vel *= 0.93
      }

      for(const c of cards){
        const wantFlip = flippedSetRef.current.has(c.card.id) ? 1 : 0
        c.flipCur += (wantFlip - c.flipCur) * 0.14
        if(Math.abs(wantFlip - c.flipCur) < 0.002) c.flipCur = wantFlip

        const wantHover = hoveredCard === c ? 1 : 0
        c.hoverCur += (wantHover - c.hoverCur) * 0.16
        c.mat.uniforms.u_hover.value = c.hoverCur
        c.mat.uniforms.u_showBack.value = c.flipCur >= 0.5 ? 1 : 0

        poseCard(c, head)
      }

      renderer.render(scene, camera)
      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)

    return ()=>{
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      cards.forEach(c => { c.geo.dispose(); c.mat.dispose() })
      texPairs.forEach(t => { t.frontTex.dispose(); t.backTex.dispose() })
      renderer.dispose()
    }
  }, [])

  function flipBackSelected(){
    if(selectedCard){
      flippedSetRef.current.delete(selectedCard.id)
      setSelectedCard(null)
    }
  }

  return <section id="connect" className="ribbonSection" data-fade="">
    <div className="ribbonHead">
      <small>CONNECT　/　07</small>
      <h2>Find me <em>elsewhere.</em></h2>
    </div>

    <div className="ribbonStage">
      <canvas className="ribbonCanvas" ref={canvasRef} aria-label="Interactive 3D rotating social platform ribbon"/>
      <div className="ribbonPill" ref={pillRef} aria-hidden="true"/>

      {/* Direct-visit dock appears cleanly when a platform card is flipped */}
      <AnimatePresence>
        {selectedCard && (
          <motion.div
            className="flippedDock"
            initial={{opacity: 0, y: 18}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 14}}
            transition={{duration: 0.3, ease: EASE}}
          >
            <div className="dockMeta">
              <strong>{selectedCard.displayName}</strong>
              <span>{selectedCard.handle} · {selectedCard.stats}</span>
            </div>
            <div className="dockBtns">
              {selectedCard.links.map(link => (
                <a
                  key={link.url}
                  className="dockVisit"
                  style={{background: selectedCard.ctaBg, color: selectedCard.ctaInk}}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.label}
                </a>
              ))}
              <button type="button" className="dockReset" onClick={flipBackSelected}>Flip Back ↻</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  </section>
}
