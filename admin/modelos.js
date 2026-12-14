// LED URBANO — modelos de contrato da área restrita.
// Gera o contrato em papel timbrado, pronto para imprimir/salvar em PDF ou baixar em Word.
// Dados pessoais (CPF de quem assina, dados de clientes) NÃO ficam neste arquivo: são digitados no formulário.
(function () {
  "use strict";
  var EMP = {
    nome: "LED URBANO", cnpj: "69.570.740/0001-60",
    end: "Rua Trinta e Um de Março, nº 1A, Centro, Moraújo – CE, CEP 62480-000",
    tel: "(85) 93618-3043", email: "ledurbanoce@gmail.com", insta: "@ledurbano_outdoor", site: "ledurbano.com.br",
    painel: "Av. Prefeito Raimundo Benício, s/n, Centro, Moraújo – CE",
    logo: "https://ledurbano.com.br/acervo/logos/LED_URBANO_logo_para_fundo_claro.svg"
  };
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var tem = function (x) { return x != null && String(x).trim() !== ""; };
  var v = function (x, larg) { return tem(x) ? esc(x) : '<span class="b">' + "_".repeat(larg || 28) + "</span>"; };
  var num = function (x) { if (typeof x === "number") return x; var s = String(x || "").replace(/[^\d,.-]/g, ""); if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", "."); return parseFloat(s) || 0; };
  var brl = function (n) { return (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var dbr = function (s) { return tem(s) ? String(s).slice(0, 10).split("-").reverse().join("/") : ""; };
  var dext = function (s) { if (!tem(s)) return "____ de ____________________ de ________"; var p = String(s).slice(0, 10).split("-"); return Number(p[2]) + " de " + MESES[Number(p[1]) - 1] + " de " + p[0]; };

  // ---------- valor por extenso (reais e centavos) ----------
  var U = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
  var DZ = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
  var CT = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
  function ate999(n) {
    if (n === 0) return ""; if (n === 100) return "cem";
    var c = Math.floor(n / 100), r = n % 100, p = [];
    if (c) p.push(CT[c]);
    if (r) { if (r < 20) p.push(U[r]); else { var d = Math.floor(r / 10), u = r % 10; p.push(DZ[d] + (u ? " e " + U[u] : "")); } }
    return p.join(" e ");
  }
  function inteiro(n) {
    if (n === 0) return "zero";
    var mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), r = n % 1000, p = [];
    if (mi) p.push(mi === 1 ? "um milhão" : ate999(mi) + " milhões");
    if (mil) p.push(mil === 1 ? "mil" : ate999(mil) + " mil");
    if (r) p.push(ate999(r));
    if (p.length > 1) { var ult = p.pop(); return p.join(", ") + ((r && (r < 100 || r % 100 === 0)) ? " e " : " ") + ult; }
    return p[0];
  }
  function extenso(valor) {
    var t = Math.round(num(valor) * 100), re = Math.floor(t / 100), ce = t % 100, s = "";
    if (re) s = inteiro(re) + (re === 1 ? " real" : ((re % 1e6 === 0) ? " de reais" : " reais"));
    if (ce) s += (s ? " e " : "") + inteiro(ce) + (ce === 1 ? " centavo" : " centavos");
    return s || "zero real";
  }
  var dinheiro = function (x) { return tem(x) && num(x) > 0 ? "<b>" + brl(num(x)) + "</b> (" + extenso(x) + ")" : '<span class="b">R$ ____________ (__________________________)</span>'; };
  var nExt = function (n) { n = parseInt(n, 10); return n > 0 ? n + " (" + inteiro(n) + ")" : "____"; };

  // ---------- campos dos formulários ----------
  // [chave, rótulo, tipo, padrão/opções, grupo]
  var COMUNS_LED = [
    ["led_assinante", "Quem assina pela LED URBANO", "text", "", "LED URBANO"],
    ["led_cpf", "CPF de quem assina pela LED URBANO", "text", "", "LED URBANO"]
  ];
  var MODELOS = {
    veiculacao: {
      titulo: "Veiculação publicitária",
      descricao: "Planos Mensal, Trimestral, Anual ou campanha curta. Para clientes que pagam pelo anúncio.",
      campos: [
        ["cliente_id", "Puxar dados de um cliente cadastrado", "cliente", "", "Contratante"],
        ["c_nome", "Nome / razão social", "text", "", "Contratante"],
        ["c_doc", "CPF / CNPJ", "text", "", "Contratante"],
        ["c_end", "Endereço completo", "text", "", "Contratante"],
        ["c_tel", "Telefone / WhatsApp", "text", "", "Contratante"],
        ["c_email", "E-mail", "text", "", "Contratante"],
        ["c_rep", "Representante legal (se empresa)", "text", "", "Contratante"],
        ["plano", "Plano", ["Mensal", "Trimestral", "Anual", "Campanha de 15 dias", "Outro"], "Anual", "Plano e valores"],
        ["valor_mensal", "Valor por mês (R$)", "money", "190,00", "Plano e valores"],
        ["parcelas", "Número de parcelas", "number", "12", "Plano e valores"],
        ["vencimento", "Dia de vencimento", ["05", "10", "15", "20"], "05", "Plano e valores"],
        ["pagamento", "Forma de pagamento", ["Pix ou boleto", "Pix", "Boleto"], "Pix ou boleto", "Plano e valores"],
        ["inicio", "Início da veiculação", "date", "", "Veiculação"],
        ["fim", "Fim da veiculação", "date", "", "Veiculação"],
        ["anuncios", "Quantidade de anúncios", ["1 anúncio", "2 anúncios em dias alternados"], "1 anúncio", "Veiculação"],
        ["duracao", "Duração máxima do anúncio (segundos)", "number", "10", "Veiculação"],
        ["posicao", "Posição no ciclo (opcional)", "text", "", "Veiculação"],
        ["obs", "Observações (entram no contrato)", "textarea", "", "Veiculação"],
        ["assinatura", "Data da assinatura", "date", "", "Assinaturas"]
      ].concat(COMUNS_LED)
    },
    permuta: {
      titulo: "Permuta de serviços",
      descricao: "Troca de anúncio por um produto ou serviço (internet, combustível, material etc.), sem pagamento em dinheiro.",
      campos: [
        ["cliente_id", "Puxar dados de um cliente cadastrado", "cliente", "", "Empresa parceira"],
        ["c_nome", "Razão social", "text", "", "Empresa parceira"],
        ["c_doc", "CNPJ / CPF", "text", "", "Empresa parceira"],
        ["c_end", "Endereço completo", "text", "", "Empresa parceira"],
        ["c_tel", "Telefone / WhatsApp", "text", "", "Empresa parceira"],
        ["c_email", "E-mail", "text", "", "Empresa parceira"],
        ["c_rep", "Representante (deixe em branco para preencher à mão)", "text", "", "Empresa parceira"],
        ["c_rep_cpf", "CPF do representante (opcional)", "text", "", "Empresa parceira"],
        ["servico", "O que a empresa parceira fornece", "textarea", "", "A troca"],
        ["local_servico", "Onde / como é fornecido", "text", "", "A troca"],
        ["valor_ref", "Valor de referência por mês (R$)", "money", "", "A troca"],
        ["frequencia", "Frequência do anúncio", ["todos os dias", "em dias alternados"], "todos os dias", "A troca"],
        ["duracao", "Duração máxima do anúncio (segundos)", "number", "10", "A troca"],
        ["meses", "Prazo (meses)", "number", "6", "Prazo"],
        ["inicio", "Início", "date", "", "Prazo"],
        ["fim", "Fim", "date", "", "Prazo"],
        ["obs", "Observações (entram no contrato)", "textarea", "", "Prazo"],
        ["assinatura", "Data da assinatura", "date", "", "Assinaturas"]
      ].concat(COMUNS_LED)
    }
  };

  // ---------- partes comuns do texto ----------
  function parteLED(d) {
    return "<p><b>" + "LED URBANO" + ":</b> LED URBANO, inscrita no CNPJ sob o nº " + EMP.cnpj + ", com sede na " + EMP.end + ", telefone " + EMP.tel + ", e-mail " + EMP.email + ", neste ato representada por " + v(d.led_assinante, 30) + ", CPF " + v(d.led_cpf, 16) + ".</p>";
  }
  function parteOutra(rotulo, d) {
    return "<p><b>" + rotulo + ":</b> " + v(d.c_nome, 36) + ", inscrito(a) no CPF/CNPJ sob o nº " + v(d.c_doc, 20) + ", com endereço em " + v(d.c_end, 50) + ", telefone " + v(d.c_tel, 16) + ", e-mail " + v(d.c_email, 26) + (tem(d.c_rep) || d.__rep ? ", neste ato representado(a) por " + v(d.c_rep, 30) + (tem(d.c_rep_cpf) ? ", CPF " + esc(d.c_rep_cpf) : (d.__rep ? ", CPF " + v("", 16) : "")) : "") + ".</p>";
  }
  function assinaturas(d, outro, outroNome) {
    var linha = function (a, b) { return '<div class="ass"><div class="linha"></div><b>' + a + "</b><span>" + b + "</span></div>"; };
    return '<p class="local">Moraújo – CE, ' + dext(d.assinatura) + ".</p>" +
      '<div class="assinaturas">' + linha("LED URBANO", (tem(d.led_assinante) ? esc(d.led_assinante) : "Nome: ______________________") + (tem(d.led_cpf) ? " – CPF " + esc(d.led_cpf) : " – CPF ______________")) +
      linha(esc(outroNome || outro), tem(d.c_rep) ? "Representante: " + esc(d.c_rep) + (tem(d.c_rep_cpf) ? " – CPF " + esc(d.c_rep_cpf) : "") : (tem(d.c_doc) ? "CPF/CNPJ " + esc(d.c_doc) : "CPF/CNPJ ______________")) + "</div>" +
      '<p class="test"><b>Testemunhas:</b></p><div class="assinaturas t">' + linha("1.", "Nome: ____________________ CPF: ______________") + linha("2.", "Nome: ____________________ CPF: ______________") + "</div>";
  }
  var CONTEUDO_PROIBIDO = "conteúdo ilegal, ofensivo, discriminatório, enganoso ou de conteúdo sexual, apostas sem autorização legal, propaganda eleitoral fora das regras da Justiça Eleitoral, anúncios de saúde fora das regras dos conselhos profissionais, ou uso de marca, imagem, música ou texto de terceiros sem autorização";
  function artePainel(d) {
    return "vídeo MP4 (H.264) ou imagem PNG/JPG, vertical, 1080 × 2160 pixels, com <b>duração máxima de " + nExt(d.duracao || 10) + " segundos</b> e sem áudio, já que o painel não reproduz som (falas devem ter legenda)";
  }

  // ---------- modelo 1: veiculação ----------
  MODELOS.veiculacao.html = function (d) {
    var vm = num(d.valor_mensal), np = parseInt(d.parcelas, 10) || 0, total = vm * (np || 0), dois = /2/.test(d.anuncios || "");
    var plano = d.plano || "____________";
    var h = "<h1>CONTRATO DE VEICULAÇÃO PUBLICITÁRIA</h1><p class=\"sub\">Anúncio em painel digital de LED – Plano " + esc(plano) + "</p>";
    h += "<p>Pelo presente instrumento particular, as partes abaixo qualificadas celebram este Contrato de Veiculação Publicitária, que se regerá pelas cláusulas a seguir.</p>";
    h += "<h2>Das partes</h2>" + parteLED(d).replace("<b>LED URBANO:</b>", "<b>CONTRATADA:</b>") + parteOutra("CONTRATANTE", d);
    h += "<h2>Cláusula 1ª – Do objeto</h2><p>1.1. O objeto deste contrato é a veiculação de " + (dois ? "2 (dois) anúncios" : "1 (um) anúncio") + " do CONTRATANTE no painel digital de LED da CONTRATADA (LED outdoor P5, 1 m de largura por 2 m de altura), instalado na " + EMP.painel + ".</p>";
    h += "<h2>Cláusula 2ª – Da veiculação</h2><p>2.1. O anúncio será exibido diariamente, das 5h30 às 22h30, em 1 (uma) posição fixa" + (tem(d.posicao) ? " (posição " + esc(d.posicao) + ")" : "") + " do ciclo de exibição do painel, composto por 30 (trinta) posições de até 15 (quinze) segundos, ou seja, cerca de 7 (sete) minutos e 30 (trinta) segundos por ciclo.</p>";
    h += "<p>2.2. A média estimada é de <b>136 (cento e trinta e seis) exibições por dia</b>. Este número é uma estimativa técnica, baseada no horário de funcionamento e no ciclo de exibição, e não representa garantia de público, de alcance ou de resultado comercial.</p>";
    if (dois) h += "<p>2.3. Este contrato contempla 2 (dois) anúncios do CONTRATANTE, exibidos em dias alternados na mesma posição: em um dia é exibido o Anúncio 1 e, no dia seguinte, o Anúncio 2, e assim sucessivamente durante toda a vigência. A média de exibições indicada acima refere-se ao anúncio exibido naquele dia.</p>";
    h += "<p>2." + (dois ? 4 : 3) + ". A veiculação começará em até 2 (dois) dias úteis após a aprovação da arte e o pagamento da primeira parcela.</p>";
    h += "<h2>Cláusula 3ª – Da arte do anúncio</h2><p>3.1. A arte deverá ser entregue no formato do painel: " + artePainel(d) + ".</p><p>3.2. Caso o CONTRATANTE não tenha a arte pronta, a CONTRATADA poderá criá-la a partir de R$ 80,00 (oitenta reais), ou outro valor combinado por escrito.</p><p>3.3. O CONTRATANTE terá direito a 1 (uma) troca de arte por mês, sem custo, pedida com 1 (um) dia útil de antecedência. Trocas extras custarão R$ 30,00 (trinta reais) cada.</p><p>3.4. O CONTRATANTE é o único responsável pelo conteúdo do anúncio e pelas ofertas nele anunciadas. A CONTRATADA poderá recusar " + CONTEUDO_PROIBIDO + ", informando o motivo para que seja feito o ajuste.</p>";
    h += "<h2>Cláusula 4ª – Do preço e do pagamento</h2><p>4.1. Pelo plano " + esc(plano) + ", o CONTRATANTE pagará " + dinheiro(vm) + " por mês" + (np > 1 ? ", em " + nExt(np) + " parcelas, totalizando " + dinheiro(total) : "") + ".</p>";
    h += "<p>4.2. O pagamento será feito por " + esc(d.pagamento || "Pix ou boleto") + ", com vencimento todo dia " + v(d.vencimento, 4) + " de cada mês. A primeira parcela deve ser paga antes do início da veiculação.</p>";
    h += "<p>4.3. Em caso de atraso, incidirão multa de 2% (dois por cento) e juros de 1% (um por cento) ao mês sobre o valor devido. Após 5 (cinco) dias de atraso, a veiculação poderá ser suspensa, ficando a posição reservada por 15 (quinze) dias. Após 30 (trinta) dias de atraso, a CONTRATADA poderá rescindir o contrato e cobrar a multa da Cláusula 8ª.</p>";
    h += "<h2>Cláusula 5ª – Das obrigações da CONTRATADA</h2><p>a) veicular o anúncio conforme a Cláusula 2ª;<br>b) manter o painel em funcionamento e fazer as trocas de arte nos prazos combinados;<br>c) enviar ao CONTRATANTE, quando solicitado, fotos ou vídeos datados do anúncio no painel como comprovação da veiculação;<br>d) compensar, com o mesmo número de dias ao fim do contrato, os dias em que o painel deixar de exibir o anúncio por falha técnica, manutenção ou falta de energia.</p>";
    h += "<h2>Cláusula 6ª – Das obrigações do CONTRATANTE</h2><p>a) pagar as parcelas nos vencimentos;<br>b) entregar a arte no formato da Cláusula 3ª;<br>c) garantir que tem o direito de uso de todas as marcas, imagens, músicas e textos do anúncio.</p>";
    h += "<h2>Cláusula 7ª – Do prazo e da renovação</h2><p>7.1. Este contrato vigora de <b>" + (tem(d.inicio) ? dbr(d.inicio) : "____/____/________") + " a " + (tem(d.fim) ? dbr(d.fim) : "____/____/________") + "</b>.</p>";
    h += "<p>7.2. " + (/mensal/i.test(plano) ? "O plano Mensal renova automaticamente a cada mês, salvo aviso por escrito de qualquer das partes com 15 (quinze) dias de antecedência." : "Até 15 (quinze) dias antes do fim, a CONTRATADA enviará proposta de renovação pela tabela vigente. A renovação depende de acordo por escrito.") + "</p>";
    h += "<h2>Cláusula 8ª – Da rescisão</h2><p>8.1. O CONTRATANTE poderá desistir sem custo em até 7 (sete) dias após a assinatura, desde que a veiculação ainda não tenha começado.</p>";
    h += "<p>8.2. " + (/mensal|15 dias/i.test(plano) ? "O CONTRATANTE poderá encerrar o contrato a qualquer momento, sem multa, com aviso por escrito de 15 (quinze) dias." : "Se o CONTRATANTE encerrar o contrato antes do prazo, pagará multa de 20% (vinte por cento) sobre o valor das parcelas que ainda faltam.") + "</p>";
    h += "<p>8.3. Se a CONTRATADA deixar de veicular o anúncio por mais de 10 (dez) dias seguidos sem compensar, o CONTRATANTE poderá rescindir o contrato sem multa.</p>";
    if (tem(d.obs)) h += "<h2>Cláusula 9ª – Observações</h2><p>" + esc(d.obs).replace(/\n/g, "<br>") + "</p>";
    var n = tem(d.obs) ? 10 : 9;
    h += "<h2>Cláusula " + n + "ª – Disposições gerais</h2><p>" + n + ".1. As partes tratarão os dados pessoais recebidos em razão deste contrato apenas para cumpri-lo, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p><p>" + n + ".2. Qualquer alteração deste contrato só terá validade se feita por escrito. As assinaturas poderão ser feitas em papel ou eletronicamente, inclusive pelo Gov.br.</p>";
    h += "<h2>Cláusula " + (n + 1) + "ª – Do foro</h2><p>" + (n + 1) + ".1. As partes elegem o foro da comarca a que pertence o município de Moraújo – CE para resolver qualquer questão sobre este contrato.</p>";
    h += "<p>E, por estarem de acordo, as partes assinam este contrato em 2 (duas) vias de igual teor.</p>" + assinaturas(d, "CONTRATANTE", tem(d.c_nome) ? d.c_nome.toUpperCase() : "CONTRATANTE");
    return h;
  };

  // ---------- modelo 2: permuta ----------
  MODELOS.permuta.html = function (d) {
    var vr = num(d.valor_ref), m = parseInt(d.meses, 10) || 0;
    d.__rep = true;
    var h = "<h1>CONTRATO DE PERMUTA DE SERVIÇOS</h1><p class=\"sub\">Publicidade em painel de LED em troca de produtos ou serviços</p>";
    h += "<p>Pelo presente instrumento particular, as partes abaixo qualificadas celebram este Contrato de Permuta de Serviços, que se regerá pelas cláusulas a seguir e, no que couber, pelo art. 533 do Código Civil.</p>";
    h += "<h2>Das partes</h2>" + parteLED(d).replace("<b>LED URBANO:</b>", "<b>PERMUTANTE 1 (LED URBANO):</b>") + parteOutra("PERMUTANTE 2 (PARCEIRA)", d);
    h += "<h2>Cláusula 1ª – Do objeto</h2><p>1.1. O objeto deste contrato é a troca de serviços entre as partes, sem pagamento em dinheiro, da seguinte forma:</p>";
    h += "<p class=\"rec\">a) a PARCEIRA fornecerá à LED URBANO: " + (tem(d.servico) ? "<b>" + esc(d.servico) + "</b>" : v("", 60)) + (tem(d.local_servico) ? ", " + esc(d.local_servico) : "") + ", sem cobrança durante a vigência deste contrato;</p>";
    h += "<p class=\"rec\">b) em troca, a LED URBANO veiculará <b>1 (um) anúncio da PARCEIRA, com duração de até " + nExt(d.duracao || 10) + " segundos, " + esc(d.frequencia || "todos os dias") + "</b>, no painel digital de LED instalado na " + EMP.painel + ".</p>";
    h += "<h2>Cláusula 2ª – Do valor de referência</h2><p>2.1. Para fins deste contrato, as partes atribuem ao que a PARCEIRA fornece o valor de " + dinheiro(vr) + " por mês" + (m && vr ? ", totalizando " + dinheiro(vr * m) + " nos " + nExt(m) + " meses de vigência" : "") + ".</p>";
    h += "<p>2.2. As partes atribuem à veiculação publicitária o mesmo valor mensal, de modo que as prestações se compensam integralmente e nenhuma das partes deverá pagar diferença à outra enquanto este contrato for cumprido.</p><p>2.3. O valor de referência serve também para o cálculo de compensações e de eventual rescisão antecipada. Cada parte é responsável pelos registros contábeis e fiscais da permuta, de acordo com a legislação aplicável ao seu regime tributário.</p>";
    h += "<h2>Cláusula 3ª – Da veiculação do anúncio</h2><p>3.1. O anúncio da PARCEIRA será exibido " + esc(d.frequencia || "todos os dias") + ", das 5h30 às 22h30, em 1 (uma) posição fixa do ciclo de exibição do painel, composto por 30 (trinta) posições de até 15 (quinze) segundos, ou seja, cerca de 7 (sete) minutos e 30 (trinta) segundos por ciclo.</p>";
    h += "<p>3.2. A média estimada é de <b>136 (cento e trinta e seis) exibições por dia de veiculação</b>. Este número é uma estimativa técnica e não representa garantia de público, de alcance ou de resultado comercial.</p><p>3.3. A veiculação começará em até 2 (dois) dias úteis após a entrega da arte aprovada pela LED URBANO.</p><p>3.4. A PARCEIRA terá direito a 1 (uma) troca de arte por mês, sem custo, pedida com 1 (um) dia útil de antecedência. Trocas extras custarão R$ 30,00 (trinta reais) cada, salvo acordo diferente.</p>";
    h += "<h2>Cláusula 4ª – Da arte do anúncio</h2><p>4.1. A arte deverá ser entregue no formato do painel: " + artePainel(d) + ".</p><p>4.2. Caso a PARCEIRA não tenha a arte pronta, a LED URBANO poderá criá-la a partir de R$ 80,00 (oitenta reais), ou outro valor combinado por escrito.</p><p>4.3. A PARCEIRA é a única responsável pelo conteúdo do anúncio. A LED URBANO poderá recusar " + CONTEUDO_PROIBIDO + ", informando o motivo para que seja feito o ajuste.</p>";
    h += "<h2>Cláusula 5ª – Das obrigações da PARCEIRA</h2><p>a) fornecer o que está descrito na Cláusula 1ª de forma contínua e com a qualidade habitual, sem cobrar da LED URBANO enquanto este contrato estiver em vigor;<br>b) prestar suporte e manutenção do que fornece, quando for o caso, sem custo;<br>c) entregar a arte do anúncio no formato da Cláusula 4ª;<br>d) avisar a LED URBANO, assim que possível, sobre interrupções programadas.</p>";
    h += "<h2>Cláusula 6ª – Das obrigações da LED URBANO</h2><p>a) veicular o anúncio da PARCEIRA conforme a Cláusula 3ª;<br>b) manter o painel em funcionamento e fazer as trocas de arte nos prazos combinados;<br>c) enviar à PARCEIRA, quando solicitado, fotos ou vídeos datados do anúncio no painel como comprovação;<br>d) usar o que for fornecido de forma regular e conservar equipamentos cedidos, devolvendo-os ao fim do contrato.</p>";
    h += "<h2>Cláusula 7ª – Das interrupções e compensações</h2><p>7.1. Se o painel deixar de exibir o anúncio por falha técnica, manutenção ou falta de energia, a LED URBANO compensará os dias sem veiculação com o mesmo número de dias ao fim do contrato.</p><p>7.2. Se a PARCEIRA deixar de fornecer o que está na Cláusula 1ª por mais de 24 (vinte e quatro) horas seguidas por sua responsabilidade, a LED URBANO poderá suspender a veiculação pelo mesmo período, sem que isso caracterize descumprimento.</p><p>7.3. Casos fortuitos ou de força maior não serão considerados descumprimento por nenhuma das partes.</p>";
    h += "<h2>Cláusula 8ª – Do prazo e da rescisão</h2><p>8.1. Este contrato vigora por <b>" + nExt(m) + " meses</b>, de <b>" + (tem(d.inicio) ? dbr(d.inicio) : "____/____/________") + " a " + (tem(d.fim) ? dbr(d.fim) : "____/____/________") + "</b>, e poderá ser renovado por acordo escrito entre as partes.</p><p>8.2. Qualquer parte poderá encerrar o contrato antes do prazo, sem multa, avisando a outra por escrito com 30 (trinta) dias de antecedência.</p><p>8.3. Em caso de descumprimento não corrigido em até 10 (dez) dias após aviso por escrito, a parte prejudicada poderá rescindir o contrato de imediato.</p><p>8.4. Em qualquer rescisão antecipada, as partes farão o acerto do que cada uma já entregou, pelo valor de referência da Cláusula 2ª. Se uma parte tiver entregado mais do que recebeu, a outra pagará a diferença em dinheiro em até 15 (quinze) dias.</p>";
    var n = 9;
    if (tem(d.obs)) { h += "<h2>Cláusula 9ª – Observações</h2><p>" + esc(d.obs).replace(/\n/g, "<br>") + "</p>"; n = 10; }
    h += "<h2>Cláusula " + n + "ª – Disposições gerais</h2><p>" + n + ".1. Este contrato não cria vínculo societário, trabalhista ou de representação entre as partes.</p><p>" + n + ".2. As partes tratarão os dados pessoais recebidos em razão deste contrato apenas para cumpri-lo, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p><p>" + n + ".3. Qualquer alteração deste contrato só terá validade se feita por escrito. As assinaturas poderão ser feitas em papel ou eletronicamente, inclusive pelo Gov.br.</p>";
    h += "<h2>Cláusula " + (n + 1) + "ª – Do foro</h2><p>" + (n + 1) + ".1. As partes elegem o foro da comarca a que pertence o município de Moraújo – CE para resolver qualquer questão sobre este contrato.</p>";
    h += "<p>E, por estarem de acordo, as partes assinam este contrato em 2 (duas) vias de igual teor.</p>" + assinaturas(d, "PARCEIRA", tem(d.c_nome) ? d.c_nome.toUpperCase() : "EMPRESA PARCEIRA");
    return h;
  };

  // ---------- documento completo (papel timbrado) ----------
  var CSS = "@page{size:A4;margin:12mm 20mm 10mm}" +
    "body{font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;line-height:1.45;color:#0F1419;margin:0}" +
    "table.pg{width:100%;border-collapse:collapse}table.pg td{padding:0;vertical-align:top}" +
    ".cab{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #FF5A1F;padding-bottom:6px;margin-bottom:16px}" +
    ".cab img{height:15mm}.cab div{text-align:right;font-size:8pt;color:#3A4048;line-height:1.35}.cab b{color:#0F1419}" +
    ".rod{border-top:1px solid #D9D3C7;padding-top:5px;margin-top:14px;text-align:center;font-size:7.5pt;color:#3A4048;line-height:1.4}" +
    "h1{font-size:14pt;text-align:center;margin:0 0 2px}.sub{text-align:center;color:#3A4048;margin:0 0 16px}" +
    "h2{font-size:10.5pt;color:#FF5A1F;text-transform:uppercase;margin:14px 0 4px;page-break-after:avoid}" +
    "p{margin:0 0 6px;text-align:justify}.rec{padding-left:16px}.b{color:#8A8F94}" +
    ".local{margin-top:14px}.assinaturas{display:grid;grid-template-columns:1fr 1fr;gap:34px 40px;margin-top:40px;page-break-inside:avoid}" +
    ".assinaturas.t{margin-top:30px}.ass{text-align:center;font-size:9.5pt}.ass .linha{border-top:1px solid #0F1419;margin-bottom:4px}.ass b{display:block}.ass span{color:#3A4048}" +
    ".test{margin-top:26px;page-break-after:avoid}" +
    ".barra{position:sticky;top:0;background:#0F1419;color:#fff;padding:10px 16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;font-family:Arial;z-index:9}" +
    ".barra button{font:700 14px Arial;border:0;border-radius:20px;padding:9px 18px;cursor:pointer;background:#FF5A1F;color:#fff}.barra button.g{background:#fff;color:#0F1419}" +
    "@media screen{body{background:#ECE8E1}.folha{background:#fff;max-width:210mm;margin:24px auto;padding:14mm 20mm;box-sizing:border-box;box-shadow:0 6px 30px rgba(0,0,0,.12)}}" +
    "@media print{.barra{display:none}}";
  function cabecalho() {
    return '<div class="cab"><img src="' + EMP.logo + '" alt="LED URBANO"><div><b>WhatsApp ' + EMP.tel + "</b><br>" + EMP.email + "<br>" + EMP.insta + " · " + EMP.site + "</div></div>";
  }
  function rodape() { return '<div class="rod">LED URBANO · CNPJ ' + EMP.cnpj + " · " + EMP.end + "<br>" + EMP.tel + " · " + EMP.email + " · " + EMP.site + "</div>"; }
  function documento(id, d, nomeArquivo) {
    var M = MODELOS[id];
    return "<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><title>" + esc(nomeArquivo || M.titulo) + "</title><style>" + CSS + "</style></head><body>" +
      '<div class="barra"><button onclick="window.print()">Imprimir / salvar em PDF</button><button class="g" onclick="opener&&opener.LU_baixarWord&&opener.LU_baixarWord()">Baixar em Word</button><span style="font-size:13px;opacity:.8">Para PDF: Imprimir → Destino “Salvar como PDF” → desmarque “Cabeçalhos e rodapés”.</span></div>' +
      '<div class="folha"><table class="pg"><thead><tr><td>' + cabecalho() + '</td></tr></thead><tfoot><tr><td>' + rodape() + '</td></tr></tfoot><tbody><tr><td>' + M.html(d) + "</td></tr></tbody></table></div></body></html>";
  }
  function word(id, d) {
    var M = MODELOS[id];
    var css = "body{font-family:Arial;font-size:10.5pt;line-height:1.4;color:#0F1419}h1{font-size:14pt;text-align:center;margin:0}.sub{text-align:center;color:#3A4048}h2{font-size:10.5pt;color:#FF5A1F;text-transform:uppercase;margin:12pt 0 3pt}p{margin:0 0 5pt;text-align:justify}.rec{margin-left:12pt}.b{color:#8A8F94}.ass{text-align:center;margin-top:30pt}.ass .linha{border-top:1px solid #000;width:70%;margin:0 auto 3pt}.ass b{display:block}";
    var corpo = M.html(d).replace(/<div class="assinaturas( t)?">/g, "<div>");
    return "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><style>" + css + "</style></head><body>" +
      "<table width='100%' style='border-bottom:2px solid #FF5A1F'><tr><td><img src='" + EMP.logo.replace(".svg", ".png") + "' width='190'></td><td align='right' style='font-size:8pt;color:#3A4048'><b>WhatsApp " + EMP.tel + "</b><br>" + EMP.email + "<br>" + EMP.insta + " · " + EMP.site + "</td></tr></table><br>" +
      corpo + "<br><p style='text-align:center;font-size:7.5pt;color:#3A4048;border-top:1px solid #D9D3C7;padding-top:4pt'>LED URBANO · CNPJ " + EMP.cnpj + " · " + EMP.end + " · " + EMP.tel + " · " + EMP.email + "</p></body></html>";
  }
  window.LU_MODELOS = { EMP: EMP, MODELOS: MODELOS, documento: documento, word: word, extenso: extenso, num: num };
})();
