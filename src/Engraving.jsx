import { useEffect, useRef } from 'react'

export function Engraving() {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect()
      if (!width || !height) return
      const scale = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.scale(scale, scale)
      const r = Math.min(width * 0.55, height * 0.93)
      ctx.translate(width * 0.87, height * 0.38)
      ctx.rotate(-0.48)
      for (let n = 0; n < 49; n++) {
        const u = n / 48
        ctx.beginPath()
        for (let j = 0; j <= 300; j++) {
          const a = (j / 300) * Math.PI * 2
          const radius =
            r *
            (0.23 + u * 0.79) *
            (1 +
              0.16 * Math.sin(3 * a + u * 2.55) +
              0.09 * Math.cos(2 * a - u * 3.1))
          const x = Math.cos(a) * radius * 1.06 + 7 * Math.sin(u * 4)
          const y = Math.sin(a) * radius * 0.82 + 18 * Math.sin(u * 3)
          if (j === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.strokeStyle = 'rgba(170,211,255,' + (0.21 + u * 0.35) + ')'
        ctx.lineWidth = 0.83
        ctx.stroke()
      }
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  }, [])
  return <canvas className="engraving" ref={ref} aria-hidden="true" />
}
