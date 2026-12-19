import {useEffect, useRef} from 'react'

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

// High-impact Liquid Chrome Caustics + Volumetric Studio God Rays + Interactive Mouse Ripple
const FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform vec2 u_vel;
uniform float u_time;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(2.1, 7.4);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 uv = v_uv;
  vec2 p = (uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;

  float t = u_time * 0.24;

  // Interactive liquid mercury ripple around cursor
  float md = length(p - m);
  float wave = sin(md * 18.0 - u_time * 4.2) * exp(-md * 3.2) * (0.045 + length(u_vel) * 0.35);
  vec2 dir = (p - m) / max(md, 0.001);
  vec2 warped = p + dir * wave;

  // Domain-warped liquid chrome silk ridges
  vec2 q = vec2(
    fbm(warped * 1.65 + vec2(t * 0.8, -t * 0.5)),
    fbm(warped * 1.65 + vec2(-t * 0.6 + 5.2, t * 0.7 + 1.3))
  );
  vec2 r = vec2(
    fbm(warped * 2.2 + 2.4 * q + vec2(1.7, 9.2) + t * 0.35),
    fbm(warped * 2.2 + 2.4 * q + vec2(8.3, 2.8) - t * 0.30)
  );
  float f = fbm(warped * 2.4 + 2.1 * r);

  // Sharp specular liquid-metal caustics
  float ridge = 1.0 - abs(f * 2.0 - 1.0);
  float chrome = pow(clamp(ridge, 0.0, 1.0), 3.4);
  float specular = pow(clamp(f * 1.35 - 0.22, 0.0, 1.0), 4.2);

  // Diagonal volumetric studio light beams sweeping behind portrait
  vec2 beamSpace = vec2(p.x * 0.75 + p.y * 0.55, p.y - p.x * 0.3);
  float beam1 = exp(-pow((beamSpace.x - 0.26 - sin(t * 0.7) * 0.08) * 3.2, 2.0));
  float beam2 = exp(-pow((beamSpace.x + 0.32 + cos(t * 0.5) * 0.07) * 4.5, 2.0)) * 0.65;
  float beamTex = 0.55 + 0.45 * fbm(vec2(beamSpace.x * 5.0 + t * 0.4, beamSpace.y * 1.2));
  float beams = (beam1 + beam2) * beamTex * smoothstep(-0.6, 0.7, uv.y);

  // Key studio halo softly anchored behind the B&W portrait on the right
  vec2 haloPos = vec2(0.74, 0.53);
  vec2 dHalo = (uv - haloPos) * vec2(aspect.x * 0.74, 1.0);
  float halo = exp(-dot(dHalo, dHalo) * 2.8);

  // Balanced interactive cursor sheen (luminous silver without glaring white blowout)
  float cursorFlare = exp(-md * md * 5.6) * 0.56;

  // Balanced studio silver-charcoal palette (luminous silk folds, restrained cool tint)
  vec3 obsidian = vec3(0.034, 0.038, 0.045);
  vec3 charcoal = vec3(0.132, 0.145, 0.168);
  vec3 slate    = vec3(0.38, 0.42, 0.48);
  vec3 mist     = vec3(0.70, 0.74, 0.80);

  vec3 col = obsidian;
  col = mix(col, charcoal, clamp(f * 0.72 + halo * 0.42, 0.0, 1.0));
  col += slate * (chrome * 0.30 + beams * 0.21 + halo * 0.28);
  col += mist * (specular * (0.20 + halo * 0.25) + cursorFlare * (0.22 + chrome * 0.38) + beams * chrome * 0.16);

  // Multi-layer floating studio dust & silver micro-sparks
  vec2 grid = floor(uv * vec2(85.0, 50.0));
  vec2 cell = fract(uv * vec2(85.0, 50.0)) - 0.5;
  float h = hash(grid);
  if (h > 0.962) {
    float twinkle = 0.45 + 0.55 * sin(u_time * (2.0 + h * 5.0) + h * 40.0);
    float spark = exp(-dot(cell, cell) * 52.0) * twinkle * (0.35 + halo * 0.62);
    col += mist * spark * 0.66;
  }

  // Secondary slow-drifting bokeh ash layer
  vec2 driftUv = uv + vec2(sin(u_time * 0.05) * 0.03, -u_time * 0.012);
  vec2 grid2 = floor(driftUv * vec2(44.0, 28.0));
  vec2 cell2 = fract(driftUv * vec2(44.0, 28.0)) - 0.5;
  float h2 = hash(grid2 + 19.7);
  if (h2 > 0.968) {
    float tw2 = 0.5 + 0.5 * sin(u_time * (1.2 + h2 * 3.0) + h2 * 25.0);
    float bokeh = exp(-dot(cell2, cell2) * 18.0) * tw2 * 0.32;
    col += mist * bokeh;
  }

  // Gentle left-side shadow contrast so silver hero typography stays crisp
  float leftDepth = 0.74 + 0.26 * smoothstep(0.02, 0.52, uv.x);
  col *= leftDepth;

  // Soft highlight shoulder to prevent harsh white blowout
  col = col / (1.0 + col * 0.28);

  // Fine cinema film grain
  float grain = (hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * 0.026;
  col += grain;

  // Seamless blend into #090a0c at bottom edge
  float vig = smoothstep(0.0, 0.24, uv.y);
  col = mix(vec3(0.032, 0.034, 0.038), col, vig);

  gl_FragColor = vec4(col, 1.0);
}
`

export default function LiquidShader(){
  const canvasRef = useRef(null)

  useEffect(()=>{
    const canvas = canvasRef.current
    if(!canvas) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    if(reduced.matches) return

    const gl = canvas.getContext('webgl', {alpha: false, antialias: false, powerPreference: 'high-performance'})
    if(!gl) return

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
    if(!vs || !fs) return

    const prog = gl.createProgram()
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW)
    const pos = gl.getAttribLocation(prog, 'a_pos')
    gl.enableVertexAttribArray(pos)
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0)

    const uRes = gl.getUniformLocation(prog, 'u_res')
    const uMouse = gl.getUniformLocation(prog, 'u_mouse')
    const uVel = gl.getUniformLocation(prog, 'u_vel')
    const uTime = gl.getUniformLocation(prog, 'u_time')

    const mouse = {tx: 0.68, ty: 0.54, x: 0.68, y: 0.54, vx: 0, vy: 0}
    let visible = true
    let raf = 0
    const start = performance.now()

    function resize(){
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr))
      if(canvas.width !== w || canvas.height !== h){
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
    }

    function onMove(e){
      const rect = canvas.getBoundingClientRect()
      if(!rect.width || !rect.height) return
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
      const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height))
      mouse.vx = (nx - mouse.tx) * 2.5
      mouse.vy = (ny - mouse.ty) * 2.5
      mouse.tx = nx
      mouse.ty = ny
    }

    function render(now){
      raf = 0
      if(!visible || reduced.matches) return
      resize()
      mouse.x += (mouse.tx - mouse.x) * 0.08
      mouse.y += (mouse.ty - mouse.y) * 0.08
      mouse.vx *= 0.90
      mouse.vy *= 0.90
      gl.uniform2f(uRes, canvas.width, canvas.height)
      gl.uniform2f(uMouse, mouse.x, mouse.y)
      gl.uniform2f(uVel, mouse.vx, mouse.vy)
      gl.uniform1f(uTime, (now - start) * 0.001)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
      raf = requestAnimationFrame(render)
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if(visible && !raf) raf = requestAnimationFrame(render)
    }, {threshold: 0.01})
    io.observe(canvas)

    window.addEventListener('pointermove', onMove, {passive: true})
    window.addEventListener('resize', resize)
    resize()
    raf = requestAnimationFrame(render)

    return ()=>{
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', resize)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [])

  return <canvas className="liquidShader" ref={canvasRef} aria-hidden="true"/>
}
