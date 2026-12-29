import { useEffect, useState } from 'react'
import { useLocation } from 'wouter'
import { FlagIcon, LinkIcon, ProhibitIcon, TrashIcon } from '@phosphor-icons/react'
import { MOTIVOS_DENUNCIA, type PostDTO } from '../../../shared/dominio.ts'
import { pedir } from '../api.ts'
import { comConta, dizer, reclamar, useEu } from '../estado.ts'
import { plural } from '../util.ts'
import { Folha } from './comum.tsx'
import { compartilhar } from './Slide.tsx'

export function FolhaOpcoes({ post, aoFechar, aoRemover }: { post: PostDTO | null; aoFechar: () => void; aoRemover: (f: (id: number) => boolean) => void }) {
  const eu = useEu()
  const [, ir] = useLocation()
  const [passo, setPasso] = useState<'menu' | 'denunciar' | 'apagar' | 'bloquear'>('menu')
  useEffect(() => setPasso('menu'), [post?.id])
  const meu = post?.autor.id === eu?.id

  async function denunciar(motivo: string) {
    try {
      await pedir('POST', `/posts/${post!.id}/denunciar`, { motivo })
      dizer('Denúncia registrada. Esse vídeo não aparece mais para você.')
      aoFechar()
      aoRemover((id) => id === post!.id)
    } catch (e) { reclamar(e) }
  }
  async function bloquear() {
    try {
      await pedir('PUT', `/perfis/${post!.autor.handle}/bloquear`)
      dizer(`${post!.autor.nome} foi bloqueado. Um não vê mais o outro.`)
      aoFechar()
      aoRemover((id) => id === post!.id)
    } catch (e) { reclamar(e) }
  }
  async function apagar() {
    try {
      await pedir('DELETE', `/posts/${post!.id}`)
      dizer('Vídeo apagado')
      aoFechar()
      aoRemover((id) => id === post!.id)
      ir(`/u/${eu!.handle}`)
    } catch (e) { reclamar(e) }
  }
  const titulos = { menu: 'Sobre este vídeo', denunciar: 'O que há de errado?', apagar: 'Apagar este vídeo?', bloquear: `Bloquear ${post?.autor.nome}?` }
  return (
    <Folha aberta={!!post} aoFechar={aoFechar} titulo={titulos[passo]} className="baixa">
      {post && passo === 'menu' && (
        <div className="menu">
          <p className="calado">{plural(post.views, 'pessoa viu', 'pessoas viram')}.{post.motivo && ` Apareceu porque: ${post.motivo.charAt(0).toLowerCase()}${post.motivo.slice(1)}.`}</p>
          <button onClick={() => { compartilhar(post); aoFechar() }}><LinkIcon />Copiar o link</button>
          {meu
            ? <button className="perigo" onClick={() => setPasso('apagar')}><TrashIcon />Apagar vídeo</button>
            : <>
                <button onClick={() => comConta('Entre para denunciar.') && setPasso('denunciar')}><FlagIcon />Denunciar</button>
                <button onClick={() => comConta('Entre para bloquear.') && setPasso('bloquear')}><ProhibitIcon />Bloquear {post.autor.nome}</button>
              </>}
        </div>
      )}
      {passo === 'denunciar' && <div className="menu">{MOTIVOS_DENUNCIA.map((m) => <button key={m} onClick={() => denunciar(m)}>{m}</button>)}</div>}
      {passo === 'apagar' && <div className="confirma"><p>As curtidas e os comentários vão junto, e não dá para desfazer.</p><button className="botao perigo" onClick={apagar}>Apagar vídeo</button><button className="botao vidro" onClick={aoFechar}>Manter</button></div>}
      {passo === 'bloquear' && <div className="confirma"><p>Vocês deixam de se seguir e de ver os vídeos um do outro. Dá para desfazer no perfil.</p><button className="botao perigo" onClick={bloquear}>Bloquear</button><button className="botao vidro" onClick={aoFechar}>Cancelar</button></div>}
    </Folha>
  )
}
