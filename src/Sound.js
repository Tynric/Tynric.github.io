// Lightweight zero-asset Web Audio spatial UI synthesizer (default muted).
let ctx = null

function getCtx(){
  if(typeof window === 'undefined') return null
  if(!ctx){
    const AC = window.AudioContext || window.webkitAudioContext
    if(!AC) return null
    ctx = new AC()
  }
  if(ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

function tone(freqStart, freqEnd, duration, gainPeak, type = 'sine', delay = 0){
  const c = getCtx()
  if(!c) return
  const now = c.currentTime + delay
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freqStart, now)
  if(freqEnd !== freqStart){
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration)
  }
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain)
  gain.connect(c.destination)
  osc.start(now)
  osc.stop(now + duration + 0.03)
}

export function playZoomIn(){
  tone(108, 168, 0.52, 0.055, 'sine', 0)
  tone(432, 648, 0.42, 0.022, 'triangle', 0.03)
}

export function playZoomOut(){
  tone(168, 96, 0.48, 0.05, 'sine', 0)
  tone(520, 320, 0.36, 0.018, 'sine', 0.02)
}

export function playMorph(){
  tone(220, 293.66, 0.36, 0.032, 'sine', 0)
  tone(587.33, 659.25, 0.32, 0.016, 'sine', 0.04)
}
