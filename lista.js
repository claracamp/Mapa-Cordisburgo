/*
  Página "Lista de pontos": todos os pontos em texto, para consulta, impressão e acessibilidade,
  com download dos dados em CSV (planilha), GeoJSON e KML.
*/
(function () {
  'use strict';

  var S = window.Site;
  var d = S.dados;
  var raiz = document.getElementById('conteudo-lista');
  var indice = document.getElementById('indice-lista');

  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  function entrada(p) {
    var h = '<article class="entrada" id="' + p.id + '" aria-labelledby="t-' + p.id + '">' +
      '<h3 class="placa placa--entrada" id="t-' + p.id + '">' + S.escapar(p.nome) + '</h3>' +
      '<dl class="entrada-dados">' +
      '<div><dt>Categoria</dt><dd>' + S.escapar(p.categoria.nome) + '</dd></div>' +
      '<div><dt>Coordenadas</dt><dd>' + (p.coords ? S.coordenadasCompletas(p.coords) : 'não informadas') + '</dd></div>' +
      '</dl>' +
      (p.coords ? '<p class="entrada-link"><a href="index.html#' + p.id + '">Ver no mapa</a></p>' : '');
    if (p.descricao) h += '<div class="texto-corrido">' + S.md(p.descricao) + '</div>';
    if (!p.descricao && !p.fotos.length && !p.videos.length) h += '<p class="nota-vazia">Ainda não há fotos nem descrição para este ponto.</p>';
    h += S.galeriaHTML(p, 'lista');
    h += S.videosHTML(p, 'h4');
    if (p.fontes) {
      h += '<section class="bloco"><h4 class="titulo-bloco">Fontes e referências</h4>' +
        '<div class="texto-corrido texto-menor">' + S.md(p.fontes) + '</div></section>';
    }
    return h + '</article>';
  }

  function renderizar() {
    var n = d.pontos.length;
    var h = '<h1>Lista de pontos</h1>' +
      '<p class="lead">Todos os pontos do mapa em formato de texto, para consulta, impressão e leitura com leitores de tela.' +
      (n ? ' São ' + plural(n, 'ponto', 'pontos') + ' em ' + plural(d.categorias.length, 'categoria', 'categorias') + '.' : '') + '</p>' +
      S.erroDadosHTML();
    if (n) {
      h += '<div class="acoes acoes-lista">' +
        '<button type="button" class="botao" data-acao="imprimir">' + S.icone('imprimir') + 'Imprimir ou salvar em PDF</button>' +
        '<button type="button" class="botao" data-acao="csv">' + S.icone('baixar') + 'Baixar planilha (CSV)</button>' +
        '<button type="button" class="botao" data-acao="geojson">' + S.icone('baixar') + 'Baixar GeoJSON</button>' +
        '<button type="button" class="botao" data-acao="kml">' + S.icone('baixar') + 'Baixar KML (Google Earth)</button>' +
        '</div>';
    }
    d.categorias.forEach(function (c) {
      h += '<section class="categoria-secao" style="' + S.estiloCor(c) + '" aria-labelledby="' + c.id + '">' +
        '<h2 class="categoria-titulo" id="' + c.id + '"><span class="amostra" aria-hidden="true"></span>' + S.escapar(c.nome) + '</h2>' +
        (c.descricao ? '<p class="categoria-descricao">' + S.escapar(c.descricao) + '</p>' : '') +
        c.pontos.map(entrada).join('') + '</section>';
    });
    raiz.innerHTML = h;

    indice.innerHTML = n ? '<h2 class="sumario-titulo">Índice</h2>' + d.categorias.map(function (c) {
      return '<p class="sumario-grupo" style="' + S.estiloCor(c) + '"><span class="amostra" aria-hidden="true"></span>' + S.escapar(c.nome) + '</p>' +
        '<ul>' + c.pontos.map(function (p) { return '<li><a href="#' + p.id + '">' + S.escapar(p.nome) + '</a></li>'; }).join('') + '</ul>';
    }).join('') : '';

    S.ligarGaleria(raiz);
    document.title = 'Lista de pontos – ' + d.projeto.titulo;
  }

  /* ---------- Downloads ---------- */

  function absoluta(src) {
    try { return new URL(src, S.urlBase() || location.href).href; } catch (e) { return src; }
  }

  function nomeArquivo(extensao) {
    var hoje = new Date();
    var data = hoje.getFullYear() + '-' + ('0' + (hoje.getMonth() + 1)).slice(-2) + '-' + ('0' + hoje.getDate()).slice(-2);
    return (S.slug(d.projeto.titulo) || 'pontos') + '-pontos-' + data + '.' + extensao;
  }

  function csv() {
    var colunas = ['id', 'nome', 'categoria', 'latitude', 'longitude', 'descricao', 'fotos', 'creditos_das_fotos',
      'videos', 'creditos_dos_videos', 'fontes', 'link_no_mapa'];
    var linhas = [colunas].concat(d.pontos.map(function (p) {
      return [p.id, p.nome, p.categoria.nome, p.coords ? p.coords.lat : '', p.coords ? p.coords.lng : '', p.descricao,
        p.fotos.map(function (f) { return absoluta(f.src); }).join(' | '),
        p.fotos.map(function (f) { return [f.legenda, f.credito].filter(Boolean).join(' – '); }).join(' | '),
        p.videos.map(function (v) { return v.url; }).join(' | '),
        p.videos.map(function (v) { return [v.titulo, v.credito].filter(Boolean).join(' – '); }).join(' | '),
        p.fontes, S.urlPonto(p.id)];
    }));
    // Ponto e vírgula como separador: é o que o Excel em português espera.
    var texto = linhas.map(function (l) {
      return l.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(';');
    }).join('\r\n');
    S.baixar(nomeArquivo('csv'), String.fromCharCode(0xFEFF) + texto, 'text/csv;charset=utf-8');
  }

  function geojson() {
    var colecao = {
      type: 'FeatureCollection',
      name: d.projeto.titulo,
      features: d.pontos.filter(function (p) { return p.coords; }).map(function (p) {
        return {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [p.coords.lng, p.coords.lat] },
          properties: {
            id: p.id, nome: p.nome, categoria: p.categoria.nome, descricao: p.descricao, fontes: p.fontes,
            link: S.urlPonto(p.id),
            fotos: p.fotos.map(function (f) { return { arquivo: absoluta(f.src), legenda: f.legenda, credito: f.credito }; }),
            videos: p.videos.map(function (v) { return { url: v.url, titulo: v.titulo, credito: v.credito }; })
          }
        };
      })
    };
    S.baixar(nomeArquivo('geojson'), JSON.stringify(colecao, null, 2), 'application/geo+json;charset=utf-8');
  }

  function xml(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function corKML(hex) { return 'ff' + hex.substr(5, 2) + hex.substr(3, 2) + hex.substr(1, 2); }

  function kml() {
    var partes = ['<?xml version="1.0" encoding="UTF-8"?>', '<kml xmlns="http://www.opengis.net/kml/2.2">', '<Document>',
      '<name>' + xml(d.projeto.titulo) + '</name>'];
    d.categorias.forEach(function (c, i) {
      partes.push('<Style id="categoria-' + i + '"><IconStyle><color>' + corKML(c.cor) + '</color><scale>1.1</scale>' +
        '<Icon><href>https://maps.google.com/mapfiles/kml/paddle/wht-blank.png</href></Icon></IconStyle></Style>');
    });
    d.categorias.forEach(function (c, i) {
      partes.push('<Folder><name>' + xml(c.nome) + '</name>');
      c.pontos.forEach(function (p) {
        if (!p.coords) return;
        var desc = [p.descricao].concat(p.fotos.map(function (f) {
          return absoluta(f.src) + (f.credito ? ' (' + f.credito + ')' : '');
        })).concat(p.videos.map(function (v) { return v.url; })).filter(Boolean).join('\n\n');
        partes.push('<Placemark><name>' + xml(p.nome) + '</name>' +
          (desc ? '<description>' + xml(desc) + '</description>' : '') +
          '<styleUrl>#categoria-' + i + '</styleUrl><Point><coordinates>' + p.coords.lng + ',' + p.coords.lat + ',0</coordinates></Point></Placemark>');
      });
      partes.push('</Folder>');
    });
    partes.push('</Document>', '</kml>');
    S.baixar(nomeArquivo('kml'), partes.join('\n'), 'application/vnd.google-earth.kml+xml;charset=utf-8');
  }

  raiz.addEventListener('click', function (e) {
    var b = e.target.closest('[data-acao]');
    if (!b) return;
    var acao = b.getAttribute('data-acao');
    if (acao === 'imprimir') window.print();
    else if (acao === 'csv') csv();
    else if (acao === 'geojson') geojson();
    else if (acao === 'kml') kml();
  });

  renderizar();
  if (location.hash) {
    var alvo = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (alvo) alvo.scrollIntoView();
  }
})();
