import test from 'node:test'
import assert from 'node:assert/strict'
import { aprenderGosto, GOSTO_VAZIO, montarFeed, pontuar, taxaSuave, type Candidato, type Gosto } from '../server/algoritmo.ts'

const agora = Date.UTC(2026, 11, 26)
const DIA = 86_400_000
let n = 0
const video = (p: Partial<Candidato> = {}): Candidato => ({
  id: ++n, autorId: n, autorNome: `Autor ${n}`, tipo: 'oficio', area: 'Outra', tags: [], cidade: 'X', uf: 'AC', criadoEm: agora - DIA,
  views: 100, completos: 40, curtidas: 10, salvos: 1, comentarios: 1, visto: 0, vistoEm: 0, ...p,
})
const gosto = (p: Partial<Gosto> = {}): Gosto => ({ ...GOSTO_VAZIO, ...p })
const fixo = { agora, sorteio: () => 0.5 }

test('habilidade do perfil sobe o vídeo e explica o motivo, sem ligar para acento e caixa', () => {
  const g = gosto({ habilidades: ['solda tig'] })
  const a = pontuar(video({ tags: ['Solda TIG'] }), g, agora)
  const b = pontuar(video(), g, agora)
  assert.ok(a.nota > b.nota)
  assert.match(a.motivo, /Solda TIG/)
})

test('vídeo novo com uma view completa não passa na frente de um bom já provado', () => {
  assert.ok(taxaSuave(1, 1, 0.4) < taxaSuave(700, 1000, 0.4))
  assert.ok(taxaSuave(0, 1, 0.4) > 0.3)
})

test('já visto perde força e volta com o tempo', () => {
  const novo = pontuar(video(), gosto(), agora).nota
  const ontem = pontuar(video({ visto: 1, vistoEm: agora - DIA }), gosto(), agora).nota
  const antigo = pontuar(video({ visto: 1, vistoEm: agora - 13 * DIA }), gosto(), agora).nota
  assert.ok(ontem < antigo && antigo < novo)
})

test('nunca dois seguidos do mesmo autor, nem na emenda entre páginas', () => {
  const c = [1, 1, 1, 2, 2, 3].map((autorId) => video({ autorId }))
  const f = montarFeed(c, gosto(), { ...fixo, quantos: 6, autoresAntes: [1] })
  const autores = [1, ...f.map((p) => p.c.autorId)]
  assert.equal(f.length, 6)
  for (let i = 1; i < 5; i++) assert.notEqual(autores[i], autores[i - 1])
})

test('no máximo uma vaga a cada três vídeos', () => {
  const c = [...Array(6)].flatMap(() => [video({ tipo: 'vaga', curtidas: 90 }), video(), video()])
  const f = montarFeed(c, gosto(), { ...fixo, quantos: 12 })
  for (let i = 0; i + 3 <= f.length; i++) assert.ok(f.slice(i, i + 3).filter((p) => p.c.tipo === 'vaga').length <= 1)
})

test('vaga aparece pelo menos a cada quatro vídeos, mesmo com nota baixa, e só se ainda não foi vista', () => {
  const gente = Array.from({ length: 12 }, (_, i) => video({ autorId: 10 + i }))
  const vagas = [90, 91, 92].map((autorId) => video({ autorId, tipo: 'vaga', criadoEm: 0 }))
  const f = montarFeed([...gente, ...vagas], gosto(), { ...fixo, quantos: 12 }).map((p) => p.c.tipo === 'vaga')
  for (let i = 0; i + 4 <= f.length; i++) assert.ok(f.slice(i, i + 4).some(Boolean), `sem vaga entre ${i} e ${i + 3}`)
  const vistas = montarFeed([...gente, video({ autorId: 95, tipo: 'vaga', criadoEm: 0, visto: 1, vistoEm: agora })], gosto(), { ...fixo, quantos: 8 })
  assert.ok(vistas.every((p) => p.c.tipo !== 'vaga'))
})
test('a aba Vagas mostra vaga atrás de vaga', () => {
  const f = montarFeed([1, 2, 3, 4].map(() => video({ tipo: 'vaga' })), gosto(), { ...fixo, quantos: 4, misturar: false })
  assert.equal(f.length, 4)
})

test('o sexto vídeo sai da bolha', () => {
  const c = [...[...Array(10)].map(() => video({ area: 'Moda' })), video({ area: 'Saúde', curtidas: 0, completos: 0 })]
  const f = montarFeed(c, gosto({ area: 'Moda' }), { ...fixo, quantos: 6 })
  assert.equal(f[5].c.area, 'Saúde')
  assert.match(f[5].motivo, /conhecer/)
})

test('aprende com o que a pessoa assiste e com o que pula', () => {
  const v = (area: string, ms: number, completo = false) => ({ area, autorId: 1, ms, duracao: 10, completo, curtiu: false, salvou: false })
  const { porArea } = aprenderGosto([v('Moda', 10_000, true), v('Moda', 9_000), v('Saúde', 400), v('Saúde', 700)])
  assert.ok(porArea.get('Moda')! > 0.3)
  assert.ok(porArea.get('Saúde')! < -0.3)
})

test('feed vazio não quebra', () => assert.deepEqual(montarFeed([], gosto(), { ...fixo, quantos: 8 }), []))
