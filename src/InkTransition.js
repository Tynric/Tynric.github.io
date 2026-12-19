import {useEffect} from 'react'

// GPU-accelerated WebGL Organic Sumi-e Capillary Ink-Bleed Page Transition
// Covers the live page in branching sumi-e ink from the exact click origin,
// then organically recedes on the destination page.
let revealStarted = false
let covering = false

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform vec2 u_origin;
uniform float u_progress;
uniform float u_mode; // 0.0 = cover, 1.0 = reveal

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(4.2, 1.7);
    a *= 0.49;
  }
  return v;
}

void main() {
  vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 p = v_uv * aspect;
  vec2 o = u_origin * aspect;

  // Max reach from click origin to farthest screen corner
  float maxReach = max(
    max(length(o), length(o - vec2(aspect.x, 0.0))),
    max(length(o - vec2(0.0, 1.0)), length(o - aspect))
  );

  vec2 rel = p - o;
  float dist = length(rel);
  float ang = atan(rel.y, rel.x);

  // Domain-warped organic sumi-e capillary tendrils
  vec2 warp = vec2(
    fbm(p * 3.8 + vec2(1.7, 9.2)),
    fbm(p * 3.8 + vec2(8.3, 2.8))
  );
  float paperFiber = fbm(p * 7.2 + warp * 1.45);
  float tendrils = fbm(vec2(ang * 2.8 + paperFiber * 1.6, dist * 3.2 - u_progress * 1.4));

  // Smooth nonlinear expansion curve
  float t = clamp(u_progress, 0.0, 1.0);
  float eased = t < 0.5
    ? 2.0 * t * t
    : 1.0 - pow(-2.0 * t + 2.0, 2.0) * 0.5;

  float radius = eased * (maxReach + 0.55) - 0.12;
  float edgeNoise = (paperFiber - 0.5) * 0.34 + (tendrils - 0.5) * 0.22;
  float field = (dist + edgeNoise) - radius;

  // Feathered capillary ink edge + subtle shimmering silver meniscus rim
  float inkMask = 1.0 - smoothstep(-0.045, 0.045, field);
  float rimGlow = exp(-pow(field * 26.0, 2.0)) * (1.0 - smoothstep(0.88, 1.0, t)) * smoothstep(0.0, 0.08, t);

  // Ensure full coverage/clear at boundaries
  if (t > 0.97) inkMask = 1.0;

  vec3 deepInk = vec3(0.031, 0.035, 0.047); // #08090c
  vec3 silverRim = vec3(0.76, 0.80, 0.86);
  float grain = (hash(gl_FragCoord.xy + t * 50.0) - 0.5) * 0.025;

  if (u_mode < 0.5) {
    // COVER mode: ink bleeds outward from click origin to cover page
    vec3 col = deepInk + silverRim * rimGlow * 0.42 + grain;
    float alpha = clamp(inkMask + rimGlow * 0.38, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  } else {
    // REVEAL mode: dark ink sheet opens outward from click origin to reveal new page
    float remain = 1.0 - inkMask;
    if (t > 0.97) remain = 0.0;
    vec3 col = deepInk + silverRim * rimGlow * 0.48 + grain;
    float alpha = clamp(remain + rimGlow * 0.32, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
}
`

function prefersReducedMotion(){
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

function normalize(pathname){
  const trimmed = (pathname || '/').replace(/\/+$/, '')
  return trimmed || '/'
}

function isHomeAboutSwap(fromPath, toPath){
  const from = normalize(fromPath)
  const to = normalize(toPath)
  if(from === to) return false
  return (from === '/' || from === '/about') && (to === '/' || to === '/about')
}

function playWebGL(origin, mode, onDone){
  const canvas = document.createElement('canvas')
  canvas.className = 'inkBleed'
  canvas.setAttribute('aria-hidden', 'true')
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  const w = Math.max(1, window.innerWidth)
  const h = Math.max(1, window.innerHeight)
  canvas.width = Math.floor(w * dpr)
  canvas.height = Math.floor(h * dpr)
  canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;z-index:10080;pointer-events:${mode === 'cover' ? 'auto' : 'none'};background:transparent`

  const gl = canvas.getContext('webgl', {alpha: true, premultipliedAlpha: false, antialias: false})
  if(!gl) return null

  function compile(type, src){
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
      gl.deleteShader(s)
      return null
    }
    return s
  }

  const vs = compile(gl.VERTEX_SHADER, VERT)
  const fs = compile(gl.FRAGMENT_SHADER, FRAG)
  if(!vs || !fs) return null

  const prog = gl.createProgram()
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null

  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW)
  const pos = gl.getAttribLocation(prog, 'a_pos')
  gl.enableVertexAttribArray(pos)
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0)

  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.clearColor(0, 0, 0, 0)

  const uRes = gl.getUniformLocation(prog, 'u_res')
  const uOrigin = gl.getUniformLocation(prog, 'u_origin')
  const uProgress = gl.getUniformLocation(prog, 'u_progress')
  const uMode = gl.getUniformLocation(prog, 'u_mode')

  const ox = origin.x / w
  const oy = 1 - origin.y / h

  document.body.appendChild(canvas)

  function draw(t){
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(uRes, canvas.width, canvas.height)
    gl.uniform2f(uOrigin, ox, oy)
    gl.uniform1f(uProgress, t)
    gl.uniform1f(uMode, mode === 'reveal' ? 1.0 : 0.0)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  draw(0)
  if(mode === 'reveal'){
    document.documentElement.classList.remove('ink-reveal')
    clearTimeout(window.__inkFallback)
  }

  const dur = mode === 'cover' ? 920 : 880
  const start = performance.now()
  let frame = 0
  let finished = false

  function finish(){
    if(finished) return
    finished = true
    cancelAnimationFrame(frame)
    clearTimeout(safety)
    gl.deleteBuffer(buf)
    gl.deleteProgram(prog)
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    if(mode === 'reveal') canvas.remove()
    onDone?.()
  }

  function tick(now){
    const t = Math.min(1, (now - start) / dur)
    draw(t)
    if(t < 1) frame = requestAnimationFrame(tick)
    else finish()
  }

  const safety = setTimeout(finish, dur + 380)
  frame = requestAnimationFrame(tick)
  return finish
}

function play(origin, mode, onDone){
  const glRun = playWebGL(origin, mode, onDone)
  if(glRun) return glRun
  // Graceful fallback if WebGL is unavailable
  if(mode === 'reveal') document.documentElement.classList.remove('ink-reveal')
  onDone?.()
  return () => {}
}

function readOrigin(){
  let x = 0.5
  let y = 0.48
  try{
    const sx = Number(sessionStorage.getItem('ink-x'))
    const sy = Number(sessionStorage.getItem('ink-y'))
    if(Number.isFinite(sx)) x = Math.min(1, Math.max(0, sx))
    if(Number.isFinite(sy)) y = Math.min(1, Math.max(0, sy))
    sessionStorage.removeItem('ink-reveal')
    sessionStorage.removeItem('ink-x')
    sessionStorage.removeItem('ink-y')
  }catch{}
  return {x: x * window.innerWidth, y: y * window.innerHeight}
}

function remember(origin){
  try{
    sessionStorage.setItem('ink-reveal', '1')
    sessionStorage.setItem('ink-x', (origin.x / Math.max(1, window.innerWidth)).toFixed(4))
    sessionStorage.setItem('ink-y', (origin.y / Math.max(1, window.innerHeight)).toFixed(4))
  }catch{}
}

export function useInkTransition(){
  useEffect(() => {
    if(!revealStarted && document.documentElement.classList.contains('ink-reveal') && !prefersReducedMotion()){
      revealStarted = true
      play(readOrigin(), 'reveal')
    }

    function onClick(e){
      if(covering || prefersReducedMotion()) return
      if(e.defaultPrevented || e.button !== 0) return
      if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = e.target?.closest?.('a[href]')
      if(!a || a.hasAttribute('download')) return
      if(a.target && a.target !== '_self') return
      let url
      try{ url = new URL(a.href, location.href) }catch{ return }
      if(url.origin !== location.origin) return
      if(!isHomeAboutSwap(location.pathname, url.pathname)) return
      e.preventDefault()
      const rect = a.getBoundingClientRect()
      const origin = (e.clientX === 0 && e.clientY === 0)
        ? {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2}
        : {x: e.clientX, y: e.clientY}
      covering = true
      remember(origin)
      play(origin, 'cover', () => location.assign(url.href))
    }

    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
}
