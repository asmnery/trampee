import { Folha } from './comum.tsx'

const TECLAS: [string[], string][] = [
  [['↓', 'J'], 'Próximo vídeo'],
  [['↑', 'K'], 'Vídeo anterior'],
  [['Espaço'], 'Pausar e continuar'],
  [['M'], 'Ligar e tirar o som'],
  [['L'], 'Curtir'],
  [['C'], 'Comentar'],
  [['?'], 'Abrir esta lista'],
]

/** As teclas que valem no feed. A lista vive aqui; quem escuta é o Rolo e o Slide. */
export function FolhaAtalhos({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo="Atalhos do teclado" className="baixa">
      <dl className="teclas">
        {TECLAS.map(([teclas, faz]) => <div key={faz}><dt>{faz}</dt><dd>{teclas.map((t) => <kbd key={t}>{t}</kbd>)}</dd></div>)}
      </dl>
    </Folha>
  )
}
