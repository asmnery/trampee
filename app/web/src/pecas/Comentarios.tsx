import { useState } from 'react'
import { Link } from 'wouter'
import { PaperPlaneRightIcon } from '@phosphor-icons/react'
import type { ComentarioDTO } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { comConta, mudarPost, reclamar, useEu, usePost } from '../estado.ts'
import { haQuanto, plural, useBusca } from '../util.ts'
import { Carregando, Falhou, Folha, Foto } from './comum.tsx'

export function FolhaComentarios({ postId, aoFechar }: { postId: number | null; aoFechar: () => void }) {
  const p = usePost(postId ?? 0)
  const n = p?.comentarios ?? 0
  return (
    <Folha aberta={!!postId} aoFechar={aoFechar} titulo={n ? plural(n, 'comentário', 'comentários') : 'Comentários'} className="de-comentarios">
      {postId && <Comentarios key={postId} postId={postId} donoId={p?.autor.id} aoFechar={aoFechar} />}
    </Folha>
  )
}

export function Comentarios({ postId, donoId, aoFechar }: { postId: number; donoId?: number; aoFechar: () => void }) {
  const eu = useEu()
  const [texto, setTexto] = useState('')
  const [mandando, setMandando] = useState(false)
  const { dados, erro, recarregar, mudar } = useBusca(() => pedir<ComentarioDTO[]>('GET', `/posts/${postId}/comentarios`), [postId])

  async function mandar(e: React.FormEvent) {
    e.preventDefault()
    if (!texto.trim() || !comConta('Entre para comentar.')) return
    setMandando(true)
    try {
      const novo = await pedir<ComentarioDTO>('POST', `/posts/${postId}/comentarios`, { texto })
      mudar((l) => [novo, ...l])
      mudarPost(postId, (p) => ({ ...p, comentarios: p.comentarios + 1 }))
      setTexto('')
    } catch (er) { reclamar(er) }
    setMandando(false)
  }
  async function apagar(id: number) {
    try {
      await pedir('DELETE', `/comentarios/${id}`)
      mudar((l) => l.filter((c) => c.id !== id))
      mudarPost(postId, (p) => ({ ...p, comentarios: p.comentarios - 1 }))
    } catch (er) { reclamar(er) }
  }
  return (
    <>
      <div className="comentarios">
        {erro ? <Falhou erro={erro} tentar={recarregar} /> : !dados ? <Carregando linhas={4} /> : !dados.length
          ? <p className="calado">Ninguém comentou ainda. Pergunte como foi feito.</p>
          : dados.map((c) => (
            <article key={c.id} className="comentario">
              <Link href={`/u/${c.autor.handle}`} onClick={aoFechar}><Foto p={c.autor} largura={34} /></Link>
              <div>
                <p><Link href={`/u/${c.autor.handle}`} onClick={aoFechar}><b>{c.autor.nome}</b></Link> <small>{c.autor.id === donoId ? 'autor do vídeo' : c.autor.cargo}</small></p>
                <p>{c.texto}</p>
                <small>{haQuanto(c.criadoEm)}{(c.meu || donoId === eu?.id) && <button onClick={() => apagar(c.id)}>Apagar</button>}</small>
              </div>
            </article>
          ))}
      </div>
      <form className="escrever" onSubmit={mandar}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={400} placeholder={eu ? 'Escreva um comentário' : 'Entre para comentar'} aria-label="Comentário"
          onFocus={(e) => { if (!eu) { e.target.blur(); comConta('Entre para comentar.') } }} />
        <button className="icone cheio" disabled={!texto.trim() || mandando} aria-label="Enviar comentário"><PaperPlaneRightIcon weight="fill" /></button>
      </form>
    </>
  )
}
