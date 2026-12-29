import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const ESQUEMA = `
create table if not exists usuarios (
  id integer primary key,
  tipo text not null check (tipo in ('pessoa','empresa')),
  handle text not null unique collate nocase,
  nome text not null,
  email text not null unique collate nocase,
  senha text not null,
  cargo text not null default '',
  cidade text not null default '',
  uf text not null default '',
  bio text not null default '',
  area text not null default 'Outra',
  interesses text not null default '[]',
  aura text not null default 'lima',
  foto text,
  aberto integer not null default 0,
  demo integer not null default 0,
  criado_em integer not null
);
create table if not exists sessoes (
  token text primary key,
  usuario_id integer not null references usuarios(id) on delete cascade,
  expira_em integer not null
);
create table if not exists experiencias (
  id integer primary key,
  usuario_id integer not null references usuarios(id) on delete cascade,
  titulo text not null,
  lugar text not null,
  inicio text not null,
  fim text,
  empresa_id integer references usuarios(id) on delete set null
);
create table if not exists habilidades (
  usuario_id integer not null references usuarios(id) on delete cascade,
  chave text not null,
  nome text not null,
  ordem integer not null default 0,
  primary key (usuario_id, chave)
);
create table if not exists confirmacoes (
  usuario_id integer not null references usuarios(id) on delete cascade,
  chave text not null,
  por_id integer not null references usuarios(id) on delete cascade,
  primary key (usuario_id, chave, por_id)
);
create table if not exists vagas (
  id integer primary key,
  empresa_id integer not null references usuarios(id) on delete cascade,
  titulo text not null,
  area text not null,
  cidade text not null,
  uf text not null,
  modelo text not null,
  contrato text not null,
  salario_min integer not null check (salario_min > 0),
  salario_max integer not null check (salario_max >= salario_min),
  periodo text not null default 'mes',
  descricao text not null,
  requisitos text not null default '[]',
  beneficios text not null default '[]',
  habilidades text not null default '[]',
  prazo_resposta integer not null check (prazo_resposta between 1 and 30),
  vagas integer not null default 1,
  aberta integer not null default 1,
  criado_em integer not null
);
create index if not exists vagas_abertas on vagas(aberta, criado_em desc);
create table if not exists envios (
  id text primary key,
  usuario_id integer not null references usuarios(id) on delete cascade,
  status text not null default 'processando',
  video text,
  poster text,
  duracao real not null default 0,
  erro text,
  criado_em integer not null
);
create table if not exists posts (
  id integer primary key,
  autor_id integer not null references usuarios(id) on delete cascade,
  envio_id text not null unique references envios(id) on delete cascade,
  tipo text not null,
  legenda text not null default '',
  gancho text not null default '',
  tags text not null default '[]',
  area text not null default 'Outra',
  vaga_id integer references vagas(id) on delete set null,
  valor integer,
  criado_em integer not null
);
create index if not exists posts_autor on posts(autor_id, criado_em desc);
create index if not exists posts_data on posts(criado_em desc);
create table if not exists curtidas (
  post_id integer not null references posts(id) on delete cascade,
  usuario_id integer not null references usuarios(id) on delete cascade,
  criado_em integer not null,
  primary key (post_id, usuario_id)
);
create index if not exists curtidas_usuario on curtidas(usuario_id);
create table if not exists salvos (
  post_id integer not null references posts(id) on delete cascade,
  usuario_id integer not null references usuarios(id) on delete cascade,
  criado_em integer not null,
  primary key (post_id, usuario_id)
);
create index if not exists salvos_usuario on salvos(usuario_id);
create table if not exists comentarios (
  id integer primary key,
  post_id integer not null references posts(id) on delete cascade,
  usuario_id integer not null references usuarios(id) on delete cascade,
  texto text not null,
  criado_em integer not null
);
create index if not exists comentarios_post on comentarios(post_id, criado_em desc);
create table if not exists vistas (
  id integer primary key,
  post_id integer not null references posts(id) on delete cascade,
  usuario_id integer references usuarios(id) on delete cascade,
  ms integer not null,
  completo integer not null,
  criado_em integer not null
);
create index if not exists vistas_post on vistas(post_id);
create index if not exists vistas_usuario on vistas(usuario_id, criado_em desc);
create table if not exists seguindo (
  usuario_id integer not null references usuarios(id) on delete cascade,
  alvo_id integer not null references usuarios(id) on delete cascade,
  criado_em integer not null,
  primary key (usuario_id, alvo_id)
);
create index if not exists seguindo_alvo on seguindo(alvo_id);
create table if not exists bloqueios (
  usuario_id integer not null references usuarios(id) on delete cascade,
  alvo_id integer not null references usuarios(id) on delete cascade,
  primary key (usuario_id, alvo_id)
);
create table if not exists interesses (
  de_id integer not null references usuarios(id) on delete cascade,
  para_id integer not null references usuarios(id) on delete cascade,
  post_id integer references posts(id) on delete set null,
  criado_em integer not null,
  primary key (de_id, para_id)
);
create index if not exists interesses_para on interesses(para_id, criado_em desc);
create table if not exists candidaturas (
  id integer primary key,
  vaga_id integer not null references vagas(id) on delete cascade,
  usuario_id integer not null references usuarios(id) on delete cascade,
  status text not null default 'enviada',
  recado text not null default '',
  motivo text,
  criado_em integer not null,
  prazo integer not null,
  respondida_em integer,
  unique (vaga_id, usuario_id)
);
create index if not exists candidaturas_usuario on candidaturas(usuario_id, criado_em desc);
create table if not exists conversas (
  id integer primary key,
  a_id integer not null references usuarios(id) on delete cascade,
  b_id integer not null references usuarios(id) on delete cascade,
  vaga_id integer references vagas(id) on delete set null,
  a_leu integer not null default 0,
  b_leu integer not null default 0,
  criado_em integer not null,
  unique (a_id, b_id),
  check (a_id < b_id)
);
create table if not exists mensagens (
  id integer primary key,
  conversa_id integer not null references conversas(id) on delete cascade,
  autor_id integer not null references usuarios(id) on delete cascade,
  texto text not null,
  criado_em integer not null
);
create index if not exists mensagens_conversa on mensagens(conversa_id, id desc);
create table if not exists avisos (
  id integer primary key,
  usuario_id integer not null references usuarios(id) on delete cascade,
  tipo text not null,
  de_id integer references usuarios(id) on delete cascade,
  texto text not null,
  link text not null,
  lido integer not null default 0,
  criado_em integer not null
);
create index if not exists avisos_usuario on avisos(usuario_id, criado_em desc);
create table if not exists denuncias (
  id integer primary key,
  post_id integer not null references posts(id) on delete cascade,
  por_id integer not null references usuarios(id) on delete cascade,
  motivo text not null,
  criado_em integer not null,
  unique (post_id, por_id)
);
`

export type Linha = Record<string, any>

export class Banco {
  readonly db: DatabaseSync
  private preparadas = new Map<string, StatementSync>()

  constructor(caminho: string) {
    if (caminho !== ':memory:') mkdirSync(dirname(caminho), { recursive: true })
    this.db = new DatabaseSync(caminho)
    this.db.exec('pragma journal_mode = wal; pragma foreign_keys = on; pragma busy_timeout = 4000; pragma synchronous = normal;')
    this.db.exec(ESQUEMA)
    // Bancos criados antes desta coluna existir.
    if (!this.db.prepare(`select 1 from pragma_table_info('envios') where name = 'mudo'`).get()) this.db.exec('alter table envios add column mudo integer not null default 0')
  }

  private preparar(sql: string) {
    let st = this.preparadas.get(sql)
    if (!st) this.preparadas.set(sql, (st = this.db.prepare(sql)))
    return st
  }
  um<T = Linha>(sql: string, ...p: SQLInputValue[]) {
    return this.preparar(sql).get(...p) as T | undefined
  }
  todos<T = Linha>(sql: string, ...p: SQLInputValue[]) {
    return this.preparar(sql).all(...p) as T[]
  }
  rodar(sql: string, ...p: SQLInputValue[]) {
    const r = this.preparar(sql).run(...p)
    return { id: Number(r.lastInsertRowid), mudou: Number(r.changes) }
  }
  transacao<T>(fn: () => T): T {
    this.db.exec('begin immediate')
    try {
      const r = fn()
      this.db.exec('commit')
      return r
    } catch (e) {
      this.db.exec('rollback')
      throw e
    }
  }
  fechar() {
    this.db.close()
  }
}
