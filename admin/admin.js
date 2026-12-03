// LED URBANO — área restrita. Dados no Supabase; acesso só para usuários logados (RLS no banco).
(function () {
  "use strict";
  var C = window.LEDURBANO_CONFIG || {};
  var $ = function (s) { return document.querySelector(s); };
  if (!C.url || C.url.indexOf("SEU_") === 0 || !window.supabase) {
    document.body.innerHTML = '<div class="wrap"><h1>Área restrita em configuração</h1><p>Falta ligar o banco de dados (admin/config.js).</p></div>';
    return;
  }
  var sb = window.supabase.createClient(C.url, C.anonKey);
  var COTAS_VENDAVEIS = 18, COTAS_TOTAL = 20;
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
  var D = {};
  async function carregar() {
    var t = ["clientes", "contratos", "lancamentos", "custos_fixos", "leads"], res = await Promise.all(t.map(function (n) { return sb.from(n).select("*").order("created_at", { ascending: false, nullsFirst: false }); }));
    for (var i = 0; i < t.length; i++) { if (res[i].error) throw res[i].error; D[t[i]] = res[i].data || []; }
  }
  var cliNome = function (id) { var c = D.clientes.find(function (x) { return x.id === id; }); return c ? c.empresa : "—"; };
  var ativos = function () { return D.contratos.filter(function (c) { return c.status === "ativo" && (!c.fim || c.fim >= hoje); }); };
  var lancStatus = function (l) { return l.pago_em ? "pago" : (l.vencimento < hoje ? "vencido" : "pendente"); };

  // ---------- Formulários ----------
  var FORMS = {
    clientes: { tit: "Cliente", campos: [["empresa", "Empresa / nome", "text", 1], ["contato", "Responsável"], ["whatsapp", "WhatsApp"], ["email", "E-mail", "email"], ["segmento", "Segmento"], ["documento", "CPF/CNPJ"], ["obs", "Observações", "textarea"]] },
    contratos: { tit: "Contrato / anúncio", campos: [["cliente_id", "Cliente", "cliente", 1], ["plano", "Plano", ["mensal", "trimestral", "anual", "fundador", "avulsa15", "outro"], 1], ["cotas", "Cotas", "number", 1], ["valor_mensal", "Valor mensal (R$)", "money", 1], ["inicio", "Início", "date", 1], ["fim", "Fim", "date"], ["vencimento_dia", "Dia de vencimento", "number"], ["status", "Status", ["proposta", "ativo", "pausado", "encerrado"], 1], ["cota_numero", "Posição no ciclo (1–18)", "number"], ["arte_status", "Arte", ["pendente", "em_producao", "aprovada", "no_ar"]], ["arte_url", "Link do arquivo da arte"], ["obs", "Observações", "textarea"]] },
    receber: { tabela: "lancamentos", tit: "Conta a receber", fixo: { tipo: "receita" }, campos: [["descricao", "Descrição", "text", 1], ["categoria", "Categoria", CAT_REC, 1], ["cliente_id", "Cliente", "cliente"], ["valor", "Valor (R$)", "money", 1], ["vencimento", "Vencimento", "date", 1], ["pago_em", "Recebido em", "date"], ["obs", "Observações", "textarea"]] },
    pagar: { tabela: "lancamentos", tit: "Conta a pagar", fixo: { tipo: "despesa" }, campos: [["descricao", "Descrição", "text", 1], ["categoria", "Categoria", CAT_DESP, 1], ["fornecedor", "Fornecedor"], ["valor", "Valor (R$)", "money", 1], ["vencimento", "Vencimento", "date", 1], ["pago_em", "Pago em", "date"], ["obs", "Observações", "textarea"]] },
    custos: { tabela: "custos_fixos", tit: "Custo fixo mensal", campos: [["descricao", "Descrição", "text", 1], ["categoria", "Categoria", CAT_DESP, 1], ["valor", "Valor mensal (R$)", "money", 1], ["dia_vencimento", "Dia de vencimento", "number"], ["ativo", "Ativo", "bool"]] },
    leads: { tit: "Lead / negociação", campos: [["empresa", "Empresa", "text", 1], ["contato", "Contato"], ["whatsapp", "WhatsApp"], ["email", "E-mail", "email"], ["plano", "Plano de interesse", ["", "mensal", "trimestral", "anual", "fundador", "avulsa15"]], ["valor_mensal", "Valor mensal (R$)", "money"], ["status", "Etapa", ["novo", "em_contato", "ganho", "perdido"], 1], ["proxima_acao", "Próxima ação"], ["retorno", "Data de retorno", "date"], ["proposta", "Nº da proposta"], ["obs", "Observações", "textarea"]] }
  };
  function abrir(tipo, reg, depois) {
    var F = FORMS[tipo], tabela = F.tabela || tipo, box = $("#dlg-campos"); reg = reg || {};
    $("#dlg-tit").textContent = (reg.id ? "Editar " : "Novo: ") + F.tit; box.innerHTML = ""; $("#dlg-msg").textContent = "";
    F.campos.forEach(function (c) {
      var nome = c[0], rot = c[1], t = c[2] || "text", obr = c[3], v = reg[nome], el;
      var lab = document.createElement("label"); lab.textContent = rot + (obr ? " *" : ""); if (t === "textarea") lab.className = "full";
      if (Array.isArray(t) || t === "cliente") {
        el = document.createElement("select");
        var ops = t === "cliente" ? [["", "—"]].concat(D.clientes.map(function (x) { return [x.id, x.empresa]; })) : t.map(function (x) { return [x, x ? x.replace(/_/g, " ") : "—"]; });
        ops.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; el.appendChild(op); });
        el.value = v == null ? (t === "cliente" ? "" : (Array.isArray(t) ? t[0] : "")) : v;
      } else if (t === "textarea") { el = document.createElement("textarea"); el.value = v || ""; }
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
    var ex = $("#dlg-excluir"); ex.hidden = !reg.id;
    ex.onclick = async function () { if (!confirm("Excluir este registro? Não dá para desfazer.")) return; var r = await sb.from(tabela).delete().eq("id", reg.id); if (r.error) return erroDlg(r.error); $("#dlg").close(); await recarregar(); };
    $("#dlg-cancelar").onclick = function () { $("#dlg").close(); };
    $("#dlg-form").onsubmit = async function (e) {
      e.preventDefault(); var dados = Object.assign({}, F.fixo || {});
      box.querySelectorAll("[name]").forEach(function (el) {
        var v = el.value, t = el.dataset.t;
        if (v === "") v = null; else if (t === "number" || t === "money") v = Number(v); else if (t === "bool") v = v === "true";
        dados[el.name] = v;
      });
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
      k("Leads", D.leads.filter(function (l) { return l.status === "novo" || l.status === "em_contato"; }).length + " abertos", "conversão " + conv.toFixed(0) + "%") + k("Potencial máximo", brl(COTAS_VENDAVEIS * 280), "18 cotas no plano mensal") + "</div>";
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
    if (oc / COTAS_VENDAVEIS < 0.7) A.push(["", "Ocupação abaixo de 70% (" + oc + " de 18 cotas). Priorize a prospecção."]);
    var proj = D.lancamentos.filter(function (l) { return !l.pago_em && l.vencimento <= addDias(hoje, 30); }).reduce(function (s, l) { return s + (l.tipo === "receita" ? 1 : -1) * Number(l.valor); }, 0);
    if (proj < 0) A.push(["r", "Saldo projetado negativo nos próximos 30 dias: " + brl(proj) + "."]);
    return A;
  }
  V.cotas = function () {
    var at = ativos(), mapa = {}; at.forEach(function (c) { if (c.cota_numero) mapa[c.cota_numero] = c; });
    var semPos = at.filter(function (c) { return !c.cota_numero; });
    var h = '<div class="cab"><h1>Cotas do painel</h1><span class="mini">Ciclo de 20 posições × 15 s (18 vendáveis + 2 reservadas)</span></div><div class="cotas">';
    for (var i = 1; i <= COTAS_TOTAL; i++) {
      if (i > COTAS_VENDAVEIS) { h += '<div class="cota reservada"><b>' + i + "</b>Reservada<br>compensações</div>"; continue; }
      var c = mapa[i]; h += c ? '<div class="cota ocupada"><b>' + i + "</b>" + esc(cliNome(c.cliente_id)) + "<br>até " + dbr(c.fim) + "</div>" : '<div class="cota"><b>' + i + "</b>Livre</div>";
    }
    h += "</div>"; if (semPos.length) h += '<p class="mini" style="margin-top:12px">Contratos ativos sem posição definida: ' + semPos.map(function (c) { return esc(cliNome(c.cliente_id)); }).join(", ") + ". Defina a posição no contrato.</p>";
    return h;
  };
  function lista(tipo, linhas, cols, extra) {
    var F = FORMS[tipo];
    var h = '<div class="cab"><h1>' + ({ contratos: "Contratos e anúncios", clientes: "Clientes", receber: "Contas a receber", pagar: "Contas a pagar", custos: "Custos fixos", leads: "Leads e negociações" })[tipo] + '</h1><div class="filtros"><input type="search" id="busca" placeholder="Buscar…">' + (extra || "") + '<button class="btn" id="novo">+ Novo</button></div></div>';
    h += '<div class="card tabela"><table><thead><tr>' + cols.map(function (c) { return "<th>" + c[0] + "</th>"; }).join("") + "</tr></thead><tbody>";
    h += linhas.length ? linhas.map(function (r) { return '<tr class="click" data-id="' + esc(r.id) + '">' + cols.map(function (c) { return "<td>" + c[1](r) + "</td>"; }).join("") + "</tr>"; }).join("") : '<tr><td colspan="' + cols.length + '" class="vazio">Nenhum registro ainda. Clique em “+ Novo”.</td></tr>';
    return h + "</tbody></table></div>";
  }
  var tag = function (t) { return '<span class="tag ' + esc(t) + '">' + esc(String(t || "").replace(/_/g, " ")) + "</span>"; };
  V.clientes = function () { return lista("clientes", D.clientes, [["Empresa", function (r) { return "<b>" + esc(r.empresa) + "</b>"; }], ["Responsável", function (r) { return esc(r.contato); }], ["WhatsApp", function (r) { return r.whatsapp ? '<a href="https://wa.me/55' + esc(String(r.whatsapp).replace(/\D/g, "").replace(/^55/, "")) + '" target="_blank" rel="noopener">' + esc(r.whatsapp) + "</a>" : ""; }], ["E-mail", function (r) { return esc(r.email); }], ["Segmento", function (r) { return esc(r.segmento); }], ["Contratos ativos", function (r) { return ativos().filter(function (c) { return c.cliente_id === r.id; }).length; }]]); };
  V.contratos = function () { return lista("contratos", D.contratos, [["Cliente", function (r) { return "<b>" + esc(cliNome(r.cliente_id)) + "</b>"; }], ["Plano", function (r) { return esc((PLANOS[r.plano] || [r.plano])[0]); }], ["Cotas", function (r) { return r.cotas; }], ["Posição", function (r) { return r.cota_numero || "—"; }], ["Valor/mês", function (r) { return brl(r.valor_mensal); }], ["Período", function (r) { return dbr(r.inicio) + " a " + dbr(r.fim); }], ["Status", function (r) { return tag(r.status); }], ["Arte", function (r) { return tag(r.arte_status || "pendente"); }], ["", function (r) { return r.status === "ativo" ? '<button class="btn mini" data-gerar="' + esc(r.id) + '">Gerar cobranças</button>' : ""; }]]); };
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
  async function recarregar() { try { await carregar(); } catch (e) { $("#view").innerHTML = '<div class="card"><p class="msg err">Erro ao carregar os dados: ' + esc(e.message || e) + "</p></div>"; return; } desenhar(); }
  function desenhar() {
    $("#view").innerHTML = (V[atual] || V.painel)();
    document.querySelectorAll("#nav a").forEach(function (a) { a.classList.toggle("on", a.dataset.v === atual); });
    var tipo = atual === "painel" || atual === "cotas" ? null : atual, tabela = tipo && (FORMS[tipo].tabela || tipo);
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
    document.querySelectorAll("[data-gerar]").forEach(function (b) { b.addEventListener("click", function () { gerarCobrancas(b.dataset.gerar); }); });
    document.querySelectorAll("[data-converter]").forEach(function (b) { b.addEventListener("click", function () { converter(b.dataset.converter); }); });
    var gf = $("#gerar-fixos"); if (gf) gf.addEventListener("click", lancarFixos);
  }
  async function rota() { atual = (location.hash || "#painel").slice(1); if (!V[atual]) atual = "painel"; await recarregar(); }
  window.addEventListener("hashchange", function () { if (!$("#app").hidden) { atual = (location.hash || "#painel").slice(1); if (!V[atual]) atual = "painel"; desenhar(); } });
  iniciar();
})();
