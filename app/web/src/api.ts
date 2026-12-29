export class ErroApi extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

let aoPedirConta: (motivo: string) => void = () => {}
export const definirPorta = (fn: typeof aoPedirConta) => { aoPedirConta = fn }

export async function pedir<T = any>(metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, corpo?: unknown, extra: RequestInit = {}): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api${url}`, {
      method: metodo,
      headers: corpo === undefined || corpo instanceof Blob ? undefined : { 'content-type': 'application/json' },
      body: corpo === undefined ? undefined : corpo instanceof Blob ? corpo : JSON.stringify(corpo),
      ...extra,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ErroApi(0, 'Sem conexão com o Trampee. Confira a internet e tente de novo.')
  }
  const dados = await r.json().catch(() => ({}))
  if (!r.ok) {
    if (r.status === 401 && url !== '/entrar') aoPedirConta(dados.erro)
    throw new ErroApi(r.status, dados.erro ?? 'Algo deu errado. Tente de novo.')
  }
  return dados as T
}

/** Envio com barra de progresso, que o fetch ainda não oferece em todo navegador. */
export function enviarVideo(arquivo: Blob, aoAndar: (parte: number) => void) {
  const x = new XMLHttpRequest()
  const pronto = new Promise<string>((ok, falha) => {
    x.open('POST', '/api/envios')
    x.setRequestHeader('content-type', arquivo.type || 'application/octet-stream')
    x.upload.onprogress = (e) => e.lengthComputable && aoAndar(e.loaded / e.total)
    x.onload = () => {
      let d: any = {}
      try { d = JSON.parse(x.responseText) } catch {}
      x.status < 300 ? ok(d.id) : falha(new ErroApi(x.status, d.erro ?? 'O vídeo não subiu. Tente de novo.'))
    }
    x.onerror = () => falha(new ErroApi(0, 'A conexão caiu no meio do envio. Tente de novo.'))
    x.onabort = () => falha(new ErroApi(0, 'Envio cancelado.'))
    x.send(arquivo)
  })
  return { pronto, cancelar: () => x.abort() }
}
