import { useEffect, useRef } from 'react'
import { useLocation } from 'wouter'
import { Cama } from '../../../../assets/cama.js'
import { corEmCena } from '../estado.ts'
import { useLoja, useMidia } from '../util.ts'
import { panos } from './Pulo.tsx'

/**
 * O pano por trás das telas. No feed do computador ele atravessa a janela e o vídeo pesa em cima.
 * Nas outras telas ele é o cabeçalho: a linha fica logo abaixo do elemento marcado com data-chao (ou do título)
 * e afunda sob o que estiver marcado com data-peso.
 */
export function Fundo() {
  const [onde] = useLocation()
  const largo = useMidia('(min-width: 960px)')
  const cor = useLoja(corEmCena)
  const svg = useRef<SVGSVGElement>(null)
  const cama = useRef<Cama | null>(null)
  const noFeed = onde === '/' || /^\/(v|categoria)\//.test(onde)

  useEffect(() => {
    if (noFeed && !largo) return
    const c = new Cama(svg.current!, { linha: noFeed ? innerHeight * 0.66 : 170, lado: noFeed ? 'baixo' : 'cima', firmeza: noFeed ? 1500 : 1000, soltura: noFeed ? 130 : 200 })
    cama.current = c
    panos.add(c)
    const miolo = document.querySelector<HTMLElement>('.miolo')!
    let peso = ''
    const acertar = () => {
      if (noFeed) {
        const r = document.querySelector('.slide[data-ativo] .cartaz')?.getBoundingClientRect()
        c.mudarLinha(innerHeight * 0.62)
        if (r) c.puxar(r.left + r.width / 2, innerHeight * 0.13, r.width * 0.36, 'video')
        return
      }
      const alvo = miolo.querySelector('[data-chao]') ?? miolo.querySelector('.cabeca')
      if (alvo) c.mudarLinha(alvo.getBoundingClientRect().bottom + Number((alvo as HTMLElement).dataset.chao || 6))
      const p = miolo.querySelector('[data-peso]')?.getBoundingClientRect()
      const agora = p ? `${p.left | 0},${p.width | 0}` : `meio${innerWidth}`
      if (agora === peso) return
      peso = agora
      if (p) c.puxar(p.left + p.width / 2, p.width * 0.36, p.width * 0.42, 'peso')
      else c.puxar(innerWidth / 2, largo ? 26 : 15, innerWidth * 0.3, 'peso')
    }
    acertar()
    let antes = 0
    const rolou = (e: Event) => {
      acertar()
      const t = (e.target as HTMLElement).scrollTop ?? 0
      const d = t - antes
      antes = t
      if (!noFeed && Math.abs(d) < 160) c.bater(c.w * 0.5, -d * 3.2, c.w * 0.3)
    }
    miolo.addEventListener('scroll', rolou, { passive: true, capture: true })
    addEventListener('resize', acertar)
    const r = setInterval(acertar, 220)
    return () => { clearInterval(r); miolo.removeEventListener('scroll', rolou, { capture: true }); removeEventListener('resize', acertar); panos.delete(c); c.fim(); cama.current = null }
  }, [noFeed, largo, noFeed ? '' : onde])

  // Vídeo novo caiu em cima do pano.
  useEffect(() => { if (noFeed && cama.current) cama.current.bater(innerWidth * 0.45, 900, 200) }, [cor, noFeed])
  return <svg ref={svg} className={`fundo pano ${noFeed ? 'de-feed' : ''}`} aria-hidden="true"><path /></svg>
}
