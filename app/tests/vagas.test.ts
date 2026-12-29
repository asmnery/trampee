import test from 'node:test'
import assert from 'node:assert/strict'
import { ordenarVagas, type Periodo } from '../shared/dominio.ts'

const vaga = (id: number, salarioMin: number, salarioMax: number, prazoResposta: number, periodo: Periodo = 'mes') => ({ id, salarioMin, salarioMax, prazoResposta, periodo })
const lista = [vaga(1, 2000, 2400, 4), vaga(2, 9000, 12500, 6), vaga(3, 20_000, 20_000, 2, 'projeto'), vaga(4, 2200, 2400, 3)]
const ids = (v: { id: number }[]) => v.map((x) => x.id)

test('maior salário: compara por mês, desempata pelo mínimo e deixa projeto no fim', () => {
  assert.deepEqual(ids(ordenarVagas(lista, 'salario')), [2, 4, 1, 3])
})

test('resposta mais rápida: menor prazo primeiro', () => {
  assert.deepEqual(ids(ordenarVagas(lista, 'resposta')), [3, 4, 1, 2])
})

test('ordenar não muda a lista recebida, e a ordem padrão é a do servidor', () => {
  ordenarVagas(lista, 'salario')
  assert.deepEqual(ids(ordenarVagas(lista, 'padrao')), [1, 2, 3, 4])
})
