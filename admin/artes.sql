-- Acervo de artes da LED URBANO
alter table custos_fixos add column if not exists created_at timestamptz default now();
create table if not exists artes (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  tipo text not null default 'outro' check (tipo in ('video_painel','video_reels','video_feed','post','perfil','logo','folder','apresentacao','arte_cliente','outro')),
  campanha text,
  cliente_id uuid references clientes(id) on delete set null,
  formato text,
  arquivo_url text,
  storage_path text,
  miniatura_url text,
  extras jsonb not null default '[]'::jsonb,
  status text not null default 'aprovada' check (status in ('rascunho','aprovada','no_ar','arquivada')),
  obs text,
  created_at timestamptz default now(),
  check (arquivo_url is not null or storage_path is not null)
);
alter table artes enable row level security;
drop policy if exists "dono_tudo" on artes;
create policy "dono_tudo" on artes for all to authenticated using (true) with check (true);
grant select, insert, update, delete on artes to authenticated;
-- Pasta privada para enviar novas artes (só usuário logado vê)
insert into storage.buckets (id, name, public) values ('artes','artes',false) on conflict (id) do nothing;
drop policy if exists "artes_dono_select" on storage.objects;
drop policy if exists "artes_dono_insert" on storage.objects;
drop policy if exists "artes_dono_update" on storage.objects;
drop policy if exists "artes_dono_delete" on storage.objects;
create policy "artes_dono_select" on storage.objects for select to authenticated using (bucket_id = 'artes');
create policy "artes_dono_insert" on storage.objects for insert to authenticated with check (bucket_id = 'artes');
create policy "artes_dono_update" on storage.objects for update to authenticated using (bucket_id = 'artes');
create policy "artes_dono_delete" on storage.objects for delete to authenticated using (bucket_id = 'artes');
-- Artes já criadas (só insere se o acervo estiver vazio)
insert into artes (titulo,tipo,campanha,formato,arquivo_url,miniatura_url,status,extras,obs)
select * from (values
('Natal 2026 — painel (versão final, foto da cidade)','video_painel','Natal 2026','1080×2160 · 15 s · sem áudio','https://ledurbano.com.br/acervo/videos/LED_URBANO_Natal_v4_PAINEL_15s_1080x2160_sem_audio.mp4','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_Natal_v4_PAINEL_15s_1080x2160_sem_audio.jpg','aprovada','[]'::jsonb,null),
('Natal 2026 — painel (1ª versão, bola de Natal)','video_painel','Natal 2026','1080×2160 · 15 s · sem áudio','https://ledurbano.com.br/acervo/videos/LED_URBANO_Natal_PAINEL_15s_1080x2160_sem_audio.mp4','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_Natal_PAINEL_15s_1080x2160_sem_audio.jpg','arquivada','[]'::jsonb,null),
('Anuncie aqui — painel','video_painel','Anuncie aqui','1080×2160 · 15 s · sem áudio','https://ledurbano.com.br/acervo/videos/VIDEO_Anuncie_Aqui_PAINEL_15s_1080x2160_sem_audio.mp4','https://ledurbano.com.br/acervo/miniaturas/VIDEO_Anuncie_Aqui_PAINEL_15s_1080x2160_sem_audio.jpg','aprovada','[]'::jsonb,null),
('Anuncie aqui — Reels com música (sem planos)','video_reels','Anuncie aqui','1080×1920 · 28,8 s · com música','https://ledurbano.com.br/acervo/videos/LED_URBANO_Reels_Anuncie_Aqui_29s_1080x1920.mp4','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_Reels_Anuncie_Aqui_29s_1080x1920.jpg','aprovada','[]'::jsonb,null),
('Anuncie aqui — Reels (versão com planos)','video_reels','Anuncie aqui','1080×1920 · 32 s · com música','https://ledurbano.com.br/acervo/videos/VIDEO_Anuncie_Aqui_VERTICAL_1080x1920.mp4','https://ledurbano.com.br/acervo/miniaturas/VIDEO_Anuncie_Aqui_VERTICAL_1080x1920.jpg','arquivada','[]'::jsonb,null),
('Anuncie em 3 passos — vídeo do feed','video_feed','Instagram','1080×1350 · vídeo','https://ledurbano.com.br/acervo/videos/LED_URBANO_insta_video2_feed_3passos_1080x1350.mp4','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_insta_video2_feed_3passos_1080x1350.jpg','aprovada','[]'::jsonb,null),
('Post 1 — apresentação (aprovado)','post','Instagram','1080×1350 (arquivo 2160×2700)','https://ledurbano.com.br/acervo/imagens/LED_URBANO_post1_apresentacao.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_post1_apresentacao.jpg','aprovada','[]'::jsonb,'Aprovado pelo titular. Legenda: "Chegou uma nova forma de divulgação em Moraújo!"'),
('Post 2 — motivos para anunciar','post','Instagram','1080×1350 (arquivo 2160×2700)','https://ledurbano.com.br/acervo/imagens/LED_URBANO_post2_anuncie.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_post2_anuncie.jpg','aprovada','[]'::jsonb,null),
('Foto de perfil do Instagram','perfil','Instagram','1080×1080','https://ledurbano.com.br/acervo/imagens/LED_URBANO_insta_perfil_1080x1080.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_insta_perfil_1080x1080.jpg','aprovada','[]'::jsonb,null),
('Carrossel de apresentação 1/5','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_apresentacao_carrossel_1_de_5.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_apresentacao_carrossel_1_de_5.jpg','aprovada','[]'::jsonb,null),
('Carrossel de apresentação 2/5','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_apresentacao_carrossel_2_de_5.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_apresentacao_carrossel_2_de_5.jpg','aprovada','[]'::jsonb,null),
('Carrossel de apresentação 3/5','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_apresentacao_carrossel_3_de_5.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_apresentacao_carrossel_3_de_5.jpg','aprovada','[]'::jsonb,null),
('Carrossel de apresentação 4/5','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_apresentacao_carrossel_4_de_5.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_apresentacao_carrossel_4_de_5.jpg','aprovada','[]'::jsonb,null),
('Carrossel de apresentação 5/5','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_apresentacao_carrossel_5_de_5.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_apresentacao_carrossel_5_de_5.jpg','aprovada','[]'::jsonb,null),
('1ª série — post 1','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_insta_post1_1080x1350.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_insta_post1_1080x1350.jpg','arquivada','[]'::jsonb,null),
('1ª série — post 2','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_insta_post2_1080x1350.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_insta_post2_1080x1350.jpg','arquivada','[]'::jsonb,null),
('1ª série — post 3','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_insta_post3_1080x1350.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_insta_post3_1080x1350.jpg','arquivada','[]'::jsonb,null),
('1ª série — Anunciante Fundador','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_insta_post4_fundador_1080x1350.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_insta_post4_fundador_1080x1350.jpg','arquivada','[]'::jsonb,null),
('1ª série — guia da arte','post','Instagram','1080×1350','https://ledurbano.com.br/acervo/imagens/LED_URBANO_insta_post5_guia_arte_1080x1350.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_insta_post5_guia_arte_1080x1350.jpg','arquivada','[]'::jsonb,null),
('Foto de perfil do WhatsApp','perfil','WhatsApp','imagem','https://ledurbano.com.br/acervo/imagens/LED_URBANO_whatsapp_perfil.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_whatsapp_perfil.jpg','aprovada','[]'::jsonb,null),
('Status do WhatsApp','post','WhatsApp','imagem vertical','https://ledurbano.com.br/acervo/imagens/LED_URBANO_whatsapp_status.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_whatsapp_status.jpg','aprovada','[]'::jsonb,null),
('Logo com fundo Noite','logo','Identidade visual','PNG + SVG + PDF','https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_com_fundo_noite.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_logo_com_fundo_noite.jpg','aprovada','[{"nome": "SVG (vetor)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_com_fundo_noite.svg"}, {"nome": "PDF (gráfica)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_com_fundo_noite.pdf"}]'::jsonb,null),
('Logo para fundo escuro','logo','Identidade visual','PNG + SVG + PDF','https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_para_fundo_escuro.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_logo_para_fundo_escuro.jpg','aprovada','[{"nome": "SVG (vetor)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_para_fundo_escuro.svg"}, {"nome": "PDF (gráfica)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_para_fundo_escuro.pdf"}]'::jsonb,null),
('Logo para fundo claro','logo','Identidade visual','PNG + SVG + PDF','https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_para_fundo_claro.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_logo_para_fundo_claro.jpg','aprovada','[{"nome": "SVG (vetor)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_para_fundo_claro.svg"}, {"nome": "PDF (gráfica)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_para_fundo_claro.pdf"}]'::jsonb,null),
('Símbolo para fundo escuro','logo','Identidade visual','PNG + SVG + PDF','https://ledurbano.com.br/acervo/logos/LED_URBANO_simbolo_para_fundo_escuro.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_simbolo_para_fundo_escuro.jpg','aprovada','[{"nome": "SVG (vetor)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_simbolo_para_fundo_escuro.svg"}, {"nome": "PDF (gráfica)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_simbolo_para_fundo_escuro.pdf"}]'::jsonb,null),
('Símbolo para fundo claro','logo','Identidade visual','PNG + SVG + PDF','https://ledurbano.com.br/acervo/logos/LED_URBANO_simbolo_para_fundo_claro.png','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_simbolo_para_fundo_claro.jpg','aprovada','[{"nome": "SVG (vetor)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_simbolo_para_fundo_claro.svg"}, {"nome": "PDF (gráfica)", "url": "https://ledurbano.com.br/acervo/logos/LED_URBANO_simbolo_para_fundo_claro.pdf"}]'::jsonb,null),
('Guia da arte para o painel (folder)','folder','Material comercial','PDF A4','https://ledurbano.com.br/acervo/docs/LED_URBANO_Guia_da_Arte_Painel.pdf','https://ledurbano.com.br/acervo/miniaturas/LED_URBANO_Guia_da_Arte_Painel.jpg','aprovada','[]'::jsonb,null),
('Apresentação comercial (slides)','apresentacao','Material comercial','Slides no Claude — exporta PDF/PowerPoint','https://claude.ai/artifact/3nTRxJfo1NZ4NGVFhxKWTE',null,'aprovada','[]'::jsonb,'Abre no Claude (precisa estar logado na sua conta).')
) v(titulo,tipo,campanha,formato,arquivo_url,miniatura_url,status,extras,obs)
where not exists (select 1 from artes);
select count(*) as artes_no_acervo from artes;
