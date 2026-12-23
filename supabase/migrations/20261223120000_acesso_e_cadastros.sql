-- Usuários, sessões e cadastros da unidade.
-- Em todas as tabelas: "posicao" guarda a ordem de criação e "revisao" diz em que gravação a linha mudou
-- (preenchida pelos gatilhos da migration de controle).

create table public.usuarios (
  id uuid primary key,
  nome text not null,
  login text not null unique,
  senha_hash text not null,
  perfis text[] not null check (
    cardinality(perfis) > 0
    and perfis <@ array['administrador', 'gestor', 'portaria', 'classificacao', 'patio', 'tombador', 'painel']
  ),
  ativo boolean not null default true,
  deve_trocar_senha boolean not null default true,
  ultimo_acesso_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

comment on column public.usuarios.senha_hash is 'Resultado do scrypt com sal. A senha nunca é gravada.';

create table public.sessoes (
  id text primary key,
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  expira_em timestamptz not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

comment on column public.sessoes.id is 'Hash do código que está no navegador. O código em si não é gravado.';
create index sessoes_usuario on public.sessoes (usuario_id);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  codigo text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

create table public.itens_classificacao (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  produto_id uuid not null references public.produtos (id),
  unidade text not null,
  limite numeric check (limite >= 0),
  ordem numeric not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

create index itens_classificacao_produto on public.itens_classificacao (produto_id);

create table public.tombadores (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  situacao text not null default 'operando' check (situacao in ('operando', 'manutencao')),
  observacao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

create table public.silos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  local text not null default 'silo' check (local in ('silo', 'armazem', 'outro')),
  capacidade numeric check (capacidade > 0),
  produto_id uuid references public.produtos (id),
  situacao text not null default 'operando' check (situacao in ('operando', 'manutencao')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

comment on column public.silos.capacidade is 'Em toneladas. Não é o estoque.';
create index silos_produto on public.silos (produto_id);

create table public.motivos_parada (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  natureza text not null check (natureza in ('programada', 'nao_programada')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

create table public.itens_checklist (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  obrigatorio boolean not null default true,
  ordem numeric not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

create table public.turnos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  inicio text not null check (inicio ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  fim text not null check (fim ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

create table public.limites_alerta (
  id uuid primary key default gen_random_uuid(),
  classificacao integer not null check (classificacao > 0),
  patio integer not null check (patio > 0),
  espera_tombador integer not null check (espera_tombador > 0),
  descarga integer not null check (descarga > 0),
  permanencia integer not null check (permanencia > 0),
  parada integer not null default 30 check (parada > 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  posicao bigint generated always as identity,
  revisao bigint not null default 0
);

comment on table public.limites_alerta is 'Uma linha só. Minutos a partir dos quais cada etapa conta como atraso.';
