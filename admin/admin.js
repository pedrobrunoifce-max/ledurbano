// LED URBANO — área restrita. Dados no Supabase; acesso só para usuários logados (RLS no banco).
(function () {
  "use strict";
  // Impede que a área restrita seja aberta dentro de outro site (clickjacking)
  if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.innerHTML = ""; } return; }
  var C = window.LEDURBANO_CONFIG || {};
  var $ = function (s) { return document.querySelector(s); };
  if (!C.url || C.url.indexOf("SEU_") === 0 || !window.supabase) {
    document.body.innerHTML = '<div class="wrap"><h1>Área restrita em configuração</h1><p>Falta ligar o banco de dados (admin/config.js).</p></div>';
    return;
  }
  var sb = window.supabase.createClient(C.url, C.anonKey);
  var COTAS_VENDAVEIS = 30, COTAS_TOTAL = 30;
  var hoje = new Date().toISOString().slice(0, 10);
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var brl = function (n) { return (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
  var dbr = function (s) { return s ? String(s).slice(0, 10).split("-").reverse().join("/") : ""; };
  var addDias = function (s, n) { var d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  var addMeses = function (s, n) { var d = new Date(s + "T12:00:00"), dia = d.getDate(); d.setMonth(d.getMonth() + n); if (d.getDate() !== dia) d.setDate(0); return d.toISOString().slice(0, 10); };
  var mesAtual = hoje.slice(0, 7);
  var PLANOS = { mensal: ["Mensal", 280, 1], trimestral: ["Trimestral", 230, 3], anual: ["Anual", 190, 12], fundador: ["Fundador (anual)", 190, 12], avulsa15: ["Campanha 15 dias", 220, 0.5], outro: ["Outro", 0, 1] };
  var CAT_DESP = ["Energia elétrica", "Internet e conectividade", "Localização", "Manutenção", "Marketing e vendas", "Criação de conteúdo", "Software", "Tributos", "Administrativo", "Reserva técnica", "Equipamento", "Outros"];
  var CAT_REC = ["Mensalidade", "Criação de arte", "Troca extra", "Campanha avulsa", "Outros"];

  // ---------- Login ----------
  async function iniciar() {
    var r = await sb.auth.getSession();
    if (r.data.session && definirSenha) { $("#nova-senha").hidden = false; $("#login").hidden = true; return; }
    if (r.data.session) { if (location.hash.indexOf("access_token") >= 0) history.replaceState(null, "", location.pathname); mostrarApp(); }
    else { $("#login").hidden = false; $("#app").hidden = true; }
  }
  $("#f-login").addEventListener("submit", async function (e) {
    e.preventDefault(); var m = $("#l-msg"); m.className = "msg"; m.textContent = "Entrando…";
    var r = await sb.auth.signInWithPassword({ email: $("#l-email").value.trim(), password: $("#l-senha").value });
    if (r.error) { m.className = "msg err"; m.textContent = "E-mail ou senha incorretos."; return; }
    $("#l-senha").value = ""; mostrarApp();
  });
  $("#l-esqueci").addEventListener("click", async function (e) {
    e.preventDefault(); var em = $("#l-email").value.trim(), m = $("#l-msg");
    if (!em) { m.className = "msg err"; m.textContent = "Digite seu e-mail acima e clique de novo."; return; }
    await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
    m.className = "msg ok"; m.textContent = "Se o e-mail estiver cadastrado, enviamos um link para criar nova senha.";
  });
  // Convite ou "esqueci a senha": o link do e-mail abre esta página e pede a nova senha.
  var definirSenha = /type=(invite|recovery)/.test(location.hash);
  sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") definirSenha = true; });
  $("#f-senha").addEventListener("submit", async function (e) {
    e.preventDefault(); var a = $("#s-1").value, b = $("#s-2").value, m = $("#s-msg");
    if (a.length < 10) { m.className = "msg err"; m.textContent = "Use pelo menos 10 caracteres."; return; }
    if (a !== b) { m.className = "msg err"; m.textContent = "As senhas não conferem."; return; }
    var r = await sb.auth.updateUser({ password: a });
    if (r.error) { m.className = "msg err"; m.textContent = "Não foi possível salvar: " + r.error.message; return; }
    definirSenha = false; $("#s-1").value = $("#s-2").value = ""; $("#nova-senha").hidden = true; history.replaceState(null, "", location.pathname); mostrarApp();
  });
  $("#sair").addEventListener("click", async function () { await sb.auth.signOut(); location.hash = ""; location.reload(); });
  function mostrarApp() { $("#login").hidden = true; $("#app").hidden = false; rota(); }

  // ---------- Dados ----------
  var TABELAS = ["clientes", "contratos", "lancamentos", "custos_fixos", "leads", "artes", "documentos", "caixa_ajustes"];
  var D = { clientes: [], contratos: [], lancamentos: [], custos_fixos: [], leads: [], artes: [], documentos: [], caixa_ajustes: [] }, carregado = false, falhas = [], URLS = {};
  async function carregar() {
    var res = await Promise.all(TABELAS.map(function (n) { return sb.from(n).select("*"); }));
    falhas = [];
    for (var i = 0; i < TABELAS.length; i++) {
      if (res[i].error) { falhas.push(TABELAS[i] + ": " + res[i].error.message); D[TABELAS[i]] = []; continue; }
      D[TABELAS[i]] = (res[i].data || []).sort(function (a, b) { return String(b.created_at || "").localeCompare(String(a.created_at || "")); });
    }
    var priv = D.artes.filter(function (a) { return a.storage_path; }).map(function (a) { return a.storage_path; });
    if (priv.length) { var s = await sb.storage.from("artes").createSignedUrls(priv, 3600); (s.data || []).forEach(function (x) { if (x.signedUrl) URLS[x.path] = x.signedUrl; }); }
    var docs = D.documentos.map(function (d) { return d.storage_path; }).filter(Boolean);
    if (docs.length) { var s2 = await sb.storage.from("documentos").createSignedUrls(docs, 3600); (s2.data || []).forEach(function (x) { if (x.signedUrl) URLS["doc:" + x.path] = x.signedUrl; }); }
    carregado = true;
  }
  var cliNome = function (id) { var c = D.clientes.find(function (x) { return x.id === id; }); return c ? c.empresa : "—"; };
  var ativos = function () { return D.contratos.filter(function (c) { return c.status === "ativo" && (!c.fim || c.fim >= hoje); }); };
  var lancStatus = function (l) { return l.pago_em ? "pago" : (l.vencimento < hoje ? "vencido" : "pendente"); };

  // ---------- Formulários ----------
  var FORMS = {
    clientes: { tit: "Cliente", campos: [["empresa", "Empresa / nome", "text", 1], ["contato", "Responsável"], ["whatsapp", "WhatsApp"], ["email", "E-mail", "email"], ["segmento", "Segmento"], ["documento", "CPF/CNPJ"], ["obs", "Observações", "textarea"]] },
    contratos: { tit: "Contrato / anúncio", campos: [["cliente_id", "Cliente", "cliente", 1], ["plano", "Plano", ["mensal", "trimestral", "anual", "fundador", "avulsa15", "outro"], 1], ["cotas", "Cotas", "number", 1], ["valor_mensal", "Valor mensal (R$)", "money", 1], ["inicio", "Início", "date", 1], ["fim", "Fim", "date"], ["vencimento_dia", "Dia de vencimento", "number"], ["status", "Status", ["proposta", "ativo", "pausado", "encerrado"], 1], ["cota_numero", "Posição no ciclo (1–30)", "number"], ["arte_status", "Arte", ["pendente", "em_producao", "aprovada", "no_ar"]], ["arte_url", "Link do arquivo da arte"], ["obs", "Observações", "textarea"]] },
    receber: { tabela: "lancamentos", tit: "Conta a receber", fixo: { tipo: "receita" }, campos: [["descricao", "Descrição", "text", 1], ["categoria", "Categoria", CAT_REC, 1], ["cliente_id", "Cliente", "cliente"], ["valor", "Valor (R$)", "money", 1], ["vencimento", "Vencimento", "date", 1], ["pago_em", "Recebido em", "date"], ["obs", "Observações", "textarea"]] },
    pagar: { tabela: "lancamentos", tit: "Conta a pagar", fixo: { tipo: "despesa" }, campos: [["descricao", "Descrição", "text", 1], ["categoria", "Categoria", CAT_DESP, 1], ["fornecedor", "Fornecedor"], ["valor", "Valor (R$)", "money", 1], ["vencimento", "Vencimento", "date", 1], ["pago_em", "Pago em", "date"], ["obs", "Observações", "textarea"]] },
    custos: { tabela: "custos_fixos", tit: "Custo fixo mensal", campos: [["descricao", "Descrição", "text", 1], ["categoria", "Categoria", CAT_DESP, 1], ["valor", "Valor mensal (R$)", "money", 1], ["dia_vencimento", "Dia de vencimento", "number"], ["ativo", "Ativo", "bool"]] },
    artes: { tit: "Arte", campos: [["titulo", "Título", "text", 1], ["tipo", "Tipo", ["arte_cliente", "video_painel", "video_reels", "video_feed", "post", "perfil", "logo", "folder", "apresentacao", "outro"], 1], ["status", "Status", ["aprovada", "no_ar", "rascunho", "arquivada"], 1], ["cliente_id", "Cliente", "cliente"], ["campanha", "Campanha"], ["formato", "Formato (ex.: 1080×2160 · 15 s)"], ["arquivo", "Arquivo (imagem, vídeo ou PDF)", "file"], ["arquivo_url", "…ou link do arquivo"], ["obs", "Observações", "textarea"]] },
    assinados: { tabela: "documentos", tit: "Contrato assinado", campos: [["titulo", "Título (ex.: Contrato anual – NortMotos)", "text", 1], ["tipo", "Tipo", ["contrato_assinado", "aditivo", "distrato", "comprovante", "outro"], 1], ["contrato_id", "Contrato da lista", "contrato"], ["cliente_id", "Cliente", "cliente"], ["assinado_em", "Assinado em", "date"], ["arquivo", "Arquivo assinado (PDF ou foto)", "file"], ["obs", "Observações", "textarea"]] },
    caixa: { tabela: "caixa_ajustes", tit: "Ajuste de caixa", campos: [["data", "Data", "date", 1], ["tipo", "Tipo", ["saldo_inicial", "aporte", "retirada", "ajuste_entrada", "ajuste_saida"], 1], ["descricao", "Descrição", "text", 1], ["valor", "Valor (R$)", "money", 1], ["obs", "Observações", "textarea"]] },
    leads: { tit: "Lead / negociação", campos: [["empresa", "Empresa", "text", 1], ["contato", "Contato"], ["whatsapp", "WhatsApp"], ["email", "E-mail", "email"], ["plano", "Plano de interesse", ["", "mensal", "trimestral", "anual", "fundador", "avulsa15"]], ["valor_mensal", "Valor mensal (R$)", "money"], ["status", "Etapa", ["novo", "em_contato", "ganho", "perdido"], 1], ["proxima_acao", "Próxima ação"], ["retorno", "Data de retorno", "date"], ["proposta", "Nº da proposta"], ["obs", "Observações", "textarea"]] }
  };
  function abrir(tipo, reg, depois) {
    var F = FORMS[tipo], tabela = F.tabela || tipo, box = $("#dlg-campos"); reg = reg || {};
    $("#dlg-tit").textContent = (reg.id ? "Editar " : "Novo: ") + F.tit; box.innerHTML = ""; $("#dlg-msg").textContent = "";
    F.campos.forEach(function (c) {
      var nome = c[0], rot = c[1], t = c[2] || "text", obr = c[3], v = reg[nome], el;
      var lab = document.createElement("label"); lab.textContent = rot + (obr ? " *" : ""); if (t === "textarea") lab.className = "full";
      if (Array.isArray(t) || t === "cliente" || t === "contrato") {
        el = document.createElement("select");
        var ops = t === "cliente" ? [["", "—"]].concat(D.clientes.map(function (x) { return [x.id, x.empresa]; })) : (t === "contrato" ? [["", "—"]].concat(D.contratos.map(function (x) { return [x.id, nomeContrato(x.id)]; })) : t.map(function (x) { return [x, x ? x.replace(/_/g, " ") : "—"]; }));
        ops.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; el.appendChild(op); });
        el.value = v == null ? (t === "cliente" || t === "contrato" ? "" : (Array.isArray(t) ? t[0] : "")) : v;
      } else if (t === "textarea") { el = document.createElement("textarea"); el.value = v || ""; }
      else if (t === "file") { el = document.createElement("input"); el.type = "file"; el.accept = tipo === "assinados" ? "application/pdf,image/*" : "image/*,video/*,application/pdf"; if (reg.storage_path) lab.title = "Já enviado. Escolha outro arquivo só se quiser trocar."; }
      else if (t === "bool") { el = document.createElement("select"); [["true", "Sim"], ["false", "Não"]].forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; el.appendChild(op); }); el.value = v === false ? "false" : "true"; }
      else { el = document.createElement("input"); el.type = t === "money" ? "number" : t; if (t === "money") el.step = "0.01"; el.value = v == null ? "" : v; }
      el.name = nome; el.dataset.t = Array.isArray(t) ? "sel" : t; if (obr) el.required = true; lab.appendChild(el); box.appendChild(lab);
    });
    if (tipo === "contratos") {
      var pl = box.querySelector("[name=plano]"), vm = box.querySelector("[name=valor_mensal]"), ini = box.querySelector("[name=inicio]"), fim = box.querySelector("[name=fim]"), ct = box.querySelector("[name=cotas]");
      if (!reg.id) { if (!ct.value) ct.value = 1; if (!ini.value) ini.value = hoje; }
      var auto = function () { var P = PLANOS[pl.value]; if (!P) return; if (P[1]) vm.value = P[1] * (Number(ct.value) || 1); if (ini.value) fim.value = pl.value === "avulsa15" ? addDias(ini.value, 14) : addDias(addMeses(ini.value, P[2]), -1); };
      pl.addEventListener("change", auto); ct.addEventListener("change", auto); ini.addEventListener("change", auto); if (!reg.id) auto();
    }
    if (tipo === "caixa" && !reg.id) { var dt = box.querySelector("[name=data]"); if (dt && !dt.value) dt.value = hoje; }
    if (tipo === "assinados" && !reg.id) { var ae = box.querySelector("[name=assinado_em]"); if (ae && !ae.value) ae.value = hoje; }
    var ex = $("#dlg-excluir"); ex.hidden = !reg.id;
    ex.onclick = async function () { if (!confirm("Excluir este registro? Não dá para desfazer.")) return; var r = await sb.from(tabela).delete().eq("id", reg.id); if (r.error) return erroDlg(r.error); if (tabela === "artes" && reg.storage_path) await sb.storage.from("artes").remove([reg.storage_path]); if (tabela === "documentos" && reg.storage_path) await sb.storage.from("documentos").remove([reg.storage_path]); $("#dlg").close(); await recarregar(); };
    $("#dlg-cancelar").onclick = function () { $("#dlg").close(); };
    $("#dlg-form").onsubmit = async function (e) {
      e.preventDefault(); var dados = Object.assign({}, F.fixo || {});
      var arquivo = null;
      box.querySelectorAll("[name]").forEach(function (el) {
        var v = el.value, t = el.dataset.t;
        if (t === "file") { arquivo = el.files && el.files[0]; return; }
        if (v === "") v = null; else if (t === "number" || t === "money") v = Number(v); else if (t === "bool") v = v === "true";
        dados[el.name] = v;
      });
      if (tipo === "assinados") {
        if (dados.contrato_id && !dados.cliente_id) { var cc = D.contratos.find(function (x) { return x.id === dados.contrato_id; }); if (cc) dados.cliente_id = cc.cliente_id; }
        if (arquivo) {
          if (arquivo.size > 20971520) return erroDlg("O arquivo passa de 20 MB. Diminua a foto ou salve o PDF em qualidade menor.");
          var md = $("#dlg-msg"); md.className = "msg"; md.textContent = "Enviando arquivo…";
          var cam = new Date().getFullYear() + "/" + Date.now() + "-" + arquivo.name.normalize("NFD").replace(/[^\w.\-]+/g, "_");
          var upd = await sb.storage.from("documentos").upload(cam, arquivo, { contentType: arquivo.type, upsert: false });
          if (upd.error) return erroDlg(upd.error);
          if (reg.storage_path) await sb.storage.from("documentos").remove([reg.storage_path]);
          dados.storage_path = cam; md.textContent = "";
        } else if (!reg.storage_path) return erroDlg("Escolha o arquivo do contrato assinado (PDF ou foto).");
      }
      if (tipo === "artes") {
        if (arquivo) {
          var m = $("#dlg-msg"); m.className = "msg"; m.textContent = "Enviando arquivo…";
          var caminho = new Date().getFullYear() + "/" + Date.now() + "-" + arquivo.name.normalize("NFD").replace(/[^\w.\-]+/g, "_");
          var up = await sb.storage.from("artes").upload(caminho, arquivo, { contentType: arquivo.type, upsert: false });
          if (up.error) return erroDlg(up.error);
          dados.storage_path = caminho; m.textContent = "";
        }
        if (!dados.storage_path && !dados.arquivo_url && !reg.storage_path) return erroDlg("Escolha um arquivo ou cole um link.");
      }
      var r = reg.id ? await sb.from(tabela).update(dados).eq("id", reg.id) : await sb.from(tabela).insert(dados);
      if (r.error) return erroDlg(r.error);
      $("#dlg").close(); await recarregar(); if (depois) depois();
    };
    $("#dlg").showModal();
  }
  function erroDlg(e) { var m = $("#dlg-msg"); m.className = "msg err"; m.textContent = "Erro: " + (e.message || e); }

  // ---------- Telas ----------
  var V = {};
  V.painel = function () {
    var at = ativos(), cotasOc = at.reduce(function (s, c) { return s + (c.cotas || 1); }, 0), mrr = at.reduce(function (s, c) { return s + Number(c.valor_mensal || 0); }, 0);
    var L = D.lancamentos, doMes = function (l) { return (l.pago_em || "").slice(0, 7) === mesAtual; };
    var recMes = L.filter(function (l) { return l.tipo === "receita" && doMes(l); }).reduce(function (s, l) { return s + Number(l.valor); }, 0);
    var despMes = L.filter(function (l) { return l.tipo === "despesa" && doMes(l); }).reduce(function (s, l) { return s + Number(l.valor); }, 0);
    var custoFixo = D.custos_fixos.filter(function (c) { return c.ativo !== false; }).reduce(function (s, c) { return s + Number(c.valor || 0); }, 0);
    var pend = function (tipo) { return L.filter(function (l) { return l.tipo === tipo && !l.pago_em; }); };
    var soma = function (a) { return a.reduce(function (s, l) { return s + Number(l.valor); }, 0); };
    var aReceber = pend("receita"), aPagar = pend("despesa"), vencRec = aReceber.filter(function (l) { return l.vencimento < hoje; });
    var vencidoTot = L.filter(function (l) { return l.tipo === "receita" && l.vencimento < hoje; }), inad = soma(vencidoTot) ? soma(vencRec) / soma(vencidoTot) * 100 : 0;
    var ocup = cotasOc / COTAS_VENDAVEIS * 100, lucroPrev = mrr - custoFixo;
    var leadsEnc = D.leads.filter(function (l) { return l.status === "ganho" || l.status === "perdido"; }), conv = leadsEnc.length ? D.leads.filter(function (l) { return l.status === "ganho"; }).length / leadsEnc.length * 100 : 0;
    var k = function (rot, val, sub, cls) { return '<div class="kpi ' + (cls || "") + '"><span>' + rot + "</span><b>" + val + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>"; };
    var h = '<div class="cab"><h1>Painel da empresa</h1><span class="mini">Atualizado agora · ' + dbr(hoje) + "</span></div>";
    h += '<div class="kpis">' + k("Anúncios ativos", at.length, cotasOc + " de " + COTAS_VENDAVEIS + " cotas ocupadas", "destaque") + k("Ocupação", ocup.toFixed(0) + "%", (COTAS_VENDAVEIS - cotasOc) + " cotas livres", ocup < 70 ? "ruim" : "bom") +
      k("Receita mensal contratada", brl(mrr), at.length ? "ticket médio " + brl(mrr / at.length) : "") + k("Custos fixos/mês", brl(custoFixo)) + k("Lucro mensal previsto", brl(lucroPrev), "contratada − custos fixos", lucroPrev >= 0 ? "bom" : "ruim") +
      k("Recebido no mês", brl(recMes)) + k("Pago no mês", brl(despMes)) + k("Lucro do mês (caixa)", brl(recMes - despMes), "", recMes - despMes >= 0 ? "bom" : "ruim") +
      k("A receber", brl(soma(aReceber)), aReceber.length + " lançamentos") + k("A pagar", brl(soma(aPagar)), aPagar.length + " lançamentos") + k("Inadimplência", inad.toFixed(0) + "%", brl(soma(vencRec)) + " vencido", inad > 0 ? "ruim" : "") +
      k("Leads", D.leads.filter(function (l) { return l.status === "novo" || l.status === "em_contato"; }).length + " abertos", "conversão " + conv.toFixed(0) + "%") + k("Potencial máximo", brl(COTAS_VENDAVEIS * 280), COTAS_VENDAVEIS + " cotas no plano mensal") + k("Artes no acervo", D.artes.filter(function (a) { return a.status !== "arquivada"; }).length, D.artes.filter(function (a) { return a.status === "no_ar"; }).length + " no ar agora") + "</div>";
    h += '<div class="card"><h3>Ocupação do painel</h3><div class="barra"><i style="width:' + Math.min(100, ocup) + '%"></i></div></div>';
    var al = alertas();
    h += '<div class="grid2"><div class="card"><h3>Alertas</h3>' + (al.length ? '<ul class="alertas">' + al.map(function (a) { return '<li class="' + a[0] + '">' + a[1] + "</li>"; }).join("") + "</ul>" : '<ul class="alertas"><li class="ok">Nada pendente. Tudo em dia.</li></ul>') + "</div>";
    var prox = L.filter(function (l) { return !l.pago_em && l.vencimento <= addDias(hoje, 15); }).sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; }).slice(0, 10);
    h += '<div class="card"><h3>Próximos vencimentos (15 dias)</h3>' + (prox.length ? '<div class="tabela"><table><tr><th>Vence</th><th>Tipo</th><th>Descrição</th><th>Valor</th></tr>' + prox.map(function (l) { return "<tr><td>" + dbr(l.vencimento) + '</td><td><span class="tag ' + (l.tipo === "receita" ? "ativo" : "pendente") + '">' + (l.tipo === "receita" ? "receber" : "pagar") + "</span></td><td>" + esc(l.descricao) + "</td><td>" + brl(l.valor) + "</td></tr>"; }).join("") + "</table></div>" : '<p class="vazio">Nenhum vencimento nos próximos 15 dias.</p>') + "</div></div>";
    return h;
  };
  function alertas() {
    var A = [], em = function (d, n) { return d && d >= hoje && d <= addDias(hoje, n); };
    D.contratos.filter(function (c) { return c.status === "ativo" && em(c.fim, 30); }).forEach(function (c) { A.push(["", "Contrato de <b>" + esc(cliNome(c.cliente_id)) + "</b> termina em " + dbr(c.fim) + ". Negocie a renovação."]); });
    D.lancamentos.filter(function (l) { return l.tipo === "receita" && !l.pago_em && l.vencimento < hoje; }).forEach(function (l) { A.push(["r", "Cobrança atrasada: <b>" + esc(l.descricao) + "</b> (" + brl(l.valor) + ", venceu " + dbr(l.vencimento) + ")."]); });
    D.lancamentos.filter(function (l) { return l.tipo === "receita" && !l.pago_em && em(l.vencimento, 3); }).forEach(function (l) { A.push(["", "Mensalidade vence em breve: <b>" + esc(l.descricao) + "</b> em " + dbr(l.vencimento) + ". Envie o lembrete."]); });
    D.lancamentos.filter(function (l) { return l.tipo === "despesa" && !l.pago_em && l.vencimento <= addDias(hoje, 3); }).forEach(function (l) { A.push([l.vencimento < hoje ? "r" : "", "Conta a pagar: <b>" + esc(l.descricao) + "</b> (" + brl(l.valor) + ") vence " + dbr(l.vencimento) + "."]); });
    D.leads.filter(function (l) { return (l.status === "novo") && l.created_at && (Date.now() - new Date(l.created_at).getTime()) > 48 * 3600e3; }).forEach(function (l) { A.push(["r", "Lead sem retorno há mais de 48 h: <b>" + esc(l.empresa) + "</b>."]); });
    D.leads.filter(function (l) { return l.status === "em_contato" && l.retorno && l.retorno <= hoje; }).forEach(function (l) { A.push(["", "Retorno agendado para hoje: <b>" + esc(l.empresa) + "</b> — " + esc(l.proxima_acao || "") + "."]); });
    D.contratos.filter(function (c) { return c.status === "ativo" && c.arte_status !== "no_ar"; }).forEach(function (c) { A.push(["", "Arte de <b>" + esc(cliNome(c.cliente_id)) + "</b> ainda não está no ar (" + esc((c.arte_status || "pendente").replace(/_/g, " ")) + ")."]); });
    var oc = ativos().reduce(function (s, c) { return s + (c.cotas || 1); }, 0);
    if (oc / COTAS_VENDAVEIS < 0.7) A.push(["", "Ocupação abaixo de 70% (" + oc + " de " + COTAS_VENDAVEIS + " cotas). Priorize a prospecção."]);
    var proj = D.lancamentos.filter(function (l) { return !l.pago_em && l.vencimento <= addDias(hoje, 30); }).reduce(function (s, l) { return s + (l.tipo === "receita" ? 1 : -1) * Number(l.valor); }, 0);
    if (proj < 0) A.push(["r", "Saldo projetado negativo nos próximos 30 dias: " + brl(proj) + "."]);
    return A;
  }
  V.cotas = function () {
    var at = ativos(), mapa = {}; at.forEach(function (c) { if (c.cota_numero) mapa[c.cota_numero] = c; });
    var semPos = at.filter(function (c) { return !c.cota_numero; });
    var h = '<div class="cab"><h1>Cotas do painel</h1><span class="mini">Ciclo de 30 posições × 15 s = 7 min 30 s (30 cotas vendáveis, ≈ 136 exibições/dia cada)</span></div><div class="cotas">';
    for (var i = 1; i <= COTAS_TOTAL; i++) {
      if (i > COTAS_VENDAVEIS) { h += '<div class="cota reservada"><b>' + i + "</b>Reservada<br>compensações</div>"; continue; }
      var c = mapa[i]; h += c ? '<div class="cota ocupada"><b>' + i + "</b>" + esc(cliNome(c.cliente_id)) + "<br>até " + dbr(c.fim) + "</div>" : '<div class="cota"><b>' + i + "</b>Livre</div>";
    }
    h += "</div>"; if (semPos.length) h += '<p class="mini" style="margin-top:12px">Contratos ativos sem posição definida: ' + semPos.map(function (c) { return esc(cliNome(c.cliente_id)); }).join(", ") + ". Defina a posição no contrato.</p>";
    return h;
  };
  function lista(tipo, linhas, cols, extra) {
    var F = FORMS[tipo];
    var h = '<div class="cab"><h1>' + ({ contratos: "Contratos e anúncios", clientes: "Clientes", receber: "Contas a receber", pagar: "Contas a pagar", custos: "Custos fixos", leads: "Leads e negociações", assinados: "Contratos assinados" })[tipo] + '</h1><div class="filtros"><input type="search" id="busca" placeholder="Buscar…">' + (extra || "") + '<button class="btn" id="novo">+ Novo</button></div></div>';
    h += '<div class="card tabela"><table><thead><tr>' + cols.map(function (c) { return "<th>" + c[0] + "</th>"; }).join("") + "</tr></thead><tbody>";
    h += linhas.length ? linhas.map(function (r) { return '<tr class="click" data-id="' + esc(r.id) + '">' + cols.map(function (c) { return "<td>" + c[1](r) + "</td>"; }).join("") + "</tr>"; }).join("") : '<tr><td colspan="' + cols.length + '" class="vazio">Nenhum registro ainda. Clique em “+ Novo”.</td></tr>';
    return h + "</tbody></table></div>";
  }
  var tag = function (t) { return '<span class="tag ' + esc(t) + '">' + esc(String(t || "").replace(/_/g, " ")) + "</span>"; };
  V.clientes = function () { return lista("clientes", D.clientes, [["Empresa", function (r) { return "<b>" + esc(r.empresa) + "</b>"; }], ["Responsável", function (r) { return esc(r.contato); }], ["WhatsApp", function (r) { return r.whatsapp ? '<a href="https://wa.me/55' + esc(String(r.whatsapp).replace(/\D/g, "").replace(/^55/, "")) + '" target="_blank" rel="noopener">' + esc(r.whatsapp) + "</a>" : ""; }], ["E-mail", function (r) { return esc(r.email); }], ["Segmento", function (r) { return esc(r.segmento); }], ["Contratos ativos", function (r) { return ativos().filter(function (c) { return c.cliente_id === r.id; }).length; }]]); };
  V.contratos = function () { return '<div class="card gerar-card"><div><b>Modelos de contrato</b><span class="mini">Veiculação publicitária (mensal, trimestral, anual, campanha) e permuta de serviços, no papel timbrado.</span></div><div class="botoes"><a class="btn" href="#gerador" data-ir-modelo="veiculacao">Gerar contrato de veiculação</a><a class="btn ghost" href="#gerador" data-ir-modelo="permuta">Gerar permuta</a></div></div>' + lista("contratos", D.contratos, [["Cliente", function (r) { return "<b>" + esc(cliNome(r.cliente_id)) + "</b>"; }], ["Plano", function (r) { return esc((PLANOS[r.plano] || [r.plano])[0]); }], ["Cotas", function (r) { return r.cotas; }], ["Posição", function (r) { return r.cota_numero || "—"; }], ["Valor/mês", function (r) { return brl(r.valor_mensal); }], ["Período", function (r) { return dbr(r.inicio) + " a " + dbr(r.fim); }], ["Status", function (r) { return tag(r.status); }], ["Arte", function (r) { return tag(r.arte_status || "pendente"); }], ["Assinado", function (r) { var d = D.documentos.find(function (x) { return x.contrato_id === r.id && x.tipo === "contrato_assinado"; }); var u = d && urlDoc(d); return d ? (u ? '<a class="btn mini" href="' + esc(u) + '" target="_blank" rel="noopener">Ver assinado</a>' : "✓") : '<button class="btn mini ghost" data-anexar="' + esc(r.id) + '">Anexar assinado</button>'; }], ["", function (r) { return r.status === "ativo" ? '<button class="btn mini" data-gerar="' + esc(r.id) + '">Gerar cobranças</button>' : ""; }]]); };
  function lanc(tipo) {
    var arr = D.lancamentos.filter(function (l) { return l.tipo === (tipo === "receber" ? "receita" : "despesa"); }).sort(function (a, b) { return a.vencimento < b.vencimento ? 1 : -1; });
    var f = sessionStorage.getItem("f-" + tipo) || "abertos";
    if (f === "abertos") arr = arr.filter(function (l) { return !l.pago_em; }); else if (f === "mes") arr = arr.filter(function (l) { return l.vencimento.slice(0, 7) === mesAtual || (l.pago_em || "").slice(0, 7) === mesAtual; });
    var sel = '<select id="filtro"><option value="abertos">Em aberto</option><option value="mes">Este mês</option><option value="todos">Todos</option></select>';
    var tot = arr.reduce(function (s, l) { return s + Number(l.valor); }, 0);
    var h = lista(tipo, arr, [["Vencimento", function (r) { return dbr(r.vencimento); }], ["Descrição", function (r) { return "<b>" + esc(r.descricao) + "</b>"; }], [tipo === "receber" ? "Cliente" : "Fornecedor", function (r) { return esc(tipo === "receber" ? cliNome(r.cliente_id) : (r.fornecedor || "")); }], ["Categoria", function (r) { return esc(r.categoria); }], ["Valor", function (r) { return brl(r.valor); }], ["Status", function (r) { return tag(lancStatus(r)); }], ["", function (r) { return r.pago_em ? dbr(r.pago_em) : '<button class="btn mini" data-pagar="' + esc(r.id) + '">' + (tipo === "receber" ? "Recebido" : "Pago") + "</button>"; }]], sel);
    return h.replace('<option value="' + f + '">', '<option value="' + f + '" selected>') + '<p class="mini">Total listado: <b>' + brl(tot) + "</b></p>";
  }
  V.receber = function () { return lanc("receber"); };
  V.pagar = function () { return lanc("pagar") + (D.custos_fixos.length ? '<p style="margin-top:10px"><button class="btn ghost" id="gerar-fixos">Lançar custos fixos deste mês</button></p>' : ""); };
  V.custos = function () { var tot = D.custos_fixos.filter(function (c) { return c.ativo !== false; }).reduce(function (s, c) { return s + Number(c.valor || 0); }, 0); return lista("custos", D.custos_fixos, [["Descrição", function (r) { return "<b>" + esc(r.descricao) + "</b>"; }], ["Categoria", function (r) { return esc(r.categoria); }], ["Valor/mês", function (r) { return brl(r.valor); }], ["Vence dia", function (r) { return r.dia_vencimento || "—"; }], ["Ativo", function (r) { return r.ativo === false ? "Não" : "Sim"; }]]) + '<p class="mini">Total de custos fixos ativos: <b>' + brl(tot) + "</b> por mês. Ponto de equilíbrio: <b>" + Math.ceil(tot / 190) + " cotas</b> no plano anual.</p>"; };
  var TIPO_ARTE = { video_painel: "Vídeo do painel", video_reels: "Reels", video_feed: "Vídeo do feed", post: "Post", perfil: "Foto de perfil", logo: "Logo", folder: "Folder", apresentacao: "Apresentação", arte_cliente: "Arte de cliente", outro: "Outro" };
  var seguro = function (u) { return /^(https?:|blob:)/i.test(String(u || "").trim()) ? u : ""; };
  var urlArte = function (a) { return seguro(a.storage_path ? URLS[a.storage_path] : a.arquivo_url); };
  var ehVideo = function (u) { return /\.(mp4|mov|webm)(\?|$)/i.test(u || ""); }, ehImg = function (u) { return /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u || ""); };
  V.artes = function () {
    var ft = sessionStorage.getItem("fa-tipo") || "", fs = sessionStorage.getItem("fa-status") || "ativas";
    var arr = D.artes.filter(function (a) { return (!ft || a.tipo === ft) && (fs === "todas" || (fs === "ativas" ? a.status !== "arquivada" : a.status === fs)); });
    var opT = '<option value="">Todos os tipos</option>' + Object.keys(TIPO_ARTE).map(function (k) { return '<option value="' + k + '"' + (k === ft ? " selected" : "") + ">" + TIPO_ARTE[k] + "</option>"; }).join("");
    var opS = [["ativas", "Sem arquivadas"], ["todas", "Todas"], ["no_ar", "No ar"], ["aprovada", "Aprovadas"], ["rascunho", "Rascunhos"], ["arquivada", "Arquivadas"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === fs ? " selected" : "") + ">" + o[1] + "</option>"; }).join("");
    var h = '<div class="cab"><h1>Artes</h1><div class="filtros"><input type="search" id="busca-arte" placeholder="Buscar arte, campanha, cliente…"><select id="fa-tipo">' + opT + '</select><select id="fa-status">' + opS + '</select><button class="btn" id="nova-arte">+ Nova arte</button></div></div>';
    h += '<p class="mini">' + arr.length + " de " + D.artes.length + " artes. Arte para o painel: vertical 1080×2160, até 15 s, sem som.</p>";
    if (!arr.length) return h + '<div class="card"><p class="vazio">Nenhuma arte com esses filtros.</p></div>';
    h += '<div class="galeria">' + arr.map(function (a) {
      var u = urlArte(a), mini = a.miniatura_url || (ehImg(u) ? u : ""), busca = [a.titulo, a.campanha, a.formato, TIPO_ARTE[a.tipo], a.cliente_id ? cliNome(a.cliente_id) : ""].join(" ").toLowerCase();
      var visual = mini ? '<img loading="lazy" src="' + esc(mini) + '" alt="">' : (ehVideo(u) ? '<video src="' + esc(u) + '#t=1" preload="metadata" muted></video>' : '<div class="sem-mini">' + esc(TIPO_ARTE[a.tipo] || "Arquivo") + "</div>");
      var extras = (a.extras || []).filter(function (x) { return seguro(x.url); }).map(function (x) { return '<a class="btn mini ghost" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.nome) + "</a>"; }).join("");
      return '<div class="arte" data-busca="' + esc(busca) + '"><a class="thumb" href="' + esc(u || "#") + '" target="_blank" rel="noopener">' + visual + (ehVideo(u) ? '<span class="play">▶</span>' : "") + "</a>" +
        '<div class="info"><b>' + esc(a.titulo) + '</b><span class="mini">' + esc(TIPO_ARTE[a.tipo] || a.tipo) + (a.campanha ? " · " + esc(a.campanha) : "") + (a.cliente_id ? " · " + esc(cliNome(a.cliente_id)) : "") + "</span>" +
        (a.formato ? '<span class="mini">' + esc(a.formato) + "</span>" : "") + "<div>" + tag(a.status) + "</div>" +
        '<div class="botoes">' + (u ? '<a class="btn mini" href="' + esc(u) + '" target="_blank" rel="noopener">Abrir</a>' : '<span class="mini">link expirado: recarregue</span>') + extras + '<button class="btn mini ghost" data-editar-arte="' + esc(a.id) + '">Editar</button></div></div></div>';
    }).join("") + "</div>";
    return h;
  };
  // ---------- gerador de contratos (modelos em modelos.js) ----------
  var LM = window.LU_MODELOS;
  var GD = {};            // dados do formulário em edição
  var addMes = function (iso, m) { if (!iso) return ""; var d = new Date(iso + "T12:00:00"); d.setMonth(d.getMonth() + m); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); };
  var amanha = function () { var d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
  var MESES_PLANO = { "Mensal": 1, "Trimestral": 3, "Anual": 12, "Campanha de 15 dias": 0.5, "Outro": 1 };
  var VALOR_PLANO = { "Mensal": "280,00", "Trimestral": "230,00", "Anual": "190,00", "Campanha de 15 dias": "220,00" };
  function modeloAtual() { var m = sessionStorage.getItem("modelo") || "veiculacao"; return LM && LM.MODELOS[m] ? m : "veiculacao"; }
  function iniciarGD(m) {
    GD = {}; var salvo = {}; try { salvo = JSON.parse(localStorage.getItem("lu-assinante") || "{}"); } catch (e) {}
    LM.MODELOS[m].campos.forEach(function (c) { GD[c[0]] = Array.isArray(c[2]) ? (c[3] || c[2][0]) : (c[3] || ""); });
    GD.led_assinante = salvo.nome || ""; GD.led_cpf = salvo.cpf || "";
    GD.inicio = amanha(); GD.assinatura = hoje;
    if (m === "veiculacao") GD.fim = addMes(GD.inicio, 12); else GD.fim = addMes(GD.inicio, parseInt(GD.meses, 10) || 6);
    GD.__modelo = m;
  }
  V.gerador = function () {
    if (!LM) return '<div class="card"><p class="msg err">Os modelos de contrato não carregaram. Recarregue a página.</p></div>';
    var m = modeloAtual(); if (GD.__modelo !== m) iniciarGD(m);
    var M = LM.MODELOS[m], grupos = {};
    M.campos.forEach(function (c) { (grupos[c[4]] = grupos[c[4]] || []).push(c); });
    var h = '<div class="cab"><h1>Gerar contrato</h1><div class="filtros"><a class="btn ghost" href="#contratos">← Contratos</a></div></div>';
    h += '<div class="modelos">' + Object.keys(LM.MODELOS).map(function (k) { var x = LM.MODELOS[k]; return '<button class="modelo' + (k === m ? " on" : "") + '" data-modelo="' + k + '"><b>' + esc(x.titulo) + "</b><span>" + esc(x.descricao) + "</span></button>"; }).join("") + "</div>";
    h += '<form id="form-contrato" class="card form-contrato" autocomplete="off">';
    Object.keys(grupos).forEach(function (g) {
      h += "<fieldset><legend>" + esc(g) + '</legend><div class="grade">';
      grupos[g].forEach(function (c) {
        var k = c[0], t = c[2], val = GD[k] == null ? "" : GD[k], campo;
        if (t === "cliente") campo = '<select name="' + k + '"><option value="">— digitar os dados abaixo —</option>' + D.clientes.slice().sort(function (a, b) { return String(a.empresa).localeCompare(String(b.empresa)); }).map(function (cl) { return '<option value="' + esc(cl.id) + '"' + (cl.id === val ? " selected" : "") + ">" + esc(cl.empresa) + "</option>"; }).join("") + "</select>";
        else if (Array.isArray(t)) campo = '<select name="' + k + '">' + t.map(function (o) { return "<option" + (o === val ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>";
        else if (t === "textarea") campo = '<textarea name="' + k + '" rows="3">' + esc(val) + "</textarea>";
        else campo = '<input name="' + k + '" type="' + (t === "date" ? "date" : (t === "number" ? "number" : "text")) + '"' + (t === "money" ? ' inputmode="decimal" placeholder="0,00"' : "") + ' value="' + esc(val) + '">';
        h += '<label class="' + (t === "textarea" || k === "c_end" || k === "cliente_id" ? "larga" : "") + '"><span>' + esc(c[1]) + "</span>" + campo + "</label>";
      });
      h += "</div></fieldset>";
    });
    if (m === "veiculacao") h += '<p class="mini">Total do contrato: <b id="total-contrato"></b></p>';
    h += '<label class="check"><input type="checkbox" name="__registrar"' + (GD.__registrar ? " checked" : "") + '> Registrar também na lista de contratos (como proposta)</label>';
    h += '<div class="acoes"><button type="submit" class="btn">Gerar contrato</button><button type="button" class="btn ghost" id="baixar-word">Baixar em Word</button><button type="button" class="btn ghost" id="em-branco">Modelo em branco</button><button type="button" class="btn ghost" id="limpar">Limpar</button></div>';
    h += '<p class="mini">O contrato abre numa nova aba, no papel timbrado, pronto para imprimir ou salvar em PDF. Os dados digitados aqui não ficam guardados no site; só o nome e o CPF de quem assina pela LED URBANO ficam lembrados neste aparelho.</p></form>';
    return h;
  };
  function lerForm() {
    var f = $("#form-contrato"); if (!f) return;
    f.querySelectorAll("[name]").forEach(function (el) { GD[el.name] = el.type === "checkbox" ? el.checked : el.value; });
  }
  function atualizarTotal() {
    var el = $("#total-contrato"); if (!el) return;
    var t = LM.num(GD.valor_mensal) * (parseInt(GD.parcelas, 10) || 0);
    el.textContent = t ? brl(t) + " (" + LM.extenso(t) + ")" : "—";
  }
  function abrirDoc(dados) {
    var nome = "Contrato " + (LM.MODELOS[GD.__modelo].titulo) + (dados.c_nome ? " - " + dados.c_nome : "");
    var w = window.open("", "_blank");
    if (!w) { alert("O navegador bloqueou a nova aba. Permita pop-ups para ledurbano.com.br e tente de novo."); return; }
    w.document.open(); w.document.write(LM.documento(GD.__modelo, dados, nome)); w.document.close(); ligarBarra(w);
  }
  function ligarBarra(w) { var p = w.document.getElementById("bt-imprimir"), b = w.document.getElementById("bt-word"); if (p) p.onclick = function () { w.print(); }; if (b) b.onclick = function () { window.LU_baixarWord(); }; }
  window.LU_baixarWord = function () {
    var html = LM.word(GD.__modelo, GD), blob = new Blob(["﻿", html], { type: "application/msword" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = ("Contrato_" + (GD.__modelo === "permuta" ? "Permuta" : "Veiculacao") + "_" + (GD.c_nome || "modelo")).normalize("NFD").replace(/[^\w-]+/g, "_") + ".doc";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  async function registrar() {
    if (!GD.__registrar) return;
    if (!GD.cliente_id) { alert("Para registrar na lista de contratos, escolha um cliente cadastrado no primeiro campo."); return; }
    var planoMap = { "Mensal": "mensal", "Trimestral": "trimestral", "Anual": "anual", "Campanha de 15 dias": "avulsa15" };
    var reg = { cliente_id: GD.cliente_id, plano: GD.__modelo === "permuta" ? "outro" : (planoMap[GD.plano] || "outro"), cotas: 1,
      valor_mensal: GD.__modelo === "permuta" ? 0 : LM.num(GD.valor_mensal), inicio: GD.inicio || null, fim: GD.fim || null,
      vencimento_dia: GD.__modelo === "permuta" ? null : (parseInt(GD.vencimento, 10) || null), status: "proposta",
      obs: GD.__modelo === "permuta" ? "Permuta: " + (GD.servico || "") + " (valor de referência " + brl(LM.num(GD.valor_ref)) + "/mês)" : ("Contrato gerado em " + dbr(hoje) + (/2/.test(GD.anuncios || "") ? ". 2 anúncios em dias alternados." : "")) };
    var r = await sb.from("contratos").insert(reg);
    if (r.error) alert("O contrato foi gerado, mas não consegui registrar na lista: " + r.error.message);
    else { GD.__registrar = false; await carregar(); }
  }
  function ligarGerador() {
    document.querySelectorAll("[data-modelo]").forEach(function (b) { b.onclick = function () { sessionStorage.setItem("modelo", b.dataset.modelo); desenhar(); }; });
    var f = $("#form-contrato"); if (!f) return;
    atualizarTotal();
    f.addEventListener("change", function (e) {
      var n = e.target.name; lerForm();
      if (n === "cliente_id" && GD.cliente_id) {
        var c = D.clientes.find(function (x) { return x.id === GD.cliente_id; });
        if (c) { GD.c_nome = c.empresa || ""; GD.c_doc = c.documento || ""; GD.c_tel = c.whatsapp || ""; GD.c_email = c.email || ""; if (c.contato && c.contato !== c.empresa) GD.c_rep = c.contato; desenhar(); return; }
      }
      if (n === "plano") { var mm = MESES_PLANO[GD.plano] || 1; if (VALOR_PLANO[GD.plano]) GD.valor_mensal = VALOR_PLANO[GD.plano]; GD.parcelas = String(Math.max(1, Math.round(mm))); GD.fim = GD.plano === "Campanha de 15 dias" ? (function () { var d = new Date(GD.inicio + "T12:00:00"); d.setDate(d.getDate() + 14); return d.toISOString().slice(0, 10); })() : addMes(GD.inicio, mm); desenhar(); return; }
      if (n === "inicio") { GD.fim = GD.__modelo === "permuta" ? addMes(GD.inicio, parseInt(GD.meses, 10) || 6) : (GD.plano === "Campanha de 15 dias" ? GD.fim : addMes(GD.inicio, MESES_PLANO[GD.plano] || 12)); desenhar(); return; }
      if (n === "meses") { GD.fim = addMes(GD.inicio, parseInt(GD.meses, 10) || 6); desenhar(); return; }
      if (n === "led_assinante" || n === "led_cpf") { try { localStorage.setItem("lu-assinante", JSON.stringify({ nome: GD.led_assinante, cpf: GD.led_cpf })); } catch (e2) {} }
      atualizarTotal();
    });
    f.addEventListener("input", function () { lerForm(); atualizarTotal(); });
    f.addEventListener("submit", function (e) { e.preventDefault(); lerForm(); abrirDoc(GD); registrar(); });
    $("#baixar-word").onclick = function () { lerForm(); window.LU_baixarWord(); };
    $("#em-branco").onclick = function () { var vazio = { __modelo: GD.__modelo, duracao: "10", frequencia: "todos os dias", meses: "", anuncios: "1 anúncio" }; var w = window.open("", "_blank"); if (!w) return alert("Permita pop-ups para abrir o modelo."); w.document.open(); w.document.write(LM.documento(GD.__modelo, vazio, "Modelo em branco")); w.document.close(); var b = w.document.getElementById("bt-word"); if (b) b.style.display = "none"; ligarBarra(w); };
    $("#limpar").onclick = function () { iniciarGD(GD.__modelo); desenhar(); };
  }
  // ---------- Contratos assinados ----------
  var TIPO_DOC = { contrato_assinado: "Contrato assinado", aditivo: "Aditivo", distrato: "Distrato", comprovante: "Comprovante", outro: "Outro" };
  var urlDoc = function (d) { return seguro(URLS["doc:" + d.storage_path]); };
  var nomeContrato = function (id) { var c = D.contratos.find(function (x) { return x.id === id; }); return c ? cliNome(c.cliente_id) + " · " + (PLANOS[c.plano] || [c.plano])[0] + " · " + dbr(c.inicio) + (c.fim ? " a " + dbr(c.fim) : "") : "—"; };
  V.assinados = function () {
    var arr = D.documentos.slice().sort(function (a, b) { return String(b.assinado_em || b.created_at).localeCompare(String(a.assinado_em || a.created_at)); });
    var h = lista("assinados", arr, [
      ["Assinado em", function (r) { return r.assinado_em ? dbr(r.assinado_em) : "—"; }],
      ["Documento", function (r) { return "<b>" + esc(r.titulo) + "</b><br><span class=\"mini\">" + esc(TIPO_DOC[r.tipo] || r.tipo) + "</span>"; }],
      ["Cliente", function (r) { return r.cliente_id ? esc(cliNome(r.cliente_id)) : "—"; }],
      ["Contrato", function (r) { return r.contrato_id ? esc(nomeContrato(r.contrato_id)) : "—"; }],
      ["Arquivo", function (r) { var u = urlDoc(r); return u ? '<a class="btn mini" href="' + esc(u) + '" target="_blank" rel="noopener">Abrir</a>' : '<span class="mini">recarregue a página</span>'; }]
    ]);
    return h + '<p class="mini">Os arquivos ficam numa pasta privada: só você, logado, consegue abrir. O link de cada arquivo vale por 1 hora; depois disso, recarregue a página.</p>';
  };

  // ---------- Fluxo de caixa ----------
  var SINAL_AJ = { saldo_inicial: 1, aporte: 1, ajuste_entrada: 1, retirada: -1, ajuste_saida: -1 };
  var NOME_AJ = { saldo_inicial: "Saldo inicial", aporte: "Aporte do dono", retirada: "Retirada do dono", ajuste_entrada: "Ajuste (entrada)", ajuste_saida: "Ajuste (saída)" };
  function movimentos() {
    var m = [];
    D.lancamentos.forEach(function (l) { if (l.pago_em) m.push({ data: l.pago_em.slice(0, 10), desc: l.descricao, cat: l.categoria, quem: l.tipo === "receita" ? (l.cliente_id ? cliNome(l.cliente_id) : "") : (l.fornecedor || ""), valor: (l.tipo === "receita" ? 1 : -1) * Number(l.valor || 0), origem: l.tipo === "receita" ? "Recebimento" : "Pagamento" }); });
    D.caixa_ajustes.forEach(function (a) { m.push({ data: String(a.data).slice(0, 10), desc: a.descricao, cat: NOME_AJ[a.tipo] || a.tipo, quem: "", valor: (SINAL_AJ[a.tipo] || 1) * Number(a.valor || 0), origem: NOME_AJ[a.tipo] || "Ajuste", aj: a.id }); });
    return m.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; });
  }
  V.caixa = function () {
    var k = function (rot, val, sub, cls) { return '<div class="kpi ' + (cls || "") + '"><span>' + rot + "</span><b>" + val + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>"; };
    var mov = movimentos(), saldo = 0; mov.forEach(function (x) { saldo += x.valor; x.saldo = saldo; });
    var soma = function (f) { return mov.filter(f).reduce(function (s, x) { return s + x.valor; }, 0); };
    var recebidoTotal = soma(function (x) { return x.origem === "Recebimento"; }), pagoTotal = -soma(function (x) { return x.origem === "Pagamento"; });
    var recMes = soma(function (x) { return x.origem === "Recebimento" && x.data.slice(0, 7) === mesAtual; }), pagMes = -soma(function (x) { return x.origem === "Pagamento" && x.data.slice(0, 7) === mesAtual; });
    var lim = addDias(hoje, 30), aRec = 0, aPag = 0, venc = 0;
    D.lancamentos.forEach(function (l) { if (l.pago_em) return; var v = Number(l.valor || 0); if (l.tipo === "receita") { if (l.vencimento <= lim) aRec += v; if (l.vencimento < hoje) venc += v; } else if (l.vencimento <= lim) aPag += v; });
    var h = '<div class="cab"><h1>Fluxo de caixa</h1><div class="filtros"><button class="btn ghost" id="novo">+ Ajuste de caixa</button></div></div>';
    h += '<div class="kpis">' + k("Em caixa agora", brl(saldo), "recebido − pago + ajustes", saldo >= 0 ? "destaque" : "alerta") +
      k("Já recebido (total)", brl(recebidoTotal), "desde o início") + k("Já pago (total)", brl(pagoTotal), "desde o início") +
      k("Recebido este mês", brl(recMes), "pago este mês: " + brl(pagMes)) +
      k("A receber em 30 dias", brl(aRec), venc ? "vencido: " + brl(venc) : "nada vencido") + k("A pagar em 30 dias", brl(aPag), "contas e custos lançados") +
      k("Caixa previsto em 30 dias", brl(saldo + aRec - aPag), "se tudo for pago em dia", saldo + aRec - aPag >= 0 ? "" : "alerta") + "</div>";
    if (!mov.length) h += '<div class="card"><p>Ainda não há movimento. Comece com <b>+ Ajuste de caixa → Saldo inicial</b> (quanto a empresa tem hoje). Depois, ao marcar uma cobrança como recebida em <a href="#receber">A receber</a> ou uma conta como paga em <a href="#pagar">A pagar</a>, ela entra aqui sozinha.</p></div>';
    // meses: 11 anteriores, o atual e 3 seguintes (previsão)
    var meses = [], d0 = addMeses(mesAtual + "-01", -11);
    for (var i = 0; i < 15; i++) meses.push(addMeses(d0, i).slice(0, 7));
    var antes = mov.filter(function (x) { return x.data.slice(0, 7) < meses[0]; }).reduce(function (s, x) { return s + x.valor; }, 0), acum = antes, maxv = 1;
    var linhas = meses.map(function (mm) {
      var futuro = mm > mesAtual, ent = 0, sai = 0;
      if (!futuro) mov.forEach(function (x) { if (x.data.slice(0, 7) === mm) { if (x.valor >= 0) ent += x.valor; else sai -= x.valor; } });
      if (mm >= mesAtual) D.lancamentos.forEach(function (l) { if (l.pago_em || l.vencimento.slice(0, 7) !== mm) return; if (l.tipo === "receita") ent += Number(l.valor || 0) * (futuro ? 1 : 0) || 0; else sai += Number(l.valor || 0) * (futuro ? 1 : 0) || 0; });
      acum += ent - sai; maxv = Math.max(maxv, ent, sai);
      return { mm: mm, ent: ent, sai: sai, res: ent - sai, saldo: acum, futuro: futuro };
    }).filter(function (x, i, arr) { return x.ent || x.sai || x.mm >= mesAtual || arr.slice(0, i).some(function (y) { return y.ent || y.sai; }); });
    var nomeMes = function (mm) { var p = mm.split("-"); return ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(p[1]) - 1] + "/" + p[0].slice(2); };
    h += '<div class="card"><h2>Mês a mês</h2><p class="mini">Meses passados: o que de fato entrou e saiu. Meses futuros (em cinza): o que já está lançado para vencer.</p><div class="barras">' + linhas.map(function (x) {
      return '<div class="mes' + (x.futuro ? " futuro" : "") + '"><div class="pilha"><i class="ent" style="height:' + (x.ent / maxv * 100).toFixed(1) + '%" title="Entradas ' + brl(x.ent) + '"></i><i class="sai" style="height:' + (x.sai / maxv * 100).toFixed(1) + '%" title="Saídas ' + brl(x.sai) + '"></i></div><span>' + nomeMes(x.mm) + "</span></div>";
    }).join("") + '</div><div class="legenda"><span><i class="ent"></i> Entradas</span><span><i class="sai"></i> Saídas</span></div>';
    h += '<div class="tabela"><table><thead><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Resultado</th><th>Saldo no fim do mês</th></tr></thead><tbody>' + linhas.slice().reverse().map(function (x) {
      return "<tr" + (x.futuro ? ' class="futuro"' : "") + "><td>" + nomeMes(x.mm) + (x.futuro ? " (previsto)" : (x.mm === mesAtual ? " (atual)" : "")) + "</td><td class=\"pos\">" + brl(x.ent) + '</td><td class="neg">' + brl(x.sai) + '</td><td class="' + (x.res >= 0 ? "pos" : "neg") + '">' + brl(x.res) + "</td><td><b>" + brl(x.saldo) + "</b></td></tr>";
    }).join("") + "</tbody></table></div></div>";
    h += '<div class="card tabela"><h2>Extrato do caixa</h2><table><thead><tr><th>Data</th><th>Movimento</th><th>Descrição</th><th>Cliente / fornecedor</th><th>Valor</th><th>Saldo</th></tr></thead><tbody>' +
      (mov.length ? mov.slice().reverse().slice(0, 200).map(function (x) { return "<tr" + (x.aj ? ' class="click" data-id="' + esc(x.aj) + '"' : "") + "><td>" + dbr(x.data) + "</td><td>" + esc(x.origem) + "</td><td><b>" + esc(x.desc) + '</b><br><span class="mini">' + esc(x.cat || "") + "</span></td><td>" + esc(x.quem || "") + '</td><td class="' + (x.valor >= 0 ? "pos" : "neg") + '">' + brl(x.valor) + "</td><td>" + brl(x.saldo) + "</td></tr>"; }).join("") : '<tr><td colspan="6" class="vazio">Sem movimentos.</td></tr>') +
      '</tbody></table><p class="mini">Clique num ajuste para editar. Recebimentos e pagamentos são editados em A receber e A pagar.</p></div>';
    return h;
  };
  V.leads = function () { return lista("leads", D.leads, [["Data", function (r) { return dbr(r.created_at); }], ["Empresa", function (r) { return "<b>" + esc(r.empresa) + "</b>"; }], ["Contato", function (r) { return esc(r.contato); }], ["WhatsApp", function (r) { return r.whatsapp ? '<a href="https://wa.me/55' + esc(String(r.whatsapp).replace(/\D/g, "").replace(/^55/, "")) + '" target="_blank" rel="noopener">' + esc(r.whatsapp) + "</a>" : ""; }], ["Plano", function (r) { return esc(r.plano); }], ["Valor/mês", function (r) { return r.valor_mensal ? brl(r.valor_mensal) : ""; }], ["Etapa", function (r) { return tag(r.status); }], ["Próxima ação", function (r) { return esc(r.proxima_acao) + (r.retorno ? " · " + dbr(r.retorno) : ""); }], ["", function (r) { return r.status !== "ganho" ? '<button class="btn mini" data-converter="' + esc(r.id) + '">Virar cliente</button>' : ""; }]]); };

  // ---------- Ações ----------
  async function gerarCobrancas(id) {
    var c = D.contratos.find(function (x) { return x.id === id; }); if (!c) return;
    var existentes = D.lancamentos.filter(function (l) { return l.contrato_id === id && l.tipo === "receita"; }).map(function (l) { return l.vencimento; });
    var itens = [], fim = c.fim || addMeses(c.inicio, 1), d = c.inicio, n = 0;
    if (c.plano === "avulsa15") itens.push({ v: c.inicio, valor: c.valor_mensal });
    else while (d <= fim && n < 24) { var dia = c.vencimento_dia ? d.slice(0, 8) + String(c.vencimento_dia).padStart(2, "0") : d; itens.push({ v: dia, valor: c.valor_mensal }); d = addMeses(c.inicio, ++n); }
    var novos = itens.filter(function (i) { return existentes.indexOf(i.v) < 0; }).map(function (i, k) { return { tipo: "receita", categoria: "Mensalidade", descricao: "Mensalidade " + (PLANOS[c.plano] || [c.plano])[0] + " — " + cliNome(c.cliente_id) + " (" + dbr(i.v).slice(3) + ")", valor: i.valor, vencimento: i.v, cliente_id: c.cliente_id, contrato_id: c.id }; });
    if (!novos.length) return alert("As cobranças deste contrato já foram geradas.");
    if (!confirm("Gerar " + novos.length + " cobrança(s) de " + brl(c.valor_mensal) + "?")) return;
    var r = await sb.from("lancamentos").insert(novos); if (r.error) return alert(r.error.message); await recarregar();
  }
  async function lancarFixos() {
    var ativosF = D.custos_fixos.filter(function (c) { return c.ativo !== false && Number(c.valor) > 0; });
    var novos = ativosF.map(function (c) { return { tipo: "despesa", categoria: c.categoria, descricao: c.descricao + " (" + mesAtual.split("-").reverse().join("/") + ")", valor: c.valor, vencimento: mesAtual + "-" + String(c.dia_vencimento || 10).padStart(2, "0") }; })
      .filter(function (n) { return !D.lancamentos.some(function (l) { return l.tipo === "despesa" && l.descricao === n.descricao; }); });
    if (!novos.length) return alert("Os custos fixos deste mês já foram lançados (ou estão com valor zero).");
    if (!confirm("Lançar " + novos.length + " conta(s) a pagar deste mês?")) return;
    var r = await sb.from("lancamentos").insert(novos); if (r.error) return alert(r.error.message); await recarregar();
  }
  async function converter(id) {
    var l = D.leads.find(function (x) { return x.id === id; }); if (!l) return;
    var r = await sb.from("clientes").insert({ empresa: l.empresa, contato: l.contato, whatsapp: l.whatsapp, email: l.email, segmento: l.segmento }).select().single(); if (r.error) return alert(r.error.message);
    await sb.from("leads").update({ status: "ganho" }).eq("id", id); await recarregar();
    location.hash = "contratos";
    abrir("contratos", { cliente_id: r.data.id, plano: l.plano || "mensal", cotas: l.cotas || 1, valor_mensal: l.valor_mensal, inicio: hoje, status: "ativo" });
  }

  // ---------- Rotas ----------
  var atual = "painel";
  async function recarregar() {
    $("#view").innerHTML = '<p class="mini">Carregando…</p>';
    try { await carregar(); } catch (e) { falhas = ["conexão: " + (e.message || e)]; carregado = true; }
    desenhar();
  }
  function desenhar() {
    if (!carregado) return;
    var aviso = falhas.length ? '<div class="card"><p class="msg err">Parte dos dados não carregou (' + esc(falhas.join(" · ")) + '). <a href="#" id="tentar">Tentar de novo</a></p></div>' : "";
    try { $("#view").innerHTML = aviso + (V[atual] || V.painel)(); }
    catch (e) { console.error(e); $("#view").innerHTML = aviso + '<div class="card"><p class="msg err">Não foi possível montar esta tela: ' + esc(e.message || e) + '</p></div>'; }
    var tn = $("#tentar"); if (tn) tn.onclick = function (e) { e.preventDefault(); recarregar(); };
    document.querySelectorAll("#nav a").forEach(function (a) { a.classList.toggle("on", a.dataset.v === atual); });
    var tipo = atual === "painel" || atual === "cotas" || atual === "artes" || atual === "gerador" ? null : atual, tabela = tipo && (FORMS[tipo].tabela || tipo);
    var novo = $("#novo"); if (novo) novo.onclick = function () { abrir(tipo); };
    document.querySelectorAll("tr.click").forEach(function (tr) {
      tr.addEventListener("click", function (e) {
        if (e.target.closest("button,a")) return;
        var reg = D[tabela].find(function (x) { return x.id === tr.dataset.id; }); if (reg) abrir(tipo, reg);
      });
    });
    var busca = $("#busca"); if (busca) busca.addEventListener("input", function () { var q = busca.value.toLowerCase(); document.querySelectorAll("tr.click").forEach(function (tr) { tr.hidden = q && tr.textContent.toLowerCase().indexOf(q) < 0; }); });
    var filtro = $("#filtro"); if (filtro) filtro.addEventListener("change", function () { sessionStorage.setItem("f-" + atual, filtro.value); desenhar(); });
    document.querySelectorAll("[data-pagar]").forEach(function (b) { b.addEventListener("click", async function () { var r = await sb.from("lancamentos").update({ pago_em: hoje }).eq("id", b.dataset.pagar); if (r.error) return alert(r.error.message); await recarregar(); }); });
    document.querySelectorAll("[data-anexar]").forEach(function (b) { b.addEventListener("click", function () { var c = D.contratos.find(function (x) { return x.id === b.dataset.anexar; }); if (c) abrir("assinados", { contrato_id: c.id, cliente_id: c.cliente_id, tipo: "contrato_assinado", assinado_em: hoje, titulo: "Contrato " + (PLANOS[c.plano] || [c.plano])[0] + " – " + cliNome(c.cliente_id) }); }); });
    document.querySelectorAll("[data-gerar]").forEach(function (b) { b.addEventListener("click", function () { gerarCobrancas(b.dataset.gerar); }); });
    document.querySelectorAll("[data-converter]").forEach(function (b) { b.addEventListener("click", function () { converter(b.dataset.converter); }); });
    var gf = $("#gerar-fixos"); if (gf) gf.addEventListener("click", lancarFixos);
    var na = $("#nova-arte"); if (na) na.onclick = function () { abrir("artes"); };
    document.querySelectorAll("[data-ir-modelo]").forEach(function (b) { b.addEventListener("click", function () { sessionStorage.setItem("modelo", b.dataset.irModelo); }); });
    if (atual === "gerador") ligarGerador();
    document.querySelectorAll("[data-editar-arte]").forEach(function (b) { b.addEventListener("click", function () { var reg = D.artes.find(function (x) { return x.id === b.dataset.editarArte; }); if (reg) abrir("artes", reg); }); });
    ["fa-tipo", "fa-status"].forEach(function (id) { var el = $("#" + id); if (el) el.addEventListener("change", function () { sessionStorage.setItem(id, el.value); desenhar(); }); });
    var ba = $("#busca-arte"); if (ba) ba.addEventListener("input", function () { var q = ba.value.toLowerCase(); document.querySelectorAll(".arte").forEach(function (c) { c.hidden = q && c.dataset.busca.indexOf(q) < 0; }); });
  }
  async function rota() { atual = (location.hash || "#painel").slice(1); if (!V[atual]) atual = "painel"; await recarregar(); }
  window.addEventListener("hashchange", function () { if (!$("#app").hidden) { atual = (location.hash || "#painel").slice(1); if (!V[atual]) atual = "painel"; if (carregado) desenhar(); else recarregar(); } });
  iniciar();
})();
