-- Caminhões, cargas, trajetória, paradas e histórico de alterações.

create table public.veiculos (
  id uuid primary key default gen_random_uuid(),
  placa text not null unique,
  transportadora text,
  motorista text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

create table public.cargas (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique,
  ticket text,
  placa text not null,
  transportadora text,
  motorista text,
  produto_id uuid not null references public.produtos (id),
  produto_nome text not null,
  peso_bruto integer check (peso_bruto > 0),
  tara integer check (tara > 0),
  peso_liquido integer generated always as (peso_bruto - tara) stored,
  status text not null check (status in (
    'aguardando_classificacao', 'em_classificacao', 'patio', 'convocado', 'encaminhado', 'no_tombador',
    'em_descarga', 'descarregada', 'finalizada', 'retida', 'recusada', 'cancelada'
  )),
  motivo text,
  entrada_em timestamptz not null,
  inicio_classificacao_em timestamptz,
  fim_classificacao_em timestamptz,
  entrada_patio_em timestamptz,
  convocacao_em timestamptz,
  saida_patio_em timestamptz,
  chegada_tombador_em timestamptz,
  inicio_descarga_em timestamptz,
  fim_descarga_em timestamptz,
  saida_em timestamptz,
  classificacao jsonb,
  ordem_patio numeric,
  tombador_id uuid references public.tombadores (id),
  tombador_nome text,
  checklists jsonb not null default '[]' check (jsonb_typeof(checklists) = 'array'),
  destinos jsonb not null default '[]' check (jsonb_typeof(destinos) = 'array'),
  ocorrencias jsonb not null default '[]' check (jsonb_typeof(ocorrencias) = 'array'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0,
  check (tara < peso_bruto)
);

comment on column public.cargas.peso_bruto is 'Em quilos.';
comment on column public.cargas.produto_nome is 'Copiado do cadastro no dia da carga.';
comment on column public.cargas.destinos is 'Lista de {siloId, siloNome, percentual}.';
create index cargas_revisao on public.cargas (revisao);
create index cargas_status on public.cargas (status);
create index cargas_placa on public.cargas (placa);
create index cargas_entrada on public.cargas (entrada_em);
create index cargas_fim_descarga on public.cargas (fim_descarga_em);
create index cargas_produto on public.cargas (produto_id);
create index cargas_tombador on public.cargas (tombador_id);

create table public.eventos_carga (
  id uuid primary key default gen_random_uuid(),
  carga_id uuid not null references public.cargas (id),
  titulo text not null,
  detalhe text,
  usuario_id text not null,
  usuario_nome text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

comment on table public.eventos_carga is 'Trajetória de cada carga. Só aceita inclusão.';
create index eventos_carga_carga on public.eventos_carga (carga_id);
create index eventos_carga_revisao on public.eventos_carga (revisao);

create table public.paradas (
  id uuid primary key default gen_random_uuid(),
  motivo_id uuid not null references public.motivos_parada (id),
  motivo_nome text not null,
  natureza text not null check (natureza in ('programada', 'nao_programada')),
  local_tipo text not null check (local_tipo in ('tombador', 'silo', 'setor')),
  local_id text not null,
  local_nome text not null,
  carga_id uuid references public.cargas (id),
  carga_placa text,
  inicio timestamptz not null,
  fim timestamptz check (fim >= inicio),
  observacao text,
  aberta_por text not null,
  encerrada_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

comment on column public.paradas.local_id is 'Id do tombador ou silo, ou o nome interno do setor.';
create index paradas_revisao on public.paradas (revisao);
create index paradas_inicio on public.paradas (inicio);
create index paradas_motivo on public.paradas (motivo_id);
create index paradas_carga on public.paradas (carga_id);

-- Sem ligação com usuarios: o histórico continua valendo mesmo depois de restaurar uma cópia antiga.
create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  usuario_id text not null,
  usuario_nome text not null,
  acao text not null,
  entidade text not null,
  registro_id text not null,
  registro_nome text not null,
  mudancas jsonb not null default '[]' check (jsonb_typeof(mudancas) = 'array'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

comment on table public.auditoria is 'Histórico de alterações. Só aceita inclusão.';
create index auditoria_revisao on public.auditoria (revisao);
