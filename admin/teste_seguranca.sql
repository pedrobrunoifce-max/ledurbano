-- Teste de segurança do banco (não altera nada: tudo é desfeito no final).
-- O resultado aparece como mensagem "RESULTADO DO TESTE".
do $$
declare r text := ''; n int;
begin
  -- ===== Visitante anônimo (qualquer pessoa na internet com a chave pública do site) =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin perform 1 from clientes limit 1; r := r || E'\nFALHA anon leu clientes'; exception when others then r := r || E'\nok  anon NÃO lê clientes'; end;
  begin perform 1 from contratos limit 1; r := r || E'\nFALHA anon leu contratos'; exception when others then r := r || E'\nok  anon NÃO lê contratos'; end;
  begin perform 1 from lancamentos limit 1; r := r || E'\nFALHA anon leu lançamentos'; exception when others then r := r || E'\nok  anon NÃO lê lançamentos'; end;
  begin perform 1 from leads limit 1; r := r || E'\nFALHA anon leu leads'; exception when others then r := r || E'\nok  anon NÃO lê leads'; end;
  begin perform 1 from artes limit 1; r := r || E'\nFALHA anon leu artes'; exception when others then r := r || E'\nok  anon NÃO lê artes'; end;
  begin perform 1 from documentos limit 1; r := r || E'\nFALHA anon leu contratos assinados'; exception when others then r := r || E'\nok  anon NÃO lê contratos assinados'; end;
  begin perform 1 from caixa_ajustes limit 1; r := r || E'\nFALHA anon leu o caixa'; exception when others then r := r || E'\nok  anon NÃO lê o caixa'; end;
  begin insert into clientes(empresa) values ('INTRUSO'); r := r || E'\nFALHA anon criou cliente'; exception when others then r := r || E'\nok  anon NÃO cria cliente'; end;
  begin update leads set obs = 'x'; r := r || E'\nFALHA anon conseguiu editar leads'; exception when others then r := r || E'\nok  anon NÃO edita leads'; end;
  begin delete from leads; r := r || E'\nFALHA anon conseguiu apagar leads'; exception when others then r := r || E'\nok  anon NÃO apaga leads'; end;
  begin insert into leads(empresa, status) values ('Lead de teste', 'novo'); r := r || E'\nok  anon envia pedido normal do site'; exception when others then r := r || E'\nFALHA pedido normal do site foi bloqueado: ' || sqlerrm; end;
  begin insert into leads(empresa, status) values ('Golpe', 'ganho'); r := r || E'\nFALHA anon marcou lead como ganho'; exception when others then r := r || E'\nok  anon NÃO escolhe a etapa do lead'; end;
  begin insert into leads(empresa, status, obs) values ('Spam', 'novo', repeat('x', 5000)); r := r || E'\nFALHA anon enviou texto gigante'; exception when others then r := r || E'\nok  anon NÃO envia texto gigante'; end;
  begin insert into leads(empresa, status, contato) values ('Spam', 'novo', repeat('y', 500)); r := r || E'\nFALHA anon enviou nome gigante'; exception when others then r := r || E'\nok  anon NÃO envia nome gigante'; end;
  begin
    for n in 1..4 loop insert into leads(empresa, status, whatsapp) values ('Repetido', 'novo', '(85) 90000-0000'); end loop;
    r := r || E'\nFALHA mesmo WhatsApp enviou 4 pedidos em 1 hora';
  exception when others then r := r || E'\nok  mesmo WhatsApp limitado a 3 pedidos por hora';
  end;
  begin perform public.ping(); r := r || E'\nok  rotina de manter ativo (ping) funciona'; exception when others then r := r || E'\nFALHA ping: ' || sqlerrm; end;
  execute 'reset role';

  -- ===== Outro usuário logado que não é o dono =====
  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"intruso@example.com"}', true);
  execute 'set local role authenticated';
  select count(*) into n from clientes; r := r || case when n = 0 then E'\nok  outro usuário NÃO vê clientes' else E'\nFALHA outro usuário vê ' || n || ' clientes' end;
  select count(*) into n from contratos; r := r || case when n = 0 then E'\nok  outro usuário NÃO vê contratos' else E'\nFALHA outro usuário vê contratos' end;
  select count(*) into n from storage.objects where bucket_id = 'artes'; r := r || case when n = 0 then E'\nok  outro usuário NÃO vê a pasta de artes' else E'\nFALHA outro usuário vê arquivos de artes' end;
  select count(*) into n from documentos; r := r || case when n = 0 then E'\nok  outro usuário NÃO vê contratos assinados' else E'\nFALHA outro usuário vê contratos assinados' end;
  select count(*) into n from caixa_ajustes; r := r || case when n = 0 then E'\nok  outro usuário NÃO vê o caixa' else E'\nFALHA outro usuário vê o caixa' end;
  select count(*) into n from storage.objects where bucket_id = 'documentos'; r := r || case when n = 0 then E'\nok  outro usuário NÃO vê a pasta de contratos assinados' else E'\nFALHA outro usuário vê arquivos de contratos' end;
  begin insert into clientes(empresa) values ('INTRUSO'); r := r || E'\nFALHA outro usuário criou cliente'; exception when others then r := r || E'\nok  outro usuário NÃO cria cliente'; end;
  execute 'reset role';

  -- ===== O dono =====
  perform set_config('request.jwt.claims', '{"role":"authenticated","email":"ledurbanoce@gmail.com"}', true);
  execute 'set local role authenticated';
  select count(*) into n from artes; r := r || case when n > 0 then E'\nok  dono vê o acervo (' || n || ' artes)' else E'\nATENÇÃO dono não viu artes' end;
  select count(*) into n from clientes; r := r || E'\nok  dono vê ' || n || ' cliente(s)';
  execute 'reset role';

  -- ===== Configurações =====
  select count(*) into n from storage.buckets where id = 'artes' and public = false and file_size_limit is not null;
  r := r || case when n = 1 then E'\nok  pasta de artes privada e com limite de tamanho' else E'\nFALHA pasta de artes sem proteção completa' end;
  select count(*) into n from pg_tables where schemaname = 'public' and tablename in ('clientes','contratos','lancamentos','custos_fixos','leads','artes','documentos','caixa_ajustes') and rowsecurity;
  r := r || E'\nok  ' || n || ' de 8 tabelas com RLS ligado';

  raise exception 'RESULTADO DO TESTE (nada foi gravado):%', r;
end $$;
