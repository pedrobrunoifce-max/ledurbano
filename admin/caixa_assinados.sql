-- LED URBANO — contratos assinados e fluxo de caixa (15/12/2026)
-- Só o dono (função eh_dono, criada em seguranca.sql) acessa estas tabelas e a pasta de documentos.

-- 1) Contratos assinados e outros documentos (o arquivo fica na pasta privada "documentos")
create table if not exists documentos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  tipo text not null default 'contrato_assinado' check (tipo in ('contrato_assinado','aditivo','distrato','comprovante','outro')),
  contrato_id uuid references contratos(id) on delete set null,
  cliente_id uuid references clientes(id) on delete set null,
  assinado_em date,
  storage_path text not null,
  obs text,
  created_at timestamptz default now()
);

-- 2) Movimentos de caixa que não são cobranças nem contas (saldo inicial, aportes, retiradas, ajustes)
create table if not exists caixa_ajustes (
  id uuid primary key default gen_random_uuid(),
  data date not null default current_date,
  tipo text not null check (tipo in ('saldo_inicial','aporte','retirada','ajuste_entrada','ajuste_saida')),
  descricao text not null,
  valor numeric(12,2) not null check (valor >= 0),
  obs text,
  created_at timestamptz default now()
);

do $$ declare t text; begin
  foreach t in array array['documentos','caixa_ajustes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "dono_tudo" on %I', t);
    execute format('create policy "dono_tudo" on %I for all to authenticated using (public.eh_dono()) with check (public.eh_dono())', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;

-- Pasta privada para os contratos assinados (PDF ou foto, até 20 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520, array['application/pdf','image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "docs_dono_select" on storage.objects;
drop policy if exists "docs_dono_insert" on storage.objects;
drop policy if exists "docs_dono_update" on storage.objects;
drop policy if exists "docs_dono_delete" on storage.objects;
create policy "docs_dono_select" on storage.objects for select to authenticated using (bucket_id = 'documentos' and public.eh_dono());
create policy "docs_dono_insert" on storage.objects for insert to authenticated with check (bucket_id = 'documentos' and public.eh_dono());
create policy "docs_dono_update" on storage.objects for update to authenticated using (bucket_id = 'documentos' and public.eh_dono());
create policy "docs_dono_delete" on storage.objects for delete to authenticated using (bucket_id = 'documentos' and public.eh_dono());

select 'contratos assinados e caixa prontos' as resultado;
