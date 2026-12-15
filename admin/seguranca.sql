-- LED URBANO — reforço de segurança do banco (15/12/2026)
-- 1) Só o dono (ledurbanoce@gmail.com) acessa os dados, mesmo que um dia exista outro usuário.
-- 2) Pedidos de orçamento vindos do site têm limites de tamanho e de quantidade (anti-spam).
-- 3) A pasta privada de artes só aceita imagem, vídeo e PDF de até 50 MB, e só para o dono.

create or replace function public.eh_dono() returns boolean
language sql stable security invoker set search_path = public as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'ledurbanoce@gmail.com'
$$;
revoke all on function public.eh_dono() from public;
grant execute on function public.eh_dono() to authenticated;

do $$ declare t text; begin
  foreach t in array array['clientes','contratos','lancamentos','custos_fixos','leads','artes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "dono_tudo" on %I', t);
    execute format('create policy "dono_tudo" on %I for all to authenticated using (public.eh_dono()) with check (public.eh_dono())', t);
  end loop;
end $$;

-- Pedido de orçamento enviado pelo site (visitante anônimo só pode inserir, com limites)
drop policy if exists "site_insere_lead" on leads;
create policy "site_insere_lead" on leads for insert to anon with check (
  status = 'novo'
  and length(coalesce(empresa, '')) between 1 and 200
  and length(coalesce(contato, '')) <= 120
  and length(coalesce(whatsapp, '')) <= 30
  and length(coalesce(email, '')) <= 160
  and length(coalesce(segmento, '')) <= 80
  and length(coalesce(plano, '')) <= 60
  and length(coalesce(proposta, '')) <= 60
  and length(coalesce(origem, '')) <= 60
  and length(coalesce(obs, '')) <= 2000
  and proxima_acao is null and retorno is null
  and (cotas is null or cotas between 1 and 30)
  and (valor_mensal is null or valor_mensal between 0 and 100000)
  and (total is null or total between 0 and 1000000)
);
revoke all on leads from anon;
grant insert on leads to anon;

create index if not exists leads_created_at_idx on leads (created_at);
create or replace function public.limite_leads() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') = 'anon' then
    if (select count(*) from leads where created_at > now() - interval '10 minutes') >= 20 then
      raise exception 'Muitos pedidos em pouco tempo. Tente de novo em alguns minutos.' using errcode = 'P0001';
    end if;
    if new.whatsapp is not null and (select count(*) from leads
        where regexp_replace(whatsapp, '\D', '', 'g') = regexp_replace(new.whatsapp, '\D', '', 'g')
          and created_at > now() - interval '1 hour') >= 3 then
      raise exception 'Pedido já recebido. Vamos responder pelo WhatsApp.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.limite_leads() from public, anon, authenticated;
drop trigger if exists trg_limite_leads on leads;
create trigger trg_limite_leads before insert on leads for each row execute function public.limite_leads();

-- Nada além disso para o visitante anônimo
revoke all on clientes, contratos, lancamentos, custos_fixos, artes from anon;

-- Pasta privada de artes
update storage.buckets
   set public = false,
       file_size_limit = 52428800,
       allowed_mime_types = array['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/quicktime','video/webm','application/pdf']
 where id = 'artes';
drop policy if exists "artes_dono_select" on storage.objects;
drop policy if exists "artes_dono_insert" on storage.objects;
drop policy if exists "artes_dono_update" on storage.objects;
drop policy if exists "artes_dono_delete" on storage.objects;
create policy "artes_dono_select" on storage.objects for select to authenticated using (bucket_id = 'artes' and public.eh_dono());
create policy "artes_dono_insert" on storage.objects for insert to authenticated with check (bucket_id = 'artes' and public.eh_dono());
create policy "artes_dono_update" on storage.objects for update to authenticated using (bucket_id = 'artes' and public.eh_dono());
create policy "artes_dono_delete" on storage.objects for delete to authenticated using (bucket_id = 'artes' and public.eh_dono());

select 'segurança aplicada' as resultado;
