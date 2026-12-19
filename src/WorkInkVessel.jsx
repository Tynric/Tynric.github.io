import {useEffect, useRef} from 'react'
import * as THREE from 'three'

// === 1. Real-Time Ping-Pong FBO Sumi-e Ink Advection, Curl Turbulence & Vorticity Confinement ===
// High-precision HalfFloat (with automatic UnsignedByte fallback) 512x512 fluid feedback buffer:
//   R = dense sumi-e filament ink
//   G = diffused smoky mist & capillary wash
//   B = ion-excited silver scatter & caustic energy
//   A = vorticity / edge curl memory
const SIM_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const SIM_FRAG = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uTime;
uniform float uDt;
uniform float uDepth;
uniform float uScrollVel;
uniform vec2 uMouse;
uniform vec2 uMouseVel;
uniform vec4 uIon0;   // xy: uv, z: energy, w: burst
uniform vec4 uIon1;   // xy: uv, z: energy, w: burst
uniform vec4 uIon2;   // xy: uv, z: energy, w: burst
uniform vec4 uDrop;   // xy: click uv, z: strength, w: radius
uniform float uInit;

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

// 3-octave FBM for rich multi-scale ink filaments
float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.56;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(3.7, 1.9);
    a *= 0.48;
  }
  return v;
}

// Divergence-free 2D curl noise for authentic Kelvin-Helmholtz ink tendrils
vec2 curlVel(vec2 p) {
  float e = 0.032;
  float n1 = fbm3(p + vec2(0.0, e));
  float n2 = fbm3(p - vec2(0.0, e));
  float n3 = fbm3(p + vec2(e, 0.0));
  float n4 = fbm3(p - vec2(e, 0.0));
  return vec2((n1 - n2), -(n3 - n4)) / (2.0 * e);
}

void applyIonField(vec2 uv, vec4 ion, inout vec2 vel, inout float addDense, inout float addMist, inout float addGlow) {
  if (ion.z <= 0.005 && ion.w <= 0.005) return;
  vec2 diff = uv - ion.xy;
  float d = length(diff);
  float infl = exp(-d * d * 34.0) * (ion.z + ion.w * 0.7);
  vec2 dir = diff / max(d, 0.001);
  vec2 tang = vec2(-dir.y, dir.x);

  // Subtle thermal swirl + radial wake on focus/click burst
  vel += (tang * 0.0048 + dir * (0.0018 + ion.w * 0.015)) * infl;

  // Delicate feathered ink ring around the ion
  float ring = exp(-pow((d - 0.078 - ion.w * 0.035) * 24.0, 2.0)) * (ion.z * 0.042 + ion.w * 0.24);
  addDense += ring * 0.85;
  addMist  += ring * 0.95;
  addGlow  += exp(-d * d * 54.0) * (ion.z * 0.055 + ion.w * 0.30);
}

void main() {
  if (uInit > 0.5) {
    // Organic initial ink plume descending from top meniscus
    float dx = abs(vUv.x - 0.5);
    float plume = exp(-dx * dx * 15.0) * smoothstep(0.18, 0.96, vUv.y);
    float n = fbm3(vUv * 5.2 + vec2(1.4, 2.8));
    float tendrils = smoothstep(0.26, 0.82, n) * plume;
    gl_FragColor = vec4(tendrils * 0.92, plume * (0.45 + n * 0.4), tendrils * 0.14, 1.0);
    return;
  }

  vec2 uv = vUv;
  float dtScale = clamp(uDt * 60.0, 0.4, 1.8);

  // 1. Multi-scale curl eddies coupled to scroll depth
  vec2 flowCoord = vec2(uv.x * 3.1, uv.y * 3.1 - uDepth * 2.6 + uTime * 0.065);
  vec2 fineCoord = vec2(uv.x * 6.8 + uTime * 0.04, uv.y * 6.8 - uDepth * 4.2);
  vec2 vel = curlVel(flowCoord) * 0.0025 + curlVel(fineCoord) * 0.0010;

  // Hydrodynamic sink + scroll-driven convective drag
  float sVel = clamp(uScrollVel, -1.8, 1.8);
  vel.y -= 0.0011 + sVel * 0.0068;

  // Glass cylinder wall recirculation (downward center flow creates gentle upward edge eddies)
  float edgeDist = abs(uv.x - 0.5);
  float nearWall = smoothstep(0.30, 0.49, edgeDist);
  vel.x += (0.5 - uv.x) * nearWall * 0.0065;
  vel.y += nearWall * abs(sVel) * 0.0024;

  // 2. Local vorticity confinement from previous ink density gradient
  float dL = texture2D(uPrev, uv - vec2(uTexel.x * 2.0, 0.0)).r;
  float dR = texture2D(uPrev, uv + vec2(uTexel.x * 2.0, 0.0)).r;
  float dD = texture2D(uPrev, uv - vec2(0.0, uTexel.y * 2.0)).r;
  float dU = texture2D(uPrev, uv + vec2(0.0, uTexel.y * 2.0)).r;
  vec2 grad = vec2(dR - dL, dU - dD);
  vec2 vortDir = vec2(-grad.y, grad.x);
  vel += vortDir * 0.0028;

  // 3. Mouse glass-rod stirring vortex
  vec2 mDiff = uv - uMouse;
  float md = length(mDiff);
  float mInfl = exp(-md * md * 58.0);
  vec2 mTang = vec2(-mDiff.y, mDiff.x) / max(md, 0.001);
  vel += (uMouseVel * 0.16 + mTang * 0.0046) * mInfl;

  // 4. Multi-Ion fluid coupling (active + neighbors)
  float addDense = 0.0;
  float addMist  = 0.0;
  float addGlow  = 0.0;
  applyIonField(uv, uIon0, vel, addDense, addMist, addGlow);
  applyIonField(uv, uIon1, vel, addDense, addMist, addGlow);
  applyIonField(uv, uIon2, vel, addDense, addMist, addGlow);

  // 5. Interactive click ink-drop bloom
  if (uDrop.z > 0.005) {
    vec2 kDiff = uv - uDrop.xy;
    float kd = length(kDiff);
    float rad = max(0.025, uDrop.w);
    float dropCore = exp(-kd * kd / (rad * rad));
    float dropRing = exp(-pow((kd - rad * 1.45) / (rad * 0.55), 2.0));
    vec2 kDir = kDiff / max(kd, 0.001);
    vec2 kTang = vec2(-kDir.y, kDir.x);
    vel += (kDir * 0.011 + kTang * 0.0065) * dropCore * uDrop.z;
    addDense += (dropCore * 0.42 + dropRing * 0.28) * uDrop.z;
    addMist  += (dropCore * 0.52 + dropRing * 0.35) * uDrop.z;
    addGlow  += dropRing * 0.36 * uDrop.z;
  }

  // Semi-Lagrangian advection + anisotropic 5-tap capillary diffusion
  vec2 prevUv = clamp(uv - vel * dtScale, vec2(0.002), vec2(0.998));
  vec4 c0 = texture2D(uPrev, prevUv);
  vec4 c1 = texture2D(uPrev, prevUv + vec2(uTexel.x, 0.0));
  vec4 c2 = texture2D(uPrev, prevUv - vec2(uTexel.x, 0.0));
  vec4 c3 = texture2D(uPrev, prevUv + vec2(0.0, uTexel.y));
  vec4 c4 = texture2D(uPrev, prevUv - vec2(0.0, uTexel.y));

  // Keep R (dense filaments) crisper while G (mist) diffuses wider
  float denseAdv = c0.r * 0.72 + (c1.r + c2.r + c3.r + c4.r) * 0.07;
  float mistAdv  = c0.g * 0.52 + (c1.g + c2.g + c3.g + c4.g) * 0.12;
  float glowAdv  = c0.b * 0.58 + (c1.b + c2.b + c3.b + c4.b) * 0.105;

  // Smooth exponential dissipation (silky with HalfFloat, zero abrupt snapping)
  float dense = denseAdv * pow(0.988, dtScale);
  float mist  = max(mistAdv * pow(0.992, dtScale), dense * 0.56);
  float glow  = glowAdv * pow(0.955, dtScale);

  // 6. Top meniscus ink drop injectors (intensify naturally on scroll)
  float scrollDrive = 0.55 + min(1.4, abs(sVel) * 1.1);
  float e1x = 0.50 + sin(uTime * 0.37 + uDepth * 3.1) * 0.13;
  float e2x = 0.50 - cos(uTime * 0.27 - uDepth * 2.4) * 0.21;
  float drop1 = exp(-dot(uv - vec2(e1x, 0.965), uv - vec2(e1x, 0.965)) * 240.0);
  float drop2 = exp(-dot(uv - vec2(e2x, 0.935), uv - vec2(e2x, 0.935)) * 280.0) * (0.4 + abs(sVel) * 0.75);
  float bottomFeed = exp(-dot(uv - vec2(e1x, 0.035), uv - vec2(e1x, 0.035)) * 200.0) * max(0.0, -sVel) * 0.85;

  float pulse = 0.72 + 0.28 * sin(uTime * 1.9 + uv.x * 8.0);
  float inject = (drop1 * 0.14 + drop2 * 0.11 + bottomFeed * 0.16) * scrollDrive * pulse;
  addDense += inject;
  addMist  += inject * 0.72;

  // Mouse stir sheds subtle wispy silver-ash trail
  float mSpeed = clamp(length(uMouseVel) * 15.0, 0.0, 1.0);
  addMist += mInfl * mSpeed * 0.14;
  addGlow += mInfl * mSpeed * 0.11;

  dense = clamp(dense + addDense, 0.0, 1.0);
  mist  = clamp(mist  + addMist,  0.0, 1.0);
  glow  = clamp(glow  + addGlow,  0.0, 1.0);

  gl_FragColor = vec4(dense, mist, glow, 1.0);
}
`

// === 2. Volumetric Monochrome Sumi-e Ink & Optical Glass Vessel Display Shader ===
const DISPLAY_FRAG = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uInk;
uniform vec2 uTexel;
uniform vec2 uRes;
uniform float uTime;
uniform float uDepth;
uniform float uScrollVel;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = vUv;

  // Subtle cylindrical glass refraction near vessel edges
  float wallBend = pow(abs(uv.x - 0.5) * 2.0, 3.0) * 0.012;
  vec2 sampleUv = vec2(clamp(uv.x - sign(uv.x - 0.5) * wallBend, 0.002, 0.998), uv.y);

  vec4 ink = texture2D(uInk, sampleUv);

  // Multi-tap spatial normal from ink density for sculptural 3D billowing clouds
  float rL = texture2D(uInk, sampleUv - vec2(uTexel.x * 2.5, 0.0)).r;
  float rR = texture2D(uInk, sampleUv + vec2(uTexel.x * 2.5, 0.0)).r;
  float rD = texture2D(uInk, sampleUv - vec2(0.0, uTexel.y * 2.5)).r;
  float rU = texture2D(uInk, sampleUv + vec2(0.0, uTexel.y * 2.5)).r;
  vec3 N = normalize(vec3((rL - rR) * 4.4, (rD - rU) * 4.4, 0.48));

  // Studio top-key light + opposing cool rim light
  vec3 L1 = normalize(vec3(0.22, 0.86, 0.46));
  vec3 L2 = normalize(vec3(-0.78, 0.22, 0.58));
  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float rim   = pow(1.0 - max(N.z, 0.0), 2.35);

  // Crisp edge-filament highlight where dense ink meets clear liquid
  float edgeCurl = clamp(length(vec2(rR - rL, rU - rD)) * 3.6, 0.0, 1.0);

  // Volumetric underwater caustic light shafts shifting with depth
  float s1 = exp(-pow((uv.x - 0.34 - sin(uTime * 0.16 + uDepth * 1.4) * 0.05) * 5.0, 2.0));
  float s2 = exp(-pow((uv.x - 0.66 + cos(uTime * 0.13 - uDepth * 1.2) * 0.05) * 5.6, 2.0)) * 0.72;
  float s3 = exp(-pow((uv.x - 0.50 + sin(uTime * 0.21) * 0.08) * 8.5, 2.0)) * 0.38;
  float caustics = (s1 + s2 + s3) * smoothstep(0.10, 0.96, uv.y) * (1.0 - ink.r * 0.52) * 0.058;

  // Strictly Monochrome Sumi-e Liquid Palette (deep obsidian -> sumi ink -> silver smoke -> ash rim)
  vec3 abyss  = vec3(0.017, 0.018, 0.020);
  vec3 sumi   = vec3(0.064, 0.067, 0.072);
  vec3 smoke  = vec3(0.175, 0.180, 0.190);
  vec3 rimAsh = vec3(0.385, 0.395, 0.412);
  vec3 silver = vec3(0.68, 0.70, 0.74);

  vec3 col = mix(abyss, sumi, clamp(ink.g * 0.96, 0.0, 1.0));
  float foldLight = (diff1 * 0.70 + diff2 * 0.30) * smoothstep(0.05, 0.70, ink.r);
  col = mix(col, smoke, clamp(foldLight * 0.88 + ink.r * 0.22, 0.0, 0.92));
  col += rimAsh * (rim * smoothstep(0.06, 0.52, ink.r) * 0.44 + edgeCurl * 0.18 + caustics);
  col += silver * (ink.b * 0.34);

  // Cylindrical Glass Vessel Optical Walls (outer specular + inner caustic reflection)
  float wallL = exp(-pow((uv.x - 0.026) * 44.0, 2.0));
  float wallR = exp(-pow((uv.x - 0.974) * 44.0, 2.0));
  float wallInner = exp(-pow((uv.x - 0.048) * 24.0, 2.0)) + exp(-pow((uv.x - 0.952) * 24.0, 2.0));
  float glassSheen = (wallL + wallR) * 0.17 + wallInner * (0.036 + ink.g * 0.05);
  col += vec3(0.45, 0.46, 0.49) * glassSheen;

  // Liquid surface meniscus ripple at top of vessel
  float meniscusY = 0.966 + sin(uv.x * 11.0 + uTime * 1.1) * 0.004 + clamp(uScrollVel, -1.0, 1.0) * 0.008;
  float meniscus = exp(-pow((uv.y - meniscusY) * 34.0, 2.0)) * (1.0 - smoothstep(0.0, 0.22, uDepth));
  col += vec3(0.44, 0.46, 0.50) * meniscus * 0.42;

  // Subtle architectural glass rim framing
  float frameMask = smoothstep(0.0, 0.042, uv.x) * smoothstep(0.0, 0.042, 1.0 - uv.x);
  col = mix(vec3(0.011, 0.012, 0.014), col, 0.30 + 0.70 * frameMask);

  // Ultra-fine monochrome cinema grain to eliminate any 8-bit display banding
  float grain = (hash(gl_FragCoord.xy + fract(uTime) * 73.0) - 0.5) * 0.016;
  col += grain;

  gl_FragColor = vec4(col, 1.0);
}
`

// === 3. High-Density 3D Particle Emblem Ion Shader (with Interactive 3D Cursor Repulsion & Shockwave) ===
const ION_PARTICLE_VERT = `
attribute vec3 aScatter;
attribute vec3 aSeed;

uniform float uTime;
uniform float uFocus;
uniform float uHover;
uniform float uDpr;
uniform float uScrollVel;
uniform vec3 uCursorLocal;
uniform float uCursorActive;
uniform float uBurst;

varying float vAlpha;
varying float vEnergy;
varying float vSeed;
varying float vDepthFade;

void main() {
  // Staggered condensation: particles spiral in from liquid ink dust into crisp glyph form
  float delay = aSeed.x * 0.28;
  float localT = clamp((uFocus - delay) / (1.0 - 0.28), 0.0, 1.0);
  float e = localT * localT * localT * (localT * (localT * 6.0 - 15.0) + 10.0);

  // Fluid spiral vortex during condensation/dispersion
  float swirl = (1.0 - e) * (1.65 + aSeed.y * 1.35);
  float cs = cos(swirl);
  float sn = sin(swirl);
  vec3 scattered = aScatter;
  scattered.xz = mat2(cs, -sn, sn, cs) * scattered.xz;
  scattered.y += clamp(uScrollVel, -1.5, 1.5) * (1.0 - e) * 0.48;

  vec3 pos = mix(scattered, position, e);

  // Living underwater Brownian breath + traveling fluid wave across the glyph
  float ph = aSeed.y * 6.28318 + aSeed.x * 4.5;
  float breath = mix(0.072, 0.018, e) * (1.0 + uHover * 0.65);
  float wave = sin(position.y * 3.6 - uTime * 1.9 + position.x * 2.1) * 0.025 * e;
  pos += vec3(
    sin(uTime * 1.3 + ph) * breath + wave,
    cos(uTime * 1.08 + ph * 1.15) * breath,
    sin(uTime * 0.94 - ph) * breath + cos(position.x * 3.2 + uTime * 1.6) * 0.020 * e
  );

  // Interactive 3D ferrofluid-like cursor repulsion + tangential swirl when pointer nears ion
  float cursorEnergy = 0.0;
  if (uCursorActive > 0.01 && e > 0.15) {
    vec3 toP = pos - uCursorLocal;
    float cd = length(toP);
    float radius = 0.92;
    if (cd < radius) {
      float force = pow(1.0 - cd / radius, 2.0) * uCursorActive * e;
      vec3 pushDir = toP / max(cd, 0.001);
      vec3 swirlDir = normalize(vec3(-pushDir.y, pushDir.x, pushDir.z * 0.35 + 0.15));
      pos += (pushDir * 0.28 + swirlDir * 0.18) * force;
      cursorEnergy = force;
    }
  }

  // Click / focus radial energy shockwave ripple through the glyph
  float burstWave = 0.0;
  if (uBurst > 0.01) {
    float rDist = length(position.xy);
    float waveFront = (1.0 - uBurst) * 1.65;
    float ring = exp(-pow((rDist - waveFront) * 4.2, 2.0)) * uBurst;
    pos += normalize(position + vec3(0.0001)) * ring * 0.22;
    burstWave = ring;
  }

  // Gentle hover breathing scale
  pos *= 1.0 + uHover * 0.075;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float dist = max(1.0, -mvPos.z);
  float baseSize = mix(1.45, 2.45 + aSeed.z * 2.15, e);
  gl_PointSize = clamp((baseSize * 11.4 / dist) * uDpr * (1.0 + uHover * 0.16 + cursorEnergy * 0.35 + burstWave * 0.45), 1.6, 14.0);

  vAlpha = mix(0.09, 0.96, e) * smoothstep(0.02, 0.18, uFocus);
  vEnergy = clamp((1.0 - e) * 0.28 + uHover * 0.48 + cursorEnergy * 0.85 + burstWave * 0.95 + aSeed.z * 0.26, 0.0, 1.0);
  vSeed = aSeed.y;
  vDepthFade = clamp(1.15 - dist * 0.045, 0.45, 1.0);
}
`

const ION_PARTICLE_FRAG = `
precision highp float;
uniform float uTime;

varying float vAlpha;
varying float vEnergy;
varying float vSeed;
varying float vDepthFade;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  // Crisp glowing silver core + soft bokeh halo
  float core = exp(-d * d * 24.0);
  float halo = exp(-d * d * 6.2) * 0.44;
  float twinkle = 0.86 + 0.14 * sin(uTime * 2.8 + vSeed * 21.0);

  vec3 ash    = vec3(0.68, 0.70, 0.74);
  vec3 silver = vec3(0.98, 0.99, 1.00);
  vec3 col = mix(ash, silver, clamp(core * 0.72 + vEnergy * 0.46, 0.0, 1.0)) * twinkle;

  gl_FragColor = vec4(col, (core + halo) * vAlpha * vDepthFade * 0.95);
}
`

// === 4. Fluid-Advected 3D Ambient Ink-Ash & Silver Bokeh Particle Shader ===
const AMBIENT_VERT = `
attribute vec3 aRand;
uniform float uTime;
uniform float uDepth;
uniform float uScrollVel;
uniform float uDpr;
uniform vec2 uMouse;

varying float vAlpha;
varying float vSpark;

void main() {
  vec3 pos = position;
  float ph = aRand.x * 6.28318;
  float spd = 0.28 + aRand.y * 0.52;

  // Organic 3D curl-like underwater drift
  pos.x += sin(uTime * spd + ph + pos.y * 0.45) * (0.28 + aRand.z * 0.24);
  pos.y += cos(uTime * spd * 0.72 + ph) * 0.22 - clamp(uScrollVel, -1.6, 1.6) * (0.35 + aRand.z * 0.45);
  pos.z += sin(uTime * spd * 0.85 - ph) * 0.30;

  // Gentle mouse parallax push
  pos.x += (uMouse.x - 0.5) * 0.45 * (aRand.z - 0.5);
  pos.y += (uMouse.y - 0.5) * 0.32 * (aRand.z - 0.5);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float dist = max(1.0, -mvPos.z);
  float size = 0.75 + aRand.z * 1.85;
  gl_PointSize = clamp((size * 11.2 / dist) * uDpr, 1.3, 8.0);

  float twinkle = 0.65 + 0.35 * sin(uTime * (1.4 + aRand.y * 2.2) + ph * 3.0);
  vAlpha = clamp(1.08 - dist * 0.068, 0.06, 0.46) * twinkle;
  vSpark = aRand.z;
}
`

const AMBIENT_FRAG = `
precision mediump float;
varying float vAlpha;
varying float vSpark;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float soft = exp(-d * d * mix(11.0, 22.0, vSpark));
  vec3 col = mix(vec3(0.62, 0.64, 0.68), vec3(0.92, 0.94, 0.98), vSpark);
  gl_FragColor = vec4(col, soft * vAlpha);
}
`

// === 5. Particle-Composed Orbital Ring Shader ===
const ORBIT_VERT = `
attribute float aPhase;
uniform float uTime;
uniform float uFocus;
uniform float uHover;
uniform float uDpr;

varying float vAlpha;
varying float vGlow;

void main() {
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  float dist = max(1.0, -mvPos.z);

  // Traveling energy pulses around the orbital ring
  float pulse = pow(0.5 + 0.5 * sin(aPhase * 6.28318 * 2.0 - uTime * (2.2 + uHover * 2.6)), 3.0);
  float sz = (1.1 + pulse * 1.9 + uHover * 0.5) * (9.5 / dist) * uDpr;
  gl_PointSize = clamp(sz, 1.2, 7.5);

  vAlpha = uFocus * (0.14 + pulse * 0.52 + uHover * 0.25);
  vGlow = pulse;
}
`

const ORBIT_FRAG = `
precision mediump float;
varying float vAlpha;
varying float vGlow;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float c = exp(-d * d * 20.0);
  vec3 col = mix(vec3(0.72, 0.74, 0.78), vec3(0.98, 0.99, 1.0), vGlow);
  gl_FragColor = vec4(col, c * vAlpha);
}
`

// === 6. Click Shockwave 3D Burst Particle Shader ===
const BURST_VERT = `
attribute vec3 aDir;
attribute float aSeed;

uniform float uProgress;
uniform float uDpr;

varying float vAlpha;

void main() {
  float t = clamp(uProgress, 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - t, 3.0);
  float speed = 0.75 + aSeed * 1.45;
  vec3 pos = position + aDir * ease * speed;
  pos.y -= t * t * 0.22;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;
  float dist = max(1.0, -mvPos.z);

  float fade = (1.0 - t) * smoothstep(0.0, 0.08, t);
  gl_PointSize = clamp((2.6 * (1.0 - t * 0.5) * 11.0 / dist) * uDpr, 1.2, 9.0);
  vAlpha = fade * (0.55 + aSeed * 0.45);
}
`

const BURST_FRAG = `
precision mediump float;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float core = exp(-d * d * 22.0);
  gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), core * vAlpha);
}
`

// === 7. Pure Monochrome Icon Glyph Particle Sampler ===
const POINTS_PER_ION = 2350
const SAMPLE_SIZE = 196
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

      // Pass 1: isolate pure bright glyph strokes (strip colorful background slabs)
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

      // Pass 2 fallback: high-contrast luminance sampling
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
      const scale = 1.94 / span

      const rand = mulberry32(src.split('').reduce((s, ch) => s * 31 + ch.charCodeAt(0), 17))
      const samples = new Array(POINTS_PER_ION)
      for(let i = 0; i < POINTS_PER_ION; i++){
        const p = pts[Math.floor(rand() * pts.length)]
        const nx = (p[0] - cx) * scale + (rand() - 0.5) * 0.012
        const ny = -(p[1] - cy) * scale + (rand() - 0.5) * 0.012
        const nz = (rand() - 0.5) * 0.22 + (p[2] - 0.78) * 0.16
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

function makeOrbitPointsGeometry(radius, count){
  const pos = new Float32Array(count * 3)
  const phase = new Float32Array(count)
  for(let i = 0; i < count; i++){
    const a = (i / count) * Math.PI * 2
    pos[i * 3] = Math.cos(a) * radius
    pos[i * 3 + 1] = Math.sin(a) * radius
    pos[i * 3 + 2] = 0
    phase[i] = i / count
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  return geo
}

export default function WorkInkVessel({
  projects,
  sectionRef,
  labelRefs,
  hoveredLabelRef,
  vesselPulseRef,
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

    // 1. High-Precision Ping-Pong FBO Fluid Ink Simulation (512x512 HalfFloat with graceful fallback)
    const gl = renderer.getContext()
    const isWebGL2 = renderer.capabilities.isWebGL2
    const canHalfFloat = isWebGL2
      ? Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
      : Boolean(gl.getExtension('OES_texture_half_float') && gl.getExtension('OES_texture_half_float_linear'))

    const SIM_SIZE = canHalfFloat ? 512 : 384
    const rtOpts = {
      type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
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
      uIon0: {value: new THREE.Vector4(0.5, 0.5, 0, 0)},
      uIon1: {value: new THREE.Vector4(0.5, 0.5, 0, 0)},
      uIon2: {value: new THREE.Vector4(0.5, 0.5, 0, 0)},
      uDrop: {value: new THREE.Vector4(0.5, 0.5, 0, 0.06)},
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
      uDepth: {value: 0},
      uScrollVel: {value: 0}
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

    // 2. Shared Orbital & Hit Geometries
    const Y_STEP = 5.4
    const totalHeight = Math.max(0, projects.length - 1) * Y_STEP

    const orbitGeo1 = makeOrbitPointsGeometry(1.42, 128)
    const orbitGeo2 = makeOrbitPointsGeometry(1.74, 152)
    const electronGeo = new THREE.SphereGeometry(0.036, 10, 8)
    const hitGeo = new THREE.SphereGeometry(1.66, 12, 10)
    const hitMat = new THREE.MeshBasicMaterial({visible: false})

    // 3. Rich 3D Fluid-Advected Ambient Ink-Ash & Silver Bokeh Particles (580 motes)
    const microCount = 580
    const microPos = new Float32Array(microCount * 3)
    const microRand = new Float32Array(microCount * 3)
    for(let i = 0; i < microCount; i++){
      microPos[i * 3] = (Math.random() - 0.5) * 14.0
      microPos[i * 3 + 1] = 4.6 - Math.random() * (totalHeight + 10.5)
      microPos[i * 3 + 2] = (Math.random() - 0.5) * 6.4
      microRand[i * 3] = Math.random()
      microRand[i * 3 + 1] = Math.random()
      microRand[i * 3 + 2] = Math.random()
    }
    const microGeo = new THREE.BufferGeometry()
    microGeo.setAttribute('position', new THREE.BufferAttribute(microPos, 3))
    microGeo.setAttribute('aRand', new THREE.BufferAttribute(microRand, 3))
    const microMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: {value: 0},
        uDepth: {value: 0},
        uScrollVel: {value: 0},
        uDpr: {value: dpr},
        uMouse: {value: new THREE.Vector2(0.5, 0.5)}
      },
      vertexShader: AMBIENT_VERT,
      fragmentShader: AMBIENT_FRAG
    })
    const microField = new THREE.Points(microGeo, microMat)
    scene.add(microField)

    // 4. 3D Click Shockwave Particle Burst Pool (160 GPU particles)
    const BURST_COUNT = 160
    const burstPos = new Float32Array(BURST_COUNT * 3)
    const burstDir = new Float32Array(BURST_COUNT * 3)
    const burstSeed = new Float32Array(BURST_COUNT)
    for(let i = 0; i < BURST_COUNT; i++){
      const a = Math.random() * Math.PI * 2
      const b = Math.acos(2 * Math.random() - 1)
      burstDir[i * 3] = Math.sin(b) * Math.cos(a)
      burstDir[i * 3 + 1] = Math.sin(b) * Math.sin(a)
      burstDir[i * 3 + 2] = Math.cos(b) * 0.55
      burstSeed[i] = Math.random()
    }
    const burstGeo = new THREE.BufferGeometry()
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3))
    burstGeo.setAttribute('aDir', new THREE.BufferAttribute(burstDir, 3))
    burstGeo.setAttribute('aSeed', new THREE.BufferAttribute(burstSeed, 1))
    const burstMat = new THREE.ShaderMaterial({
      vertexShader: BURST_VERT,
      fragmentShader: BURST_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uProgress: {value: 1},
        uDpr: {value: dpr}
      }
    })
    const burstPoints = new THREE.Points(burstGeo, burstMat)
    burstPoints.frustumCulled = false
    burstPoints.visible = false
    scene.add(burstPoints)
    let burstAge = 2.0

    function trigger3DBurst(worldPos){
      const arr = burstGeo.attributes.position.array
      for(let i = 0; i < BURST_COUNT; i++){
        arr[i * 3] = worldPos.x
        arr[i * 3 + 1] = worldPos.y
        arr[i * 3 + 2] = worldPos.z
      }
      burstGeo.attributes.position.needsUpdate = true
      burstAge = 0
      burstPoints.visible = true
    }

    // 5. Create 8 Monochrome 3D Particle-Emblem Project Ions
    let disposed = false
    const hitTargets = []
    const ions = projects.map((item, i) => {
      const isLeft = i % 2 === 0
      const group = new THREE.Group()

      const baseX = isLeft ? -1.95 - (i % 3) * 0.16 : 1.95 + (i % 3) * 0.16
      const baseY = -i * Y_STEP
      const baseZ = isLeft ? 0.35 : -0.25
      group.position.set(baseX, baseY, baseZ)

      const rand = mulberry32(9001 + i * 313)
      const initPos = makeSphereFallback(400 + i * 71)
      const scatterPos = new Float32Array(POINTS_PER_ION * 3)
      const seeds = new Float32Array(POINTS_PER_ION * 3)
      for(let k = 0; k < POINTS_PER_ION; k++){
        const a = rand() * Math.PI * 2
        const b = Math.acos(2 * rand() - 1)
        const r = 1.65 + rand() * 2.15
        scatterPos[k * 3] = r * Math.sin(b) * Math.cos(a)
        scatterPos[k * 3 + 1] = r * Math.cos(b) * 0.88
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
          uScrollVel: {value: 0},
          uCursorLocal: {value: new THREE.Vector3(99, 99, 0)},
          uCursorActive: {value: 0},
          uBurst: {value: 0}
        }
      })

      const particleMesh = new THREE.Points(pGeo, pMat)
      particleMesh.frustumCulled = false
      group.add(particleMesh)

      // Asynchronously sample clean monochrome glyph strokes from each project icon
      loadEmblemPoints(item.icon, 400 + i * 71).then((glyphPts) => {
        if(disposed) return
        const posAttr = pGeo.attributes.position
        posAttr.array.set(glyphPts)
        posAttr.needsUpdate = true
      })

      // Particle-composed glowing ionic orbitals + valence spark
      const makeOrbit = (geo, radius, rot) => {
        const mat = new THREE.ShaderMaterial({
          vertexShader: ORBIT_VERT,
          fragmentShader: ORBIT_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uTime: {value: 0},
            uFocus: {value: 0},
            uHover: {value: 0},
            uDpr: {value: dpr}
          }
        })
        const grp = new THREE.Group()
        grp.add(new THREE.Points(geo, mat))
        const eMat = new THREE.MeshBasicMaterial({color: 0xf0f2f6, transparent: true, opacity: 0.85})
        const e = new THREE.Mesh(electronGeo, eMat)
        e.position.set(radius, 0, 0)
        grp.add(e)
        grp.rotation.set(rot[0], rot[1], rot[2])
        group.add(grp)
        return {grp, mat, eMat}
      }

      const o1 = makeOrbit(orbitGeo1, 1.42, [0.95 + i * 0.2, 0.35, i * 0.5])
      const o2 = makeOrbit(orbitGeo2, 1.74, [-0.82 + i * 0.18, -0.55, i * 0.35])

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
        burstVal: 0,
        lastHoverAt: 0,
        uvX: 0.5,
        uvY: 0.5,
        energy: 0
      }
    })

    // 6. Luminous Ionic Filament Curve + Traveling Signal Spark connecting the ions
    const bondPts = ions.map(ion => new THREE.Vector3(ion.baseX, ion.baseY, ion.baseZ))
    let bondGeo = null, bondMat = null, bondLine = null, bondCurve = null
    let pulseGeo = null, pulseMat = null, pulseSparks = null
    const PULSE_COUNT = 18
    if(bondPts.length > 1){
      bondCurve = new THREE.CatmullRomCurve3(bondPts)
      bondGeo = new THREE.BufferGeometry().setFromPoints(bondCurve.getPoints(projects.length * 28))
      bondMat = new THREE.LineBasicMaterial({
        color: 0x80848c,
        transparent: true,
        opacity: 0.14,
        depthWrite: false
      })
      bondLine = new THREE.Line(bondGeo, bondMat)
      scene.add(bondLine)

      const pArr = new Float32Array(PULSE_COUNT * 3)
      pulseGeo = new THREE.BufferGeometry()
      pulseGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3))
      pulseMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {uDpr: {value: dpr}},
        vertexShader: `
          uniform float uDpr;
          void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPos;
            gl_PointSize = clamp((18.0 / max(1.0, -mvPos.z)) * uDpr, 2.2, 6.5);
          }
        `,
        fragmentShader: `
          precision mediump float;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5) discard;
            float glow = exp(-d * d * 20.0);
            gl_FragColor = vec4(vec3(0.92, 0.94, 0.98), glow * 0.72);
          }
        `
      })
      pulseSparks = new THREE.Points(pulseGeo, pulseMat)
      scene.add(pulseSparks)
    }

    const scroll = {target: 0, current: 0, vel: 0}
    const mouse = {tx: 0.5, ty: 0.5, x: 0.5, y: 0.5, vx: 0, vy: 0, ndc: new THREE.Vector2(99, 99), inside: false}
    const raycaster = new THREE.Raycaster()
    const projVec = new THREE.Vector3()
    const rayPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
    const cursorWorld = new THREE.Vector3()
    const cursorLocal = new THREE.Vector3()
    const dropState = {x: 0.5, y: 0.5, strength: 0, radius: 0.05}

    let hoveredIdx = -1
    let lastHoveredIdx = -1
    let lastActiveIdx = -1
    let visible = true
    let raf = 0
    let lastNow = performance.now()
    const start = lastNow

    // Allow parent (Work.jsx) to trigger a fluid recoil ripple when opening/closing the detail window
    if(vesselPulseRef){
      vesselPulseRef.current = (idx, strength = 0.9) => {
        const target = ions[idx >= 0 ? idx : Math.max(0, lastActiveIdx)]
        if(target){
          target.burstVal = Math.max(target.burstVal, strength)
          dropState.x = target.uvX
          dropState.y = target.uvY
          dropState.strength = Math.max(dropState.strength, strength)
          dropState.radius = 0.048
          trigger3DBurst(target.group.position)
        }
      }
    }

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
      burstMat.uniforms.uDpr.value = nextDpr
      ions.forEach(ion => {
        ion.pMat.uniforms.uDpr.value = nextDpr
        ion.o1.mat.uniforms.uDpr.value = nextDpr
        ion.o2.mat.uniforms.uDpr.value = nextDpr
      })
      if(bondLine) bondLine.visible = w >= 820
      if(pulseSparks) pulseSparks.visible = w >= 820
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
      mouse.inside = true
    }

    function onPointerLeave(){
      mouse.ndc.set(99, 99)
      mouse.inside = false
      hoveredIdx = -1
      renderer.domElement.style.cursor = 'default'
    }

    function onClick(e){
      const rect = renderer.domElement.getBoundingClientRect()
      if(rect.width && rect.height){
        const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
        const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
        dropState.x = nx
        dropState.y = 1 - ny
        dropState.strength = 1.0
        dropState.radius = 0.045
      }

      if(hoveredIdx >= 0 && ions[hoveredIdx]){
        const ion = ions[hoveredIdx]
        ion.burstVal = 1.0
        trigger3DBurst(ion.group.position)
        onSelectRef.current?.(ion.item)
      } else {
        // Clicking empty ink liquid drops a physical 3D spark & ink plume at cursor plane
        raycaster.setFromCamera(mouse.ndc, camera)
        rayPlane.constant = 0
        if(raycaster.ray.intersectPlane(rayPlane, cursorWorld)){
          trigger3DBurst(cursorWorld)
        }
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

      // Smooth vertical descent inside the ink vessel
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
        if(hoveredIdx >= 0 && ions[hoveredIdx]){
          ions[hoveredIdx].burstVal = Math.max(ions[hoveredIdx].burstVal, 0.72)
        }
      }

      // Update ambient 3D particle field
      microMat.uniforms.uTime.value = t
      microMat.uniforms.uDepth.value = scroll.current
      microMat.uniforms.uScrollVel.value = scroll.vel
      microMat.uniforms.uMouse.value.set(mouse.x, mouse.y)

      // Update traveling energy sparks along the ionic filament curve
      if(bondCurve && pulseSparks && pulseSparks.visible){
        const arr = pulseGeo.attributes.position.array
        for(let i = 0; i < PULSE_COUNT; i++){
          const u = (t * 0.045 + i / PULSE_COUNT) % 1
          const pt = bondCurve.getPointAt(u)
          arr[i * 3] = pt.x
          arr[i * 3 + 1] = pt.y
          arr[i * 3 + 2] = pt.z
        }
        pulseGeo.attributes.position.needsUpdate = true
      }

      // Update 3D click burst shockwave
      if(burstAge < 1.0){
        burstAge += dt * 1.18
        burstMat.uniforms.uProgress.value = Math.min(1, burstAge)
        if(burstAge >= 1.0) burstPoints.visible = false
      }

      let bestIdx = 0
      let bestDist = Infinity

      ions.forEach((ion) => {
        const dy = ion.baseY - camY
        const absDy = Math.abs(dy)
        const rawFocus = THREE.MathUtils.clamp(1 - absDy / 3.95, 0, 1)
        const focus = rawFocus * rawFocus * (3 - 2 * rawFocus)

        // Generous 420ms hover grace bridge so moving from 3D ion to label card never flickers
        const directHover = (hoveredIdx === ion.index || hoveredLabelRef?.current === ion.index) && focus > 0.25
        if(directHover) ion.lastHoverAt = now
        const isRevealed = directHover || (focus > 0.25 && (now - ion.lastHoverAt) < 420)
        const isHov = directHover || isRevealed
        ion.hoverVal += ((isHov ? 1 : 0) - ion.hoverVal) * 0.13
        ion.burstVal *= 0.925
        if(ion.burstVal < 0.004) ion.burstVal = 0

        // Buoyant liquid suspension
        const targetX = isNarrow ? (ion.isLeft ? -0.95 : 0.95) : ion.baseX
        ion.group.position.x = targetX + Math.sin(t * 0.62 + ion.index * 1.4) * 0.12
        ion.group.position.y = ion.baseY + Math.cos(t * 0.52 + ion.index) * 0.11
        ion.group.position.z = ion.baseZ + focus * 0.82 + ion.hoverVal * 0.54

        const scale = (isNarrow ? 0.78 : 1.0) * (0.72 + focus * 0.28 + ion.hoverVal * 0.08)
        ion.group.scale.setScalar(scale)

        // Subtle 3D face-forward sway
        ion.particleMesh.rotation.y = Math.sin(t * 0.62 + ion.index * 1.2) * 0.22 + (mouse.x - 0.5) * 0.42
        ion.particleMesh.rotation.x = Math.cos(t * 0.48 + ion.index) * 0.10 - (mouse.y - 0.5) * 0.22

        // Compute cursor position in particleMesh local space for 3D particle repulsion/swirl
        if(mouse.inside && focus > 0.25){
          rayPlane.constant = -ion.group.position.z
          if(raycaster.ray.intersectPlane(rayPlane, cursorWorld)){
            ion.particleMesh.updateWorldMatrix(true, false)
            cursorLocal.copy(cursorWorld)
            ion.particleMesh.worldToLocal(cursorLocal)
            ion.pMat.uniforms.uCursorLocal.value.copy(cursorLocal)
            ion.pMat.uniforms.uCursorActive.value += (1 - ion.pMat.uniforms.uCursorActive.value) * 0.18
          }
        } else {
          ion.pMat.uniforms.uCursorActive.value *= 0.88
        }

        // Spin particle-composed ionic orbitals
        const boost = 1 + ion.hoverVal * 2.5 + Math.abs(scroll.vel) * 1.7
        ion.o1.grp.rotation.z += 0.010 * boost
        ion.o1.grp.rotation.x += 0.0032 * boost
        ion.o2.grp.rotation.z -= 0.0075 * boost
        ion.o2.grp.rotation.y += 0.0038 * boost

        ion.o1.grp.scale.setScalar(1 + ion.hoverVal * 0.12 + (1 - focus) * 0.25)
        ion.o2.grp.scale.setScalar(1 + ion.hoverVal * 0.18 + (1 - focus) * 0.34)

        // Update particle & orbital shader uniforms
        ion.pMat.uniforms.uTime.value = t
        ion.pMat.uniforms.uFocus.value = focus
        ion.pMat.uniforms.uHover.value = ion.hoverVal
        ion.pMat.uniforms.uScrollVel.value = scroll.vel
        ion.pMat.uniforms.uBurst.value = ion.burstVal

        ion.o1.mat.uniforms.uTime.value = t
        ion.o1.mat.uniforms.uFocus.value = focus
        ion.o1.mat.uniforms.uHover.value = ion.hoverVal
        ion.o2.mat.uniforms.uTime.value = -t * 0.85
        ion.o2.mat.uniforms.uFocus.value = focus * 0.82
        ion.o2.mat.uniforms.uHover.value = ion.hoverVal

        ion.o1.eMat.opacity = focus * 0.84
        ion.o2.eMat.opacity = focus * 0.68
        ion.group.visible = focus > 0.01

        // Project 3D Ion to screen space for floating label & multi-ion FBO coupling
        projVec.copy(ion.group.position).project(camera)
        const sx = (projVec.x * 0.5 + 0.5) * w
        const sy = (-projVec.y * 0.5 + 0.5) * h

        ion.uvX = projVec.x * 0.5 + 0.5
        ion.uvY = projVec.y * 0.5 + 0.5
        ion.energy = focus * (0.85 + ion.hoverVal * 0.55)

        if(absDy < bestDist){
          bestDist = absDy
          bestIdx = ion.index
        }

        const labelEl = labelRefs?.current?.[ion.index]
        if(labelEl){
          const offsetX = isNarrow ? 0 : (ion.isLeft ? 92 : -92)
          const offsetY = isNarrow ? 92 : 0
          const shiftX = (!isNarrow && !ion.isLeft) ? ' translateX(-100%)' : ''
          labelEl.style.transform = `translate3d(${(sx + offsetX).toFixed(1)}px, ${(sy + offsetY).toFixed(1)}px, 0)${shiftX}`
          labelEl.classList.toggle('is-revealed', isRevealed && projVec.z < 1)
        }
      })

      if(bestIdx !== lastActiveIdx){
        lastActiveIdx = bestIdx
        if(ions[bestIdx]) ions[bestIdx].burstVal = Math.max(ions[bestIdx].burstVal, 0.92)
        onActiveRef.current?.(bestIdx)
      }

      // Feed up to 3 ions (active + immediate neighbors) continuously into the ink FBO
      const i0 = ions[bestIdx]
      const i1 = ions[bestIdx - 1]
      const i2 = ions[bestIdx + 1]
      if(i0) simUniforms.uIon0.value.set(i0.uvX, i0.uvY, i0.energy, i0.burstVal)
      else simUniforms.uIon0.value.set(0.5, 0.5, 0, 0)
      if(i1) simUniforms.uIon1.value.set(i1.uvX, i1.uvY, i1.energy * 0.72, i1.burstVal)
      else simUniforms.uIon1.value.set(0.5, 0.5, 0, 0)
      if(i2) simUniforms.uIon2.value.set(i2.uvX, i2.uvY, i2.energy * 0.72, i2.burstVal)
      else simUniforms.uIon2.value.set(0.5, 0.5, 0, 0)

      // Decay click ink drop
      simUniforms.uDrop.value.set(dropState.x, dropState.y, dropState.strength, dropState.radius)
      dropState.strength *= 0.86
      dropState.radius += 0.0045
      if(dropState.strength < 0.004) dropState.strength = 0

      // Step 1: Ping-Pong Fluid Advection Pass (rtA -> rtB, then swap)
      simUniforms.uPrev.value = rtA.texture
      simUniforms.uTime.value = t
      simUniforms.uDt.value = dt
      simUniforms.uDepth.value = scroll.current
      simUniforms.uScrollVel.value = scroll.vel
      simUniforms.uMouse.value.set(mouse.x, mouse.y)
      simUniforms.uMouseVel.value.set(mouse.vx, mouse.vy)

      renderer.setRenderTarget(rtB)
      renderer.render(simScene, orthoCam)
      renderer.setRenderTarget(null)
      const tmp = rtA; rtA = rtB; rtB = tmp

      // Step 2: Render Volumetric Ink Vessel Display + 3D Particle Ions
      dispUniforms.uInk.value = rtA.texture
      dispUniforms.uTime.value = t
      dispUniforms.uDepth.value = scroll.current
      dispUniforms.uScrollVel.value = scroll.vel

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
      if(vesselPulseRef) vesselPulseRef.current = null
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
      orbitGeo1.dispose(); orbitGeo2.dispose()
      electronGeo.dispose()
      hitGeo.dispose(); hitMat.dispose()
      microGeo.dispose(); microMat.dispose()
      burstGeo.dispose(); burstMat.dispose()
      if(bondGeo) bondGeo.dispose()
      if(bondMat) bondMat.dispose()
      if(pulseGeo) pulseGeo.dispose()
      if(pulseMat) pulseMat.dispose()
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
  }, [projects, sectionRef, labelRefs, hoveredLabelRef, vesselPulseRef])

  return <div className="inkTunnelCanvas" ref={mountRef}/>
}
