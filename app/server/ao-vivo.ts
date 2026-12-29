// Entrega de eventos em tempo real (Server-Sent Events). Cada pessoa pode ter várias abas abertas.
type Ouvinte = (evento: string, dados: unknown) => void

export class AoVivo {
  private ouvintes = new Map<number, Set<Ouvinte>>()

  ligar(usuarioId: number, ouvinte: Ouvinte) {
    const grupo = this.ouvintes.get(usuarioId) ?? new Set()
    grupo.add(ouvinte)
    this.ouvintes.set(usuarioId, grupo)
    return () => {
      grupo.delete(ouvinte)
      if (!grupo.size) this.ouvintes.delete(usuarioId)
    }
  }
  mandar(usuarioId: number, evento: string, dados: unknown = {}) {
    for (const ouvinte of this.ouvintes.get(usuarioId) ?? []) ouvinte(evento, dados)
  }
}
