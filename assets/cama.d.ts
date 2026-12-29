export interface Corpo {
  el?: HTMLElement | SVGElement | null
  x: number; y: number; r: number
  vx: number; vy: number; ry: number; massa: number; giro: number
  guiado?: (() => number) & { andando?: boolean }
  cartao?: boolean; solido?: boolean; paredes?: boolean; preso?: boolean; reto?: boolean
}
export declare const calmo: () => boolean
export declare class Cama {
  constructor(svg: SVGSVGElement, opcoes?: { linha?: number; lado?: 'baixo' | 'cima'; firmeza?: number; soltura?: number; freio?: number; pulo?: number })
  linha: number; w: number; h: number; corpos: Corpo[]
  medir(): void
  mexer(): void
  mudarLinha(y: number): void
  bater(x: number, forca: number, largura?: number): void
  puxar(x: number, fundo: number, largura?: number, quem?: string): void
  soltar(quem?: string): void
  por(corpo: Partial<Corpo> & Pick<Corpo, 'x' | 'y' | 'r'>): Corpo
  tirar(corpo: Corpo): void
  altura(x: number): number
  fim(): void
}
