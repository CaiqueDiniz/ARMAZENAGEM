-- Controle de versão das tabelas, histórico somente de inclusão e bloqueio do acesso público.

-- Uma linha por tabela. O sistema guarda os dados em memória e olha aqui para saber o que mudou.
create table public.controle_versao (
  tabela text primary key,
  numero bigint not null default 0,
  -- Última gravação que apagou linhas: quem estiver antes dela precisa reler a tabela inteira.
  recarga bigint not null default 0
);

create function public.marcar_alteracao() returns trigger
language plpgsql set search_path = '' as $$
declare
  novo bigint;
begin
  -- As gravações entram em fila, inclusive as feitas à mão no painel do Supabase.
  perform pg_advisory_xact_lock(20261223);
  select max(numero) + 1 into novo from public.controle_versao;
  update public.controle_versao
    set numero = novo,
        recarga = case when tg_op in ('DELETE', 'TRUNCATE') then novo else recarga end
    where tabela = tg_table_name;
  perform set_config('graos.revisao', novo::text, true);
  return null;
end;
$$;

create function public.preencher_revisao() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revisao := current_setting('graos.revisao')::bigint;
  return new;
end;
$$;

create function public.proteger_historico() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Só a restauração de uma cópia de segurança troca o histórico inteiro.
  if coalesce(current_setting('graos.restaurando', true), '') <> 'sim' then
    raise exception 'O histórico % só aceita inclusão.', tg_table_name;
  end if;
  return null;
end;
$$;

do $$
declare
  nome text;
begin
  foreach nome in array array[
    'usuarios', 'sessoes', 'produtos', 'itens_classificacao', 'tombadores', 'silos', 'motivos_parada',
    'itens_checklist', 'turnos', 'limites_alerta', 'veiculos', 'cargas', 'eventos_carga', 'paradas', 'auditoria'
  ] loop
    insert into public.controle_versao (tabela) values (nome);
    execute format('create trigger marcar_alteracao before insert or update or delete or truncate on public.%I
      for each statement execute function public.marcar_alteracao()', nome);
    execute format('create trigger preencher_revisao before insert or update on public.%I
      for each row execute function public.preencher_revisao()', nome);
  end loop;
  foreach nome in array array['eventos_carga', 'auditoria'] loop
    execute format('create trigger proteger_historico before update or delete or truncate on public.%I
      for each statement execute function public.proteger_historico()', nome);
  end loop;

  -- O Supabase publica o esquema public na internet. O sistema conecta direto no banco e não usa essa API,
  -- então ela fica sem acesso a nada: há senhas (hash), sessões e dados de pessoas nestas tabelas.
  for nome in select tablename from pg_tables where schemaname = 'public' and tablename in (
    'usuarios', 'sessoes', 'produtos', 'itens_classificacao', 'tombadores', 'silos', 'motivos_parada',
    'itens_checklist', 'turnos', 'limites_alerta', 'veiculos', 'cargas', 'eventos_carga', 'paradas', 'auditoria',
    'controle_versao'
  ) loop
    execute format('alter table public.%I enable row level security', nome);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on table public.%I from anon, authenticated', nome);
    end if;
  end loop;
end;
$$;

revoke all on function public.marcar_alteracao(), public.preencher_revisao(), public.proteger_historico() from public;
