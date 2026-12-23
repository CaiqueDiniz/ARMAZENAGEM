-- Para o sistema publicado na internet, onde não há disco permanente nem memória compartilhada:
-- cópias de segurança e contagem de senhas erradas. Não entram no controle de versão nem nas próprias cópias.

create table public.copias_seguranca (
  nome text primary key,
  tamanho integer not null,
  conteudo bytea not null,
  criado_em timestamptz not null default now()
);

comment on column public.copias_seguranca.conteudo is 'JSON com todos os dados, compactado com gzip.';
comment on column public.copias_seguranca.tamanho is 'Em bytes, sem compactar.';

create table public.tentativas_login (
  chave text primary key,
  vezes integer not null,
  ate timestamptz not null
);

comment on column public.tentativas_login.chave is 'Hash do que foi digitado no campo de usuário.';

alter table public.copias_seguranca enable row level security;
alter table public.tentativas_login enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on table public.copias_seguranca, public.tentativas_login from anon, authenticated;
  end if;
end;
$$;
