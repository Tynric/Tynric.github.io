import {useEffect, useState} from 'react'
import Rail from './Rail'
import records from './albums.json'

// Curated moody ambient glow hues aligned with each album cover artwork.
const palettes = [
  'rgba(210, 38, 38, 0.24)',   // 齐秦 - 红黑封面
  'rgba(34, 134, 108, 0.24)',  // 卢广仲 - 墨绿墙面
  'rgba(182, 198, 224, 0.20)', // 李圣杰 - 银白星空
  'rgba(66, 102, 196, 0.24)',  // 伍佰 - 梦的河流蓝
  'rgba(148, 124, 108, 0.22)', // 林志炫 - 暖褐肖像
  'rgba(196, 148, 92, 0.22)',  // 李宗盛 - 暖琥珀
  'rgba(116, 98, 212, 0.24)',  // 王力宏 - 舞台靛紫
  'rgba(184, 78, 56, 0.22)',   // 齐秦 呼唤 - 暗赤陶
  'rgba(176, 86, 136, 0.22)'   // 莫文蔚 - 胶片玫瑰
]

export default function Records(){
  const [glow, setGlow] = useState('rgba(160, 178, 208, 0.08)')

  useEffect(() => {
    const root = document.getElementById('records')
    if(!root) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const phoneLike = matchMedia('(hover: none), (pointer: coarse)').matches
    if(reduced || !phoneLike) return

    function nudge(sleeve){
      sleeve.classList.remove('is-spin')
      void sleeve.offsetWidth
      sleeve.classList.add('is-spin')
    }

    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if(!entry.isIntersecting) return
        nudge(entry.target)
        io.unobserve(entry.target)
      })
    }, {threshold: 0.55})

    function watch(){
      root.querySelectorAll('.sleeve:not(.is-spin)').forEach(el => io.observe(el))
    }
    watch()
    const mo = new MutationObserver(watch)
    mo.observe(root, {childList: true, subtree: true})

    function onTap(e){
      const sleeve = e.target.closest?.('.sleeve')
      if(sleeve) nudge(sleeve)
    }
    root.addEventListener('pointerdown', onTap)
    return () => {
      io.disconnect()
      mo.disconnect()
      root.removeEventListener('pointerdown', onTap)
    }
  }, [])

  return <Rail
    id="records"
    fade
    track="shelf"
    style={{'--record-glow': glow}}
    heading={
      <div className="recordHead">
        <small>ON ROTATION　/　09</small>
        <h2>Music</h2>
        <div className="equalizer" aria-hidden="true">
          {Array.from({length: 29}, (_, i) => (
            <b key={i} style={{animationDelay: -i * 0.37 + 's', animationDuration: 0.5 + (i % 7) * 0.12 + 's'}}/>
          ))}
        </div>
      </div>
    }
  >
    {records.map(({artist, title, href, src, album}, i) => (
      <a
        key={href}
        href={href}
        target="_blank"
        rel="noreferrer"
        data-cursor="PLAY ♪"
        style={{'--order': i, '--accent': palettes[i % palettes.length]}}
        onPointerEnter={() => setGlow(palettes[i % palettes.length])}
        onFocus={() => setGlow(palettes[i % palettes.length])}
      >
        <div className="sleeve">
          <div className="vinyl"><span className="platter"><i style={{backgroundImage: 'url(' + src + ')'}}/></span></div>
          <img alt={album + ' 专辑封面'} src={src}/>
        </div>
        <strong>{title} ↗</strong>
        <span>{artist}</span>
      </a>
    ))}
  </Rail>
}
