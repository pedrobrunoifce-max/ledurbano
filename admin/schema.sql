-- LED URBANO — área restrita (Supabase). Rodar uma vez no SQL Editor.
create table if not exists clientes (
  id uuid primary key default gen_random_uuid(),
  empresa text not null, contato text, whatsapp text, email text, segmento text, documento text, obs text,
  created_at timestamptz default now()
);
create table if not exists contratos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes(id) on delete set null,
  plano text not null check (plano in ('mensal','trimestral','anual','fundador','avulsa15','outro')),
  cotas int not null default 1 check (cotas between 1 and 18),
  valor_mensal numeric(10,2) not null default 0,
  inicio date not null, fim date,
  status text not null default 'ativo' check (status in ('proposta','ativo','pausado','encerrado')),
  vencimento_dia int check (vencimento_dia between 1 and 28),
  cota_numero int check (cota_numero between 1 and 20),
  arte_url text, arte_status text default 'pendente' check (arte_status in ('pendente','em_producao','aprovada','no_ar')),
  obs text, created_at timestamptz default now()
);
create table if not exists lancamentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('receita','despesa')),
  categoria text not null, descricao text not null,
  valor numeric(10,2) not null check (valor >= 0),
  vencimento date not null, pago_em date,
  fornecedor text,
  cliente_id uuid references clientes(id) on delete set null,
  contrato_id uuid references contratos(id) on delete set null,
  obs text, created_at timestamptz default now()
);
create table if not exists custos_fixos (
  id uuid primary key default gen_random_uuid(),
  descricao text not null, categoria text not null, valor numeric(10,2) not null,
  dia_vencimento int check (dia_vencimento between 1 and 28), ativo boolean default true
);
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  origem text default 'site', proposta text, empresa text, contato text, whatsapp text, email text, segmento text,
  plano text, cotas int, valor_mensal numeric(10,2), total numeric(10,2),
  status text not null default 'novo' check (status in ('novo','em_contato','ganho','perdido')),
  proxima_acao text, retorno date,
  obs text, created_at timestamptz default now()
);
-- Segurança: só usuários logados (o dono) leem e escrevem; o site público só pode INSERIR leads.
alter table clientes enable row level security;
alter table contratos enable row level security;
alter table lancamentos enable row level security;
alter table custos_fixos enable row level security;
alter table leads enable row level security;
do $$ declare t text; begin
  foreach t in array array['clientes','contratos','lancamentos','custos_fixos','leads'] loop
    execute format('drop policy if exists "dono_tudo" on %I', t);
    execute format('create policy "dono_tudo" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
drop policy if exists "site_insere_lead" on leads;
create policy "site_insere_lead" on leads for insert to anon
  with check (status = 'novo' and length(coalesce(empresa,'')) between 1 and 200 and length(coalesce(obs,'')) <= 2000);
-- Custos fixos iniciais (edite os valores na área restrita)
insert into custos_fixos (descricao, categoria, valor, dia_vencimento)
select * from (values
  ('Energia elétrica do painel','Energia elétrica',0::numeric,10),
  ('Internet / chip 4G da controladora','Internet e conectividade',0::numeric,10),
  ('DAS-MEI','Tributos',0::numeric,20),
  ('Aluguel/cessão do ponto','Localização',0::numeric,5),
  ('Domínio ledurbano.com.br (anual ÷ 12)','Software',3.33::numeric,23)
) v where not exists (select 1 from custos_fixos);
-- Acesso pela API (o projeto não concede automaticamente)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on clientes, contratos, lancamentos, custos_fixos, leads to authenticated;
grant insert on leads to anon;

-- Função leve chamada pela rotina .github/workflows/manter-supabase-ativo.yml
create or replace function public.ping() returns timestamptz language sql stable security invoker as $$ select now() $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
