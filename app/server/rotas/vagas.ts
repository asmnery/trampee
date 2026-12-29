import { Hono } from 'hono'
import { z } from 'zod'
import { AREAS, CONTRATOS, MODELOS, MOTIVOS_RECUSA, normalizar, UFS } from '../../shared/dominio.ts'
import type { Linha } from '../banco.ts'
import { type Ctx, type Env, avisar, ler, logado, negar, numero, texto } from '../contexto.ts'
import { mandarMensagem, pegarConversa } from './recados.ts'

const DIA = 86_400_000
const dinheiro = z.number({ error: 'Vaga aqui só entra com salário. Preencha a faixa.' }).int('Use valores sem centavos.').min(1, 'Vaga aqui só entra com salário. Preencha a faixa.').max(1_000_000, 'Confira o valor do salário.')
const novaVaga = z.object({
  titulo: texto('o cargo', 3, 70),
  area: z.enum(AREAS, 'Escolha a área.'),
  cidade: texto('a cidade', 2, 60),
  uf: z.enum(UFS, 'Escolha o estado.'),
  modelo: z.enum(MODELOS), contrato: z.enum(CONTRATOS),
  salarioMin: dinheiro, salarioMax: dinheiro,
  periodo: z.enum(['mes', 'dia', 'hora', 'projeto']),
  descricao: texto('como é o trabalho', 30, 2000),
  requisitos: z.array(texto('o requisito', 2, 120)).max(12),
  beneficios: z.array(texto('o benefício', 2, 80)).max(12),
  habilidades: z.array(texto('a habilidade', 2, 30)).max(8),
  prazoResposta: z.number().int().min(1, 'O prazo é de 1 a 30 dias.').max(30, 'O prazo é de 1 a 30 dias.'),
  vagas: z.number().int().min(1).max(500),
}).refine((v) => v.salarioMax >= v.salarioMin, 'O salário máximo está menor que o mínimo.')
  .refine((v) => v.salarioMax <= v.salarioMin * 3, 'A faixa está larga demais. O máximo pode ser até 3 vezes o mínimo.')

export function rotasVagas(x: Ctx) {
  const { banco: b, consultas: q } = x
  const r = new Hono<Env>()

  r.get('/vagas', (c) => {
    const eu = c.get('usuario')?.id ?? null
    const f = (k: string) => c.req.query(k) || null
    const linhas = b.todos(`select v.*, u.nome empresa from vagas v join usuarios u on u.id = v.empresa_id
      where v.aberta = 1 and (?1 is null or v.area = ?1) and (?2 is null or v.contrato = ?2) and (?3 is null or v.modelo = ?3)
        and (?4 is null or v.uf = ?4 or v.modelo = 'Remoto') and (?5 is null or (v.periodo = 'mes' and v.salario_max >= ?5))
      order by v.criado_em desc limit 300`, f('area'), f('contrato'), f('modelo'), f('uf'), Number(f('min')) || null)
    const termos = normalizar(c.req.query('q') ?? '').split(' ').filter(Boolean)
    const vagas = linhas
      .filter((v) => {
        const palheiro = normalizar([v.titulo, v.empresa, v.cidade, v.area, v.descricao, v.habilidades].join(' '))
        return termos.every((t) => palheiro.includes(t)) && !(eu && q.bloqueado(eu, v.empresa_id))
      })
      .map((v) => q.vaga(v, eu))
    // Quem combina mais com o perfil sobe; empate fica com a mais nova.
    return c.json(vagas.sort((a, z) => z.combinam.length - a.combinam.length || z.criadoEm - a.criadoEm))
  })

  r.get('/vagas/:id', (c) => {
    const v = b.um('select * from vagas where id = ?', numero(c)) ?? negar(404, 'Essa vaga não existe mais.')
    return c.json(q.vaga(v, c.get('usuario')?.id ?? null))
  })

  r.post('/vagas', async (c) => {
    const u = logado(c)
    if (u.tipo !== 'empresa') negar(403, 'Só empresa publica vaga.')
    const d = await ler(c, novaVaga)
    const { id } = b.rodar(`insert into vagas (empresa_id, titulo, area, cidade, uf, modelo, contrato, salario_min, salario_max, periodo,
        descricao, requisitos, beneficios, habilidades, prazo_resposta, vagas, criado_em) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      u.id, d.titulo, d.area, d.cidade, d.uf, d.modelo, d.contrato, d.salarioMin, d.salarioMax, d.periodo, d.descricao,
      JSON.stringify(d.requisitos), JSON.stringify(d.beneficios), JSON.stringify(d.habilidades), d.prazoResposta, d.vagas, Date.now())
    return c.json(q.vaga(b.um('select * from vagas where id = ?', id)!, u.id), 201)
  })

  const minhaVaga = (id: number, eu: number) => b.um('select * from vagas where id = ? and empresa_id = ?', id, eu) ?? negar(404, 'Essa vaga não existe ou não é da sua empresa.')

  r.patch('/vagas/:id', async (c) => {
    const u = logado(c)
    const v = minhaVaga(numero(c), u.id)
    const { aberta } = await ler(c, z.object({ aberta: z.boolean() }))
    b.rodar('update vagas set aberta = ? where id = ?', Number(aberta), v.id)
    return c.json(q.vaga({ ...v, aberta }, u.id))
  })

  r.post('/vagas/:id/candidatar', async (c) => {
    const u = logado(c)
    const v = b.um('select * from vagas where id = ?', numero(c)) ?? negar(404, 'Essa vaga não existe mais.')
    const { recado } = await ler(c, z.object({ recado: z.string().trim().max(280, 'Use até 280 letras no recado.').default('') }))
    if (u.tipo !== 'pessoa') negar(403, 'Quem se candidata é pessoa. Entre com o seu perfil pessoal.')
    if (!v.aberta) negar(409, 'Essa vaga já foi encerrada.')
    if (q.bloqueado(u.id, v.empresa_id)) negar(403, 'Não dá para se candidatar a esta vaga.')
    const antes = b.um('select * from candidaturas where vaga_id = ? and usuario_id = ?', v.id, u.id)
    if (antes && antes.status !== 'desistiu') negar(409, 'Você já mostrou interesse nesta vaga.')
    const agora = Date.now()
    const prazo = agora + v.prazo_resposta * DIA
    if (antes) b.rodar(`update candidaturas set status = 'enviada', recado = ?, motivo = null, criado_em = ?, prazo = ?, respondida_em = null where id = ?`, recado, agora, prazo, antes.id)
    else b.rodar('insert into candidaturas (vaga_id, usuario_id, recado, criado_em, prazo) values (?,?,?,?,?)', v.id, u.id, recado, agora, prazo)
    avisar(x, v.empresa_id, 'candidatura', u.id, `${u.nome} tem interesse na vaga ${v.titulo}`, `/triagem/${v.id}`)
    return c.json({ status: 'enviada', prazo }, 201)
  })
  r.delete('/vagas/:id/candidatar', (c) => {
    const { mudou } = b.rodar(`update candidaturas set status = 'desistiu' where vaga_id = ? and usuario_id = ? and status in ('enviada','vista','conversa','proposta')`, numero(c), logado(c).id)
    if (!mudou) negar(409, 'Essa candidatura já foi encerrada.')
    return c.json({ ok: true })
  })

  r.get('/candidaturas', (c) => {
    const u = logado(c)
    return c.json(b.todos('select * from candidaturas where usuario_id = ? order by criado_em desc', u.id).map((k) => q.candidatura(k, u.id)))
  })

  r.get('/painel', (c) => {
    const u = logado(c)
    if (u.tipo !== 'empresa') negar(403, 'O painel é para empresas.')
    const vagas = b.todos('select * from vagas where empresa_id = ? order by aberta desc, criado_em desc', u.id).map((v) => {
      const n = b.um(`select
          coalesce(sum(status in ('enviada','vista')), 0) aguardando,
          coalesce(sum(status = 'enviada'), 0) novos,
          coalesce(sum(status in ('conversa','proposta')), 0) conversando,
          coalesce(sum(status = 'contratada'), 0) contratados,
          min(case when status in ('enviada','vista') then prazo end) proximo_prazo
        from candidaturas where vaga_id = ?`, v.id)!
      return { vaga: q.vaga(v, u.id), aguardando: n.aguardando, novos: n.novos, conversando: n.conversando, contratados: n.contratados, proximoPrazo: n.proximo_prazo }
    })
    const semana = Date.now() - 7 * DIA
    return c.json({
      taxaResposta: q.taxaResposta(u.id), vagas,
      viewsSemana: b.um('select count(*) n from vistas x join posts p on p.id = x.post_id where p.autor_id = ? and x.criado_em > ?', u.id, semana)!.n,
      candidatosSemana: b.um('select count(*) n from candidaturas k join vagas v on v.id = k.vaga_id where v.empresa_id = ? and k.criado_em > ?', u.id, semana)!.n,
    })
  })

  r.get('/vagas/:id/candidatos', (c) => {
    const u = logado(c)
    const v = minhaVaga(numero(c), u.id)
    return c.json({
      vaga: q.vaga(v, u.id),
      candidatos: b.todos(`select * from candidaturas where vaga_id = ? and status <> 'desistiu' order by prazo`, v.id)
        .filter((k) => !q.bloqueado(u.id, k.usuario_id)).map((k) => q.candidato(k, u.id)),
    })
  })

  // De onde cada situação pode vir. Impede, por exemplo, contratar quem já foi recusado sem querer.
  const CAMINHOS: Record<string, string[]> = {
    vista: ['enviada'],
    conversa: ['enviada', 'vista'],
    proposta: ['conversa'],
    contratada: ['conversa', 'proposta'],
    recusada: ['enviada', 'vista', 'conversa', 'proposta'],
  }
  r.post('/candidaturas/:id/status', async (c) => {
    const u = logado(c)
    const d = await ler(c, z.object({
      status: z.enum(['vista', 'conversa', 'proposta', 'contratada', 'recusada']),
      motivo: z.enum(MOTIVOS_RECUSA).nullable().default(null),
      mensagem: z.string().trim().max(2000).default(''),
    }))
    const k: Linha = b.um(`select k.*, v.empresa_id, v.titulo, v.cidade, v.id vaga from candidaturas k join vagas v on v.id = k.vaga_id
      where k.id = ? and v.empresa_id = ?`, numero(c), u.id) ?? negar(404, 'Essa candidatura não existe ou não é da sua empresa.')
    if (k.status === d.status) return c.json(q.candidato(k, u.id))
    if (!CAMINHOS[d.status].includes(k.status)) negar(409, 'Essa candidatura mudou de situação. Atualize a tela.')
    if (d.status === 'recusada' && !d.motivo) negar(400, 'Escolha um motivo. A pessoa merece saber.')

    const agora = Date.now()
    let conversaId: number | null = null
    b.transacao(() => {
      b.rodar('update candidaturas set status = ?, motivo = ?, respondida_em = coalesce(respondida_em, ?) where id = ?',
        d.status, d.motivo, d.status === 'vista' ? null : agora, k.id)
      if (d.status === 'conversa') conversaId = pegarConversa(b, u.id, k.usuario_id, k.vaga)
      if (d.status === 'contratada') {
        b.rodar('insert into experiencias (usuario_id, titulo, lugar, inicio, empresa_id) values (?,?,?,?,?)',
          k.usuario_id, k.titulo, u.nome, new Date(agora).toISOString().slice(0, 7), u.id)
        b.rodar('update usuarios set aberto = 0 where id = ?', k.usuario_id)
      }
    })
    if (conversaId && d.mensagem) mandarMensagem(x, conversaId, u, d.mensagem)
    const recados: Record<string, string> = {
      vista: `${u.nome} abriu sua candidatura para ${k.titulo}`,
      conversa: `${u.nome} quer conversar sobre ${k.titulo}`,
      proposta: `${u.nome} fez uma proposta para ${k.titulo}`,
      contratada: `Contratação confirmada: ${k.titulo} na ${u.nome}. Já entrou no seu perfil.`,
      recusada: `${u.nome} respondeu sobre ${k.titulo}: não foi dessa vez`,
    }
    avisar(x, k.usuario_id, 'status', u.id, recados[d.status], conversaId ? `/recados/${conversaId}` : '/candidaturas')
    return c.json(q.candidato(b.um('select * from candidaturas where id = ?', k.id)!, u.id))
  })

  return r
}
