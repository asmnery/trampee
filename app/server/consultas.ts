// Transforma linhas do banco no formato que o app usa. Toda regra de "o que cada um pode ver" mora aqui.
import type { Banco, Linha } from './banco.ts'
import { aprenderGosto, type Candidato, type Gosto, GOSTO_VAZIO } from './algoritmo.ts'
import {
  normalizar, type CandidatoDTO, type CandidaturaDTO, type EuDTO, type PerfilDTO, type PerfilMini, type PostDTO, type TipoPost, type VagaDTO,
} from '../shared/dominio.ts'

const lista = (s: string | null | undefined): any[] => (s ? JSON.parse(s) : [])

export class Consultas {
  private b: Banco
  constructor(banco: Banco) {
    this.b = banco
  }

  mini(u: Linha, eu: number | null): PerfilMini {
    return {
      id: u.id, handle: u.handle, nome: u.nome, tipo: u.tipo, cargo: u.cargo, cidade: u.cidade, uf: u.uf,
      aura: u.aura, foto: u.foto, aberto: !!u.aberto,
      euSigo: !!eu && !!this.b.um('select 1 from seguindo where usuario_id = ? and alvo_id = ?', eu, u.id),
      euQuero: !!eu && this.temInteresse(eu, u.id),
      match: !!eu && this.temInteresse(eu, u.id) && this.temInteresse(u.id, eu),
    }
  }
  temInteresse(de: number, para: number) {
    return !!this.b.um('select 1 from interesses where de_id = ? and para_id = ?', de, para)
  }
  /** Quem quer falar comigo e ainda espera um sinal meu. */
  interessadosEm(id: number): number {
    return this.b.um(`select count(*) n from interesses i where i.para_id = ?1
      and not exists (select 1 from interesses r where r.de_id = ?1 and r.para_id = i.de_id)
      and not exists (select 1 from bloqueios b where (b.usuario_id = ?1 and b.alvo_id = i.de_id) or (b.usuario_id = i.de_id and b.alvo_id = ?1))`, id)!.n
  }
  miniPorId(id: number, eu: number | null) {
    return this.mini(this.b.um('select * from usuarios where id = ?', id)!, eu)
  }

  eu(u: Linha): EuDTO {
    return {
      id: u.id, handle: u.handle, nome: u.nome, tipo: u.tipo, cargo: u.cargo, cidade: u.cidade, uf: u.uf,
      aura: u.aura, foto: u.foto, aberto: !!u.aberto, area: u.area, interesses: lista(u.interesses),
      avisos: this.b.um('select count(*) n from avisos where usuario_id = ? and lido = 0', u.id)!.n,
      mensagens: this.b.um(`select count(*) n from mensagens m join conversas c on c.id = m.conversa_id
        where m.autor_id <> ?1 and (c.a_id = ?1 and m.id > c.a_leu or c.b_id = ?1 and m.id > c.b_leu)`, u.id)!.n,
      interessados: this.interessadosEm(u.id),
    }
  }

  habilidadesDe(id: number) {
    return this.b.todos<{ nome: string }>('select nome from habilidades where usuario_id = ? order by ordem', id).map((h) => h.nome)
  }

  taxaResposta(empresaId: number, agora = Date.now()): number | null {
    const r = this.b.um(`select
        sum(k.respondida_em is not null and k.respondida_em <= k.prazo) no_prazo,
        sum(k.respondida_em is not null or k.prazo < ?) devidas
      from candidaturas k join vagas v on v.id = k.vaga_id
      where v.empresa_id = ? and k.status <> 'desistiu'`, agora, empresaId)!
    return r.devidas ? Math.round((100 * r.no_prazo) / r.devidas) : null
  }

  bloqueado(a: number, b: number) {
    return !!this.b.um('select 1 from bloqueios where (usuario_id = ?1 and alvo_id = ?2) or (usuario_id = ?2 and alvo_id = ?1)', a, b)
  }

  /** Conversa abre com candidatura em andamento, com match ou quando os dois se seguem. É a trava contra spam. */
  podeConversar(a: number, b: number) {
    if (a === b || this.bloqueado(a, b)) return false
    if (this.b.um('select 1 from conversas where a_id = ? and b_id = ?', Math.min(a, b), Math.max(a, b))) return true
    if (this.temInteresse(a, b) && this.temInteresse(b, a)) return true
    const mutuo = this.b.um(`select count(*) n from seguindo
      where (usuario_id = ?1 and alvo_id = ?2) or (usuario_id = ?2 and alvo_id = ?1)`, a, b)!.n
    return mutuo === 2
  }

  perfil(u: Linha, eu: number | null): PerfilDTO {
    const n = (sql: string) => this.b.um(sql, u.id)!.n as number
    return {
      ...this.mini(u, eu),
      matricula: String(u.id).padStart(6, '0'),
      bio: u.bio, area: u.area, interesses: lista(u.interesses), criadoEm: u.criado_em,
      seguidores: n('select count(*) n from seguindo where alvo_id = ?'),
      seguindo: n('select count(*) n from seguindo where usuario_id = ?'),
      curtidas: n('select count(*) n from curtidas c join posts p on p.id = c.post_id where p.autor_id = ?'),
      interessados: n('select count(*) n from interesses where para_id = ?'),
      habilidades: this.b.todos(`select h.nome,
          (select count(*) from confirmacoes c where c.usuario_id = h.usuario_id and c.chave = h.chave) confirmacoes,
          exists(select 1 from confirmacoes c where c.usuario_id = h.usuario_id and c.chave = h.chave and c.por_id = ?) eu
        from habilidades h where h.usuario_id = ? order by h.ordem`, eu ?? 0, u.id)
        .map((h) => ({ nome: h.nome, confirmacoes: h.confirmacoes, euConfirmei: !!h.eu })),
      experiencias: this.b.todos('select * from experiencias where usuario_id = ? order by fim is not null, coalesce(fim, inicio) desc, inicio desc', u.id)
        .map((e) => ({ id: e.id, titulo: e.titulo, lugar: e.lugar, inicio: e.inicio, fim: e.fim, verificada: e.empresa_id != null })),
      taxaResposta: u.tipo === 'empresa' ? this.taxaResposta(u.id) : null,
      vagasAbertas: n('select count(*) n from vagas where empresa_id = ? and aberta = 1'),
      souEu: eu === u.id,
      euBloqueei: !!eu && !!this.b.um('select 1 from bloqueios where usuario_id = ? and alvo_id = ?', eu, u.id),
      podeConversar: !!eu && this.podeConversar(eu, u.id),
    }
  }

  vaga(v: Linha, eu: number | null): VagaDTO {
    const minhas = eu ? new Set(this.habilidadesDe(eu).map(normalizar)) : new Set<string>()
    const habilidades: string[] = lista(v.habilidades)
    const post = this.b.um(`select p.id, e.poster, e.video from posts p join envios e on e.id = p.envio_id
      where p.vaga_id = ? and e.status = 'pronto' order by p.criado_em desc limit 1`, v.id)
    return {
      id: v.id, titulo: v.titulo, area: v.area, cidade: v.cidade, uf: v.uf, modelo: v.modelo, contrato: v.contrato,
      salarioMin: v.salario_min, salarioMax: v.salario_max, periodo: v.periodo, descricao: v.descricao,
      requisitos: lista(v.requisitos), beneficios: lista(v.beneficios), habilidades,
      prazoResposta: v.prazo_resposta, vagas: v.vagas, aberta: !!v.aberta, criadoEm: v.criado_em,
      empresa: { ...this.miniPorId(v.empresa_id, eu), taxaResposta: this.taxaResposta(v.empresa_id) },
      minhaCandidatura: eu ? this.b.um('select status from candidaturas where vaga_id = ? and usuario_id = ?', v.id, eu)?.status ?? null : null,
      combinam: habilidades.filter((h) => minhas.has(normalizar(h))),
      postId: post?.id ?? null, poster: post?.poster ?? null, video: post?.video ?? null,
      candidatos: this.b.um(`select count(*) n from candidaturas where vaga_id = ? and status <> 'desistiu'`, v.id)!.n,
    }
  }

  post(id: number, eu: number | null, motivo?: string): PostDTO | null {
    const p = this.b.um(`select p.*, e.status, e.video, e.poster, e.duracao, e.mudo,
        (select count(*) from vistas x where x.post_id = p.id) views,
        (select count(*) from curtidas x where x.post_id = p.id) curtidas,
        (select count(*) from comentarios x where x.post_id = p.id) comentarios,
        (select count(*) from salvos x where x.post_id = p.id) salvos,
        exists(select 1 from curtidas x where x.post_id = p.id and x.usuario_id = ?1) eu_curti,
        exists(select 1 from salvos x where x.post_id = p.id and x.usuario_id = ?1) eu_salvei
      from posts p join envios e on e.id = p.envio_id where p.id = ?2`, eu ?? 0, id)
    // Vídeo que ainda não ficou pronto só existe para quem postou.
    if (!p || (p.status !== 'pronto' && p.autor_id !== eu)) return null
    const vaga = p.vaga_id ? this.b.um('select * from vagas where id = ?', p.vaga_id) : null
    return {
      id: p.id, tipo: p.tipo, legenda: p.legenda, gancho: p.gancho, tags: lista(p.tags), area: p.area,
      video: p.video, poster: p.poster, duracao: p.duracao, mudo: !!p.mudo, status: p.status, criadoEm: p.criado_em,
      autor: this.miniPorId(p.autor_id, eu), vaga: vaga ? this.vaga(vaga, eu) : null, valor: p.valor,
      views: p.views, curtidas: p.curtidas, comentarios: p.comentarios, salvos: p.salvos,
      euCurti: !!p.eu_curti, euSalvei: !!p.eu_salvei, motivo,
    }
  }
  /** Para continuar vendo: primeiro da mesma pessoa, depois da mesma área, depois o que mais gente viu. */
  parecidos(id: number, eu: number | null, quantos = 6): PostDTO[] {
    const p = this.b.um('select autor_id, area from posts where id = ?', id)
    if (!p) return []
    return this.posts(this.b.todos(`select p.id from posts p join envios e on e.id = p.envio_id left join vagas v on v.id = p.vaga_id
      where p.id <> ?1 and e.status = 'pronto' and (p.vaga_id is null or v.aberta = 1)
        and not exists (select 1 from bloqueios b where (b.usuario_id = ?4 and b.alvo_id = p.autor_id) or (b.alvo_id = ?4 and b.usuario_id = p.autor_id))
        and not exists (select 1 from denuncias d where d.post_id = p.id and d.por_id = ?4)
      order by p.autor_id = ?2 desc, p.area = ?3 desc, (select count(*) from vistas x where x.post_id = p.id) desc, p.id desc limit ?5`,
      id, p.autor_id, p.area, eu ?? 0, quantos).map((l) => l.id), eu)
  }
  posts(ids: number[], eu: number | null) {
    return ids.map((id) => this.post(id, eu)).filter((p): p is PostDTO => !!p)
  }

  candidatosDoFeed(eu: number | null, aba: 'voce' | 'vagas' | 'seguindo', tipo: TipoPost | null = null): Candidato[] {
    return this.b.todos(`select p.id, p.autor_id, u.nome, p.tipo, p.area, p.tags, u.cidade, u.uf, p.criado_em,
        (select count(*) from vistas x where x.post_id = p.id) views,
        (select coalesce(sum(completo), 0) from vistas x where x.post_id = p.id) completos,
        (select count(*) from curtidas x where x.post_id = p.id) curtidas,
        (select count(*) from salvos x where x.post_id = p.id) salvos,
        (select count(*) from comentarios x where x.post_id = p.id) comentarios,
        (select count(*) from vistas x where x.usuario_id = ?1 and x.post_id = p.id) visto,
        (select coalesce(max(criado_em), 0) from vistas x where x.usuario_id = ?1 and x.post_id = p.id) visto_em
      from posts p
      join envios e on e.id = p.envio_id and e.status = 'pronto'
      join usuarios u on u.id = p.autor_id
      left join vagas v on v.id = p.vaga_id
      where p.autor_id <> ?1
        and (p.vaga_id is null or v.aberta = 1)
        and (?2 <> 'vagas' or p.tipo in ('vaga', 'freela'))
        and (?3 is null or p.tipo = ?3)
        and (?2 <> 'seguindo' or exists (select 1 from seguindo s where s.usuario_id = ?1 and s.alvo_id = p.autor_id))
        and not exists (select 1 from denuncias d where d.post_id = p.id and d.por_id = ?1)
        and not exists (select 1 from bloqueios b where (b.usuario_id = ?1 and b.alvo_id = p.autor_id) or (b.usuario_id = p.autor_id and b.alvo_id = ?1))
      order by p.criado_em desc limit 600`, eu ?? 0, aba, tipo)
      .map((p) => ({
        id: p.id, autorId: p.autor_id, autorNome: p.nome, tipo: p.tipo, area: p.area, tags: lista(p.tags), cidade: p.cidade, uf: p.uf,
        criadoEm: p.criado_em, views: p.views, completos: p.completos, curtidas: p.curtidas, salvos: p.salvos, comentarios: p.comentarios,
        visto: p.visto, vistoEm: p.visto_em,
      }))
  }

  gosto(u: Linha | null): Gosto {
    if (!u) return GOSTO_VAZIO
    const vistas = this.b.todos(`select p.area, p.autor_id, e.duracao, x.ms, x.completo,
        exists(select 1 from curtidas c where c.post_id = p.id and c.usuario_id = ?1) curtiu,
        exists(select 1 from salvos s where s.post_id = p.id and s.usuario_id = ?1) salvou
      from vistas x join posts p on p.id = x.post_id join envios e on e.id = p.envio_id
      where x.usuario_id = ?1 order by x.criado_em desc limit 300`, u.id)
    return {
      area: u.area, interesses: lista(u.interesses), habilidades: this.habilidadesDe(u.id), cidade: u.cidade, uf: u.uf,
      segue: new Set(this.b.todos('select alvo_id from seguindo where usuario_id = ?', u.id).map((s) => s.alvo_id)),
      ...aprenderGosto(vistas.map((v) => ({
        area: v.area, autorId: v.autor_id, duracao: v.duracao, ms: v.ms, completo: !!v.completo, curtiu: !!v.curtiu, salvou: !!v.salvou,
      }))),
    }
  }

  private atrasada(k: Linha) {
    return k.respondida_em == null && k.status !== 'desistiu' && k.prazo < Date.now()
  }

  candidatura(k: Linha, eu: number): CandidaturaDTO {
    const v = this.b.um('select * from vagas where id = ?', k.vaga_id)!
    const conversa = this.b.um('select id from conversas where a_id = ? and b_id = ?', Math.min(eu, v.empresa_id), Math.max(eu, v.empresa_id))
    return {
      id: k.id, status: k.status, criadoEm: k.criado_em, prazo: k.prazo, respondidaEm: k.respondida_em, motivo: k.motivo,
      atrasada: this.atrasada(k), conversaId: conversa?.id ?? null, vaga: this.vaga(v, eu),
    }
  }

  candidato(k: Linha, empresaId: number): CandidatoDTO {
    const u = this.b.um('select * from usuarios where id = ?', k.usuario_id)!
    const pedidas = lista(this.b.um('select habilidades from vagas where id = ?', k.vaga_id)!.habilidades)
    const tem = new Set(this.habilidadesDe(u.id).map(normalizar))
    // Na triagem vale primeiro a apresentação, depois o trabalho mais recente.
    const video = this.b.um(`select p.id from posts p join envios e on e.id = p.envio_id and e.status = 'pronto'
      where p.autor_id = ? order by p.tipo = 'pitch' desc, p.criado_em desc limit 1`, u.id)
    return {
      id: k.id, status: k.status, criadoEm: k.criado_em, prazo: k.prazo, atrasada: this.atrasada(k), recado: k.recado,
      pessoa: this.perfil(u, empresaId), video: video ? this.post(video.id, empresaId) : null,
      combinam: pedidas.filter((h) => tem.has(normalizar(h))),
    }
  }
}
