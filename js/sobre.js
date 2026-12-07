/*
  Página "Sobre o projeto": apresentação, objetivos, metodologia, autoria, financiamento,
  versão, sugestão de citação (ABNT e APA), QR code e créditos.
  Os textos vêm de dados/projeto.js (ou do painel de edição, em /admin).
*/
(function () {
  'use strict';

  var S = window.Site;
  var d = S.dados;
  var p = d.projeto;
  var raiz = document.getElementById('conteudo-sobre');
  var sumario = document.getElementById('sumario-sobre');
  var secoes = [];

  function secao(id, titulo, corpo) {
    secoes.push({ id: id, titulo: titulo });
    return '<section class="secao" id="' + id + '" aria-labelledby="' + id + '-titulo">' +
      '<h2 id="' + id + '-titulo">' + titulo + '</h2>' + corpo + '</section>';
  }

  function preencher(orientacao) { return '<p class="a-preencher">A preencher. ' + S.escapar(orientacao) + '</p>'; }

  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  /* ---------- Citação ---------- */

  var SUFIXOS = /^(filho|filha|júnior|junior|jr\.?|neto|neta|sobrinho|sobrinha)$/i;
  var PARTICULAS = /^(da|de|do|das|dos|e|di|du|del|van|von)$/i;

  function separarNome(nome) {
    var partes = S.texto(nome).split(/\s+/).filter(Boolean);
    if (partes.length < 2) return { sobrenome: partes.join(' '), prenomes: [] };
    var n = (partes.length > 2 && SUFIXOS.test(partes[partes.length - 1])) ? 2 : 1;
    return { sobrenome: partes.slice(-n).join(' '), prenomes: partes.slice(0, -n) };
  }

  function nomeABNT(a) {
    if (a.nome_citacao) return a.nome_citacao;
    var s = separarNome(a.nome);
    return s.sobrenome.toUpperCase() + (s.prenomes.length ? ', ' + s.prenomes.join(' ') : '');
  }

  function nomeAPA(a) {
    var s = separarNome(a.nome);
    var iniciais = s.prenomes.filter(function (x) { return !PARTICULAS.test(x); }).map(function (x) { return x.charAt(0).toUpperCase() + '.'; });
    return s.sobrenome + (iniciais.length ? ', ' + iniciais.join(' ') : '');
  }

  function ano() {
    var m = p.data_versao.match(/\d{4}/);
    return m ? m[0] : String(new Date().getFullYear());
  }

  function citacoes(url) {
    var endereco = url || '[endereço do site]';
    var autores = p.autoria.map(nomeABNT);
    var autoresABNT = autores.length > 3 ? autores[0] + ' et al.' : autores.join('; ');
    var titulo = S.escapar(p.titulo);
    var sub = p.subtitulo ? ': ' + S.escapar(p.subtitulo) : '';
    var abntHTML = (autoresABNT ? S.escapar(autoresABNT) + '. ' : '') + '<strong>' + titulo + '</strong>' + sub + '. ' +
      (p.versao ? 'Versão ' + S.escapar(p.versao) + '. ' : '') +
      S.escapar(p.local_publicacao || '[S. l.]') + ', ' + ano() + '. Disponível em: ' + S.escapar(endereco) + '. ' +
      'Acesso em: ' + S.dataABNT(new Date()) + '.';

    var apa = p.autoria.map(nomeAPA);
    var autoresAPA = apa.length > 1 ? apa.slice(0, -1).join(', ') + ' & ' + apa[apa.length - 1] : (apa[0] || '');
    var apaHTML = (autoresAPA ? S.escapar(autoresAPA) + ' ' : '') + '(' + ano() + '). <em>' + titulo + sub + '</em>' +
      (p.versao ? ' (Versão ' + S.escapar(p.versao) + ')' : '') + ' [Mapa interativo]. ' + S.escapar(endereco);

    var personalizada = p.citacao_personalizada ? S.escapar(p.citacao_personalizada) : '';
    return { abnt: abntHTML, apa: apaHTML, personalizada: personalizada };
  }

  function semTags(html) {
    var div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent.replace(/\s+/g, ' ').trim();
  }

  /* ---------- QR code ---------- */

  function gerarQR(conteudo) {
    if (typeof qrcode !== 'function') return null;
    if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    var qr = qrcode(0, 'M');
    qr.addData(conteudo);
    qr.make();
    var n = qr.getModuleCount(), margem = 4, total = n + margem * 2, caminho = '';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) if (qr.isDark(r, c)) caminho += 'M' + (c + margem) + ' ' + (r + margem) + 'h1v1h-1z';
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges" ' +
      'role="img" aria-label="QR code com o endereço ' + S.escapar(conteudo) + '">' +
      '<rect width="' + total + '" height="' + total + '" fill="#FFFFFF"/><path d="' + caminho + '" fill="#000000"/></svg>';
    return { svg: svg, qr: qr, n: n, margem: margem, total: total };
  }

  function baixarPNG(dadosQR) {
    var escala = 16, lado = dadosQR.total * escala;
    var tela = document.createElement('canvas');
    tela.width = tela.height = lado;
    var ctx = tela.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, lado, lado);
    ctx.fillStyle = '#000000';
    for (var r = 0; r < dadosQR.n; r++) {
      for (var c = 0; c < dadosQR.n; c++) {
        if (dadosQR.qr.isDark(r, c)) ctx.fillRect((c + dadosQR.margem) * escala, (r + dadosQR.margem) * escala, escala, escala);
      }
    }
    tela.toBlob(function (blob) { S.baixar('qrcode-' + (S.slug(p.titulo) || 'site') + '.png', blob); }, 'image/png');
  }

  /* ---------- Pessoas ---------- */

  function pessoaHTML(a) {
    var links = [];
    if (a.lattes) links.push('<a href="' + S.escapar(a.lattes) + '" target="_blank" rel="noopener">Currículo Lattes</a>');
    if (a.orcid) {
      var orcid = /^https?:/i.test(a.orcid) ? a.orcid : 'https://orcid.org/' + a.orcid;
      links.push('<a href="' + S.escapar(orcid) + '" target="_blank" rel="noopener">ORCID</a>');
    }
    if (a.email) links.push('<a href="mailto:' + S.escapar(a.email) + '">' + S.escapar(a.email) + '</a>');
    return '<li><span class="pessoa-nome">' + S.escapar(a.nome) + '</span>' +
      (a.funcao || a.instituicao ? '<span class="pessoa-detalhes">' + [a.funcao, a.instituicao].filter(Boolean).map(S.escapar).join('. ') + '</span>' : '') +
      (links.length ? '<span class="pessoa-links">' + links.join('') + '</span>' : '') + '</li>';
  }

  /* ---------- Página ---------- */

  function renderizar() {
    var url = S.urlBase();
    var h = '<h1>' + S.escapar(p.titulo) + '</h1>';
    if (p.subtitulo) h += '<p class="lead">' + S.escapar(p.subtitulo) + '</p>';
    if (p.resumo) h += '<div class="lead">' + S.md(p.resumo) + '</div>';
    if (d.faltaProjeto) {
      h += '<div class="mensagem-erro" role="alert"><p><strong>Não foi possível ler o arquivo dados/projeto.js.</strong> ' +
        'Os textos abaixo são os padrões do site. Se o arquivo foi editado à mão, confira vírgulas, aspas e chaves.</p></div>';
    }

    h += secao('apresentacao', 'Apresentação', p.descricao ? S.md(p.descricao)
      : preencher('Descreva o projeto: tema, pergunta de pesquisa e contexto (campo “Descrição do projeto” no painel de edição).'));

    h += secao('objetivos', 'Objetivos', p.objetivos.length
      ? '<ul>' + p.objetivos.map(function (o) { return '<li>' + S.md(o).replace(/^<p>|<\/p>$/g, '') + '</li>'; }).join('') + '</ul>'
      : preencher('Liste os objetivos do projeto (campo “Objetivos” no painel de edição).'));

    var categorias = d.categorias.map(function (c) { return plural(c.pontos.length, 'ponto', 'pontos') + ' em “' + S.escapar(c.nome) + '”'; });
    var resumoPontos = d.pontos.length
      ? '<p>O mapa reúne atualmente ' + plural(d.pontos.length, 'ponto', 'pontos') + ': ' +
        (categorias.length > 1 ? categorias.slice(0, -1).join(', ') + ' e ' + categorias[categorias.length - 1] : categorias[0]) +
        '. A <a href="lista.html">lista de pontos</a> traz todos eles em texto.</p>'
      : '';
    h += secao('metodologia', 'Metodologia de escolha dos pontos',
      (p.metodologia ? S.md(p.metodologia)
        : preencher('Explique os critérios de escolha dos pontos, as fontes consultadas e como foram feitos os registros de fotos, vídeos e coordenadas (campo “Metodologia” no painel de edição).')) +
      resumoPontos +
      (p.origem_dos_dados ? '<h3>Origem dos dados</h3>' + S.md(p.origem_dos_dados) : ''));

    h += secao('autoria', 'Autoria', p.autoria.length ? '<ul class="pessoas">' + p.autoria.map(pessoaHTML).join('') + '</ul>'
      : preencher('Informe a autoria (campo “Autoria” no painel de edição).'));

    h += secao('orientacao', 'Orientação', p.orientacao.length ? '<ul class="pessoas">' + p.orientacao.map(pessoaHTML).join('') + '</ul>'
      : preencher('Informe o nome e a instituição de quem orientou a pesquisa (campo “Orientação” no painel de edição).'));

    var fin = p.financiamento;
    var processo = fin.processo ? S.escapar(fin.processo) : S.aPreencher('nº do processo a preencher');
    h += secao('financiamento', 'Financiamento',
      '<p>Pesquisa realizada com apoio da ' + S.escapar(fin.agencia) + (fin.modalidade ? ', na modalidade ' + S.escapar(fin.modalidade) : '') + '.</p>' +
      '<p>Processo nº ' + processo + ', ' + S.escapar(fin.agencia) + '.</p>' +
      (p.outros_apoios ? S.md(p.outros_apoios) : '') +
      (p.aviso_fapesp ? '<p class="aviso-responsabilidade">' + S.escapar(p.aviso_fapesp) + '</p>' : ''));

    if (p.agradecimentos) h += secao('agradecimentos', 'Agradecimentos', S.md(p.agradecimentos));

    h += secao('versao', 'Versão e endereço',
      '<dl class="ficha">' +
      '<div><dt>Versão</dt><dd>' + (p.versao ? S.escapar(p.versao) : S.aPreencher()) + '</dd></div>' +
      '<div><dt>Data desta versão</dt><dd>' + (p.data_versao ? S.escapar(S.dataPorExtenso(p.data_versao)) : S.aPreencher()) + '</dd></div>' +
      '<div><dt>Local</dt><dd>' + (p.local_publicacao ? S.escapar(p.local_publicacao) : S.aPreencher()) + '</dd></div>' +
      '<div><dt>Endereço</dt><dd>' + (url ? '<a href="' + S.escapar(url) + '">' + S.escapar(url) + '</a>' : 'aparece quando o site estiver publicado') + '</dd></div>' +
      (p.palavras_chave.length ? '<div><dt>Palavras-chave</dt><dd>' + p.palavras_chave.map(S.escapar).join('; ') + '</dd></div>' : '') +
      '</dl>');

    var cit = citacoes(url);
    var corpoCitacao;
    if (cit.personalizada) {
      corpoCitacao = '<p class="citacao" id="citacao-principal">' + cit.personalizada + '</p>' +
        '<div class="acoes"><button type="button" class="botao" data-copiar="citacao-principal">' + S.icone('copiar') + 'Copiar citação</button></div>';
    } else {
      corpoCitacao = '<h3>ABNT (NBR 6023)</h3><p class="citacao" id="citacao-abnt">' + cit.abnt + '</p>' +
        '<div class="acoes"><button type="button" class="botao" data-copiar="citacao-abnt">' + S.icone('copiar') + 'Copiar citação ABNT</button></div>' +
        '<h3>APA (7ª edição)</h3><p class="citacao" id="citacao-apa">' + cit.apa + '</p>' +
        '<div class="acoes"><button type="button" class="botao" data-copiar="citacao-apa">' + S.icone('copiar') + 'Copiar citação APA</button></div>';
    }
    h += secao('como-citar', 'Como citar', corpoCitacao +
      '<p class="nota">A data de acesso é a de hoje. Para citar um ponto específico, use o botão “Copiar link deste ponto” no painel do mapa.' +
      (url ? '' : ' O endereço aparece automaticamente quando o site estiver publicado.') + '</p>');

    var qr = url ? gerarQR(url) : null;
    h += secao('compartilhar', 'Compartilhar e QR code', qr
      ? '<p>Use o QR code em cartazes, apresentações e no relatório. Ele leva direto para o endereço abaixo e não expira.</p>' +
        '<div class="qr"><div class="qr-imagem">' + qr.svg + '</div><div class="qr-textos">' +
        '<p class="qr-url">' + S.escapar(url) + '</p><div class="acoes">' +
        '<button type="button" class="botao botao--principal" data-acao="qr-png">' + S.icone('baixar') + 'Baixar QR code (PNG)</button>' +
        '<button type="button" class="botao" data-acao="qr-svg">' + S.icone('baixar') + 'Baixar QR code (SVG, para impressão)</button>' +
        '<button type="button" class="botao" data-acao="copiar-endereco">' + S.icone('copiar') + 'Copiar endereço</button>' +
        '</div></div></div>'
      : '<p class="nota-vazia">O QR code aparece aqui quando o site estiver publicado na internet. ' +
        'Para gerá-lo antes, preencha o campo “Endereço oficial do site” no painel de edição.</p>');

    h += secao('creditos', 'Créditos técnicos',
      '<ul>' +
      '<li>Mapa de fundo: dados © colaboradores do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, sob a licença Open Database License (ODbL). Camadas alternativas: Esri World Street Map (© Esri e fornecedores) e OpenTopoMap (CC-BY-SA).</li>' +
      '<li>Biblioteca de mapas: <a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a> 1.9.4 (licença BSD de 2 cláusulas).</li>' +
      '<li>Painel de edição: <a href="https://decapcms.org" target="_blank" rel="noopener">Decap CMS</a> (licença MIT).</li>' +
      '<li>QR code: qrcode-generator, de Kazuhiko Arase (licença MIT). “QR Code” é marca registrada da DENSO WAVE.</li>' +
      '<li>Fontes tipográficas: Literata e Barlow Semi Condensed (SIL Open Font License 1.1), guardadas no próprio site.</li>' +
      '<li>Site estático, sem banco de dados, sem serviços pagos e sem chaves de acesso. Os dados ficam em arquivos de texto abertos ' +
      '(dados/pontos.js e dados/projeto.js) e podem ser baixados em CSV, GeoJSON e KML na <a href="lista.html">lista de pontos</a>.</li>' +
      '</ul>');

    h += secao('direitos', 'Direitos de uso das imagens',
      (p.direitos_imagens ? '<p>' + S.escapar(p.direitos_imagens) + '</p>' : preencher('Informe as condições de uso das imagens (campo “Direitos de uso das imagens” no painel de edição).')) +
      '<p>Cada foto e cada vídeo traz, na legenda, a autoria e, quando há, a data e o local do registro. ' +
      'Imagens de terceiros indicam a fonte e a autorização no próprio crédito.</p>');

    raiz.innerHTML = h;
    sumario.innerHTML = '<h2 class="sumario-titulo">Nesta página</h2><ul>' + secoes.map(function (s) {
      return '<li><a href="#' + s.id + '">' + s.titulo + '</a></li>';
    }).join('') + '</ul>';
    document.title = 'Sobre o projeto – ' + p.titulo;

    raiz.addEventListener('click', function (e) {
      var b = e.target.closest('[data-copiar], [data-acao]');
      if (!b) return;
      if (b.hasAttribute('data-copiar')) {
        var alvo = document.getElementById(b.getAttribute('data-copiar'));
        if (alvo) S.copiar(semTags(alvo.innerHTML), 'Citação copiada.');
        return;
      }
      var acao = b.getAttribute('data-acao');
      if (acao === 'qr-png' && qr) baixarPNG(qr);
      else if (acao === 'qr-svg' && qr) S.baixar('qrcode-' + (S.slug(p.titulo) || 'site') + '.svg', qr.svg, 'image/svg+xml');
      else if (acao === 'copiar-endereco') S.copiar(url, 'Endereço copiado.');
    });
  }

  renderizar();
  if (location.hash) {
    var alvo = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (alvo) alvo.scrollIntoView();
  }
})();
