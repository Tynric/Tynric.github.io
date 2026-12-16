import Rail from './Rail'
import {useEffect, useRef, useState} from 'react'

// Paper boundaries in a 360 × 480 reference frame. The photographs stay intact.
const sheets = [
  ['fan', 0, 0, 3160, 1860, 'Folding Fan'],
  [4348, 44, 43, 265, 368, 'Floral Paper'],
  [4349, 16, 4, 324, 470, 'Plain Paper'],
  [4350, 51, 4, 272, 437, 'Patterned Paper'],
  [4351, 66, 8, 235, 444, 'Ivory Paper'],
  [4352, 48, 3, 256, 464, 'Blue-Border Paper'],
  [4353, 65, 10, 239, 449, 'Meander Paper']
]

function Sheet({item, large = false}){
  const [id, x, y, w, h, title] = item
  if(id === 'fan') return <span className="sheet fanPrint" style={{'--ratio': w / h, aspectRatio: w + '/' + h}}>
    <img draggable="false" alt="Brush calligraphy folding fan" src={large ? '/images/works/fan-3160.webp' : '/images/works/fan-1280.webp'}/>
  </span>
  return <span className="sheet" style={{aspectRatio: w + '/' + h, '--ratio': w / h}}>
    <img
      alt={title + ' brush calligraphy'}
      loading={large ? 'eager' : 'lazy'}
      decoding="async"
      draggable="false"
      src={'/images/works/' + id + (large ? '-3600' : '-960') + '.webp'}
      style={{width: 36000 / w + '%', left: -100 * x / w + '%', top: -100 * y / h + '%'}}
    />
  </span>
}

export default function InkGallery(){
  const viewer = useRef(null), viewport = useRef(null), drag = useRef(null)
  const [page, setPage] = useState(null), [zoom, setZoom] = useState(1)
  const current = page === null ? null : sheets[page]

  function open(n){
    setPage(n); setZoom(1)
    if(!viewer.current.open) viewer.current.showModal()
  }
  function advance(offset){ open((page + offset + sheets.length) % sheets.length) }
  function resize(value){
    const node = viewport.current
    const x = (node.scrollLeft + node.clientWidth / 2) / node.scrollWidth
    const y = (node.scrollTop + node.clientHeight / 2) / node.scrollHeight
    setZoom(Math.max(1, Math.min(4, value)))
    requestAnimationFrame(() => {
      node.scrollLeft = node.scrollWidth * x - node.clientWidth / 2
      node.scrollTop = node.scrollHeight * y - node.clientHeight / 2
    })
  }
  useEffect(() => {
    if(page === null) return
    viewport.current.scrollTo(0, 0)
  }, [page])

  return <>
    <Rail id="works" fade track="prints" heading={
      <div className="folioTitle"><h2>Calligraphy</h2><small>WORKS ON PAPER　/　07</small></div>
    }>
      {sheets.map((item, i) => (
        <button
          className="print"
          key={item[0]}
          style={{'--sheet': i}}
          onClick={() => open(i)}
          aria-label={`Inspect piece 0${i + 1} · ${item[5]}`}
        >
          <Sheet item={item}/>
          <span className="caption">0{i + 1}<span>⤢</span></span>
        </button>
      ))}
    </Rail>

    <dialog
      ref={viewer}
      className="reader"
      aria-label="Calligraphy detail viewer"
      onClose={() => setPage(null)}
      onKeyDown={e => {
        if(e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); advance(e.key === 'ArrowLeft' ? -1 : 1) }
        if(e.key === '+' || e.key === '=') resize(zoom + 0.5)
        if(e.key === '-') resize(zoom - 0.5)
      }}
    >
      <div className="readerBar">
        <button aria-label="Previous" onClick={() => advance(-1)}>←</button>
        <span>{current ? '0' + (page + 1) + ' / 07' : ''}</span>
        <button aria-label="Next" onClick={() => advance(1)}>→</button>
        <button aria-label="Zoom out" disabled={zoom === 1} onClick={() => resize(zoom - 0.5)}>−</button>
        <button aria-label="Fit to window" onClick={() => resize(1)}>{zoom * 100}%</button>
        <button aria-label="Zoom in" disabled={zoom === 4} onClick={() => resize(zoom + 0.5)}>＋</button>
        <button aria-label="Close" onClick={() => viewer.current.close()}>×</button>
      </div>
      <div
        ref={viewport}
        className="viewPort"
        style={{'--zoom': zoom, cursor: zoom === 1 ? 'zoom-in' : 'grab'}}
        onDoubleClick={() => resize(zoom === 1 ? 2 : 1)}
        onPointerDown={e => {
          if(e.pointerType !== 'mouse' || zoom === 1) return
          const node = e.currentTarget
          node.setPointerCapture(e.pointerId)
          drag.current = [node.scrollLeft + e.clientX, node.scrollTop + e.clientY]
        }}
        onPointerMove={e => {
          if(!drag.current) return
          e.currentTarget.scrollTo(drag.current[0] - e.clientX, drag.current[1] - e.clientY)
        }}
        onLostPointerCapture={() => drag.current = null}
      >
        {current && <Sheet item={current} key={page} large/>}
      </div>
    </dialog>
  </>
}
