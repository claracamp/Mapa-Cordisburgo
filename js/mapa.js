/*
  Página do mapa: marcadores, painel lateral, busca e navegação entre os pontos.
  Não é preciso editar este arquivo: os pontos ficam em dados/pontos.js.
*/
(function () {
  'use strict';

  var S = window.Site;
  var d = S.dados;
  var painel = document.getElementById('painel');
  var conteudo = document.getElementById('painel-conteudo');
  var elMapa = document.getElementById('mapa');
  var CENTRO_PADRAO = [-19.1236, -44.3220]; // centro de Cordisburgo (MG)
  var reduzMovimento = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var telaEstreita = window.matchMedia ? window.matchMedia('(max-width: 859px)') : { matches: false };

  var mapa = null;
  var marcadores = {};
  var ativo = null;
  var termoBusca = '';

  /* ---------- Mapa ---------- */

  // Marcador no estilo do Folium: o pino padrão do Leaflet (arquivos em bibliotecas/leaflet/images),
  // tingido com a cor da categoria.
  var PASTA_ICONES = 'bibliotecas/leaflet/images/';
  var iconesFolium = {};
  function icone(p) {
    var cor = p.categoria.cor || '';
    if (iconesFolium[cor]) return iconesFolium[cor];
    var classe = 'pino-cor-' + Object.keys(iconesFolium).length;
    var giro = matiz(cor);
    if (giro) {
      var estilo = document.createElement('style');
      estilo.textContent = 'img.pino-folium.' + classe + ' { --matiz: ' + giro + '; }';
      document.head.appendChild(estilo);
    }
    iconesFolium[cor] = L.icon({
      iconUrl: PASTA_ICONES + 'marker-icon.png', iconRetinaUrl: PASTA_ICONES + 'marker-icon-2x.png',
      shadowUrl: PASTA_ICONES + 'marker-shadow.png', className: 'pino-folium ' + classe,
      iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], tooltipAnchor: [0, -36], shadowSize: [41, 41]
    });
    return iconesFolium[cor];
  }

  // Diferença de matiz entre a cor da categoria e o azul do pino padrão (cerca de 207°).
  function matiz(cor) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(cor || '');
    if (!m) return '';
    var r = parseInt(m[1], 16) / 255, g = parseInt(m[2], 16) / 255, b = parseInt(m[3], 16) / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), h = 0, dd = max - min;
    if (!dd) return 'grayscale(1)';
    if (max === r) h = ((g - b) / dd) % 6; else if (max === g) h = (b - r) / dd + 2; else h = (r - g) / dd + 4;
    h = (h * 60 + 360) % 360;
    var giro = Math.round(h - 207);
    return Math.abs(giro) < 12 ? '' : 'hue-rotate(' + giro + 'deg)';
  }

  function resumoCurto(texto, limite) {
    var t = String(texto || '').replace(/[*_#>`]/g, '').replace(/\s+/g, ' ').trim();
    if (t.length <= limite) return t;
    t = t.slice(0, limite);
    return t.slice(0, Math.max(t.lastIndexOf(' '), limite - 20)) + '…';
  }

  function conteudoPopup(p) {
    var foto = p.fotos[0];
    return '<p class="popup-categoria">' + S.escapar(p.categoria.nome) + '</p>' +
      '<p class="popup-nome">' + S.escapar(p.nome) + '</p>' +
      (foto ? '<img class="popup-foto" src="' + S.escapar(foto.src) + '" alt="' + S.escapar(foto.alt) + '" loading="lazy">' : '') +
      (p.descricao ? '<p class="popup-resumo">' + S.escapar(resumoCurto(p.descricao, 150)) + '</p>' : '') +
      '<button type="button" class="popup-botao" data-popup-id="' + S.escapar(p.id) + '">Ver detalhes' +
      (p.fotos.length > 1 ? ' e ' + p.fotos.length + ' fotos' : '') + '</button>';
  }

  function rotular(m, p) {
    m.unbindTooltip();
    m.bindTooltip(S.escapar(p.nome), { direction: 'top', opacity: 1, className: 'placa-dica' });
  }

  function camadasDeFundo() {
    var osm = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores do OpenStreetMap</a>';
    // Só o OpenStreetMap. Ele bloqueia (erro 403) páginas abertas direto do computador,
    // então o mapa de fundo só aparece no site publicado.
    return [
      { nome: 'OpenStreetMap', camada: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: osm }) }
    ];
  }

  // Se o mapa de fundo não responder, troca automaticamente pelo próximo.
  function vigiarFundo(bases) {
    var atual = 0, erros = 0, cargas = 0, avisou = false;
    function usar(i) { atual = i; erros = 0; cargas = 0; }
    bases.forEach(function (b, i) {
      b.camada.on('tileload', function () { if (i === atual) cargas++; });
      b.camada.on('tileerror', function () {
        if (i !== atual) return;
        erros++;
        if (cargas > 0 || erros < 6) return;
        if (atual < bases.length - 1) {
          var anterior = bases[atual];
          mapa.removeLayer(anterior.camada);
          usar(atual + 1);
          bases[atual].camada.addTo(mapa);
          S.aviso('O mapa de fundo “' + anterior.nome + '” não respondeu. Mostrando “' + bases[atual].nome + '”.');
        } else if (!avisou) {
          avisou = true;
          S.aviso('Sem conexão com os mapas de fundo. Os pontos e as informações continuam disponíveis.');
        }
      });
    });
    mapa.on('baselayerchange', function (e) {
      bases.forEach(function (b, i) { if (b.camada === e.layer) usar(i); });
    });
  }

  function enquadrarTodos(animar) {
    if (!mapa) return;
    var pts = d.pontos.filter(function (p) { return p.coords; }).map(function (p) { return [p.coords.lat, p.coords.lng]; });
    if (!pts.length) { mapa.setView(CENTRO_PADRAO, 14); return; }
    if (pts.length === 1) { mapa.setView(pts[0], 16); return; }
    mapa.fitBounds(L.latLngBounds(pts), { padding: [44, 44], maxZoom: 17, animate: !!animar && !reduzMovimento });
  }

  function iniciarMapa() {
    if (typeof L === 'undefined') {
      elMapa.innerHTML = '<p class="mapa-indisponivel">Não foi possível carregar o mapa (arquivo bibliotecas/leaflet/leaflet.js). ' +
        'A lista de pontos continua disponível.</p>';
      return;
    }
    mapa = L.map(elMapa, { zoomControl: false, minZoom: 4, maxZoom: 19 });
    mapa.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    L.control.zoom({ position: 'topright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(mapa);

    var ControleTodos = L.Control.extend({
      options: { position: 'topright' },
      onAdd: function () {
        var caixa = L.DomUtil.create('div', 'leaflet-bar controle-todos');
        var botao = L.DomUtil.create('a', '', caixa);
        botao.href = '#';
        botao.title = 'Mostrar todos os pontos';
        botao.setAttribute('role', 'button');
        botao.setAttribute('aria-label', 'Mostrar todos os pontos');
        botao.innerHTML = S.icone('alvo');
        L.DomEvent.on(botao, 'click', function (e) { L.DomEvent.stop(e); enquadrarTodos(true); });
        L.DomEvent.disableClickPropagation(caixa);
        return caixa;
      }
    });
    new ControleTodos().addTo(mapa);

    var bases = camadasDeFundo();
    bases[0].camada.addTo(mapa);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(mapa);
    vigiarFundo(bases);

    // Botão "Ver detalhes" dentro do popup: abre o ponto no painel lateral.
    elMapa.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-popup-id]');
      if (!b) return;
      e.preventDefault();
      mapa.closePopup();
      selecionar(b.getAttribute('data-popup-id'), { origem: 'lista' });
    });

    d.pontos.forEach(function (p) {
      if (!p.coords) return;
      var m = L.marker([p.coords.lat, p.coords.lng], { icon: icone(p), keyboard: true, riseOnHover: true });
      m.on('tooltipopen', function (e) {
        var t = e.tooltip.getElement();
        if (t) { t.style.setProperty('--cor', p.categoria.cor); t.style.setProperty('--cor-texto', p.categoria.corTexto); }
      });
      m.bindPopup(function () { return conteudoPopup(p); }, { className: 'popup-ponto', maxWidth: 270, minWidth: 220, autoPanPadding: [30, 30] });
      // No computador, o clique também abre o ponto no painel lateral; no celular, o popup tem o botão "Ver detalhes".
      m.on('click', function () { if (!telaEstreita.matches) selecionar(p.id, { origem: 'mapa' }); });
      // O elemento do marcador só existe depois que o mapa ganha uma posição; por isso o rótulo
      // de acessibilidade é aplicado no evento "add".
      m.on('add', function () {
        var el = m.getElement();
        if (el) {
          el.setAttribute('role', 'button');
          el.setAttribute('aria-label', p.nome + ' (' + p.categoria.nome + ')');
        }
      });
      m.addTo(mapa);
      rotular(m, p);
      marcadores[p.id] = m;
    });
    enquadrarTodos(false);
  }

  // Placa fixa do ponto selecionado (independente do foco e do mouse).
  var placaAtiva = null;

  function destacar(id, ligado) {
    var m = marcadores[id];
    var p = d.porId[id];
    if (!m || !p) return;
    var el = m.getElement();
    if (el) el.classList.toggle('pino--ativo', ligado);
    m.setZIndexOffset(ligado ? 1000 : 0);
    if (placaAtiva) { mapa.removeLayer(placaAtiva); placaAtiva = null; }
    if (ligado) {
      m.unbindTooltip();
      placaAtiva = L.tooltip({ permanent: true, direction: 'top', offset: [0, -47], opacity: 1, className: 'placa-dica placa-dica--ativa' })
        .setLatLng([p.coords.lat, p.coords.lng]).setContent(S.escapar(p.nome)).addTo(mapa);
      var t = placaAtiva.getElement();
      if (t) { t.style.setProperty('--cor', p.categoria.cor); t.style.setProperty('--cor-texto', p.categoria.corTexto); }
    } else {
      rotular(m, p);
    }
  }

  function centralizar(p, animar) {
    if (!mapa || !p.coords) return;
    var alvo = L.latLng(p.coords.lat, p.coords.lng);
    if (mapa.getZoom() >= 16 && mapa.getBounds().pad(-0.18).contains(alvo)) return;
    var zoom = Math.max(mapa.getZoom(), 17);
    // Deixa o marcador um pouco abaixo do centro, para sobrar espaço para o popup acima dele.
    var desvio = Math.min(160, mapa.getSize().y * 0.25);
    var centro = mapa.unproject(mapa.project(alvo, zoom).subtract([0, desvio]), zoom);
    if (animar === false || reduzMovimento) mapa.setView(centro, zoom);
    else mapa.flyTo(centro, zoom, { duration: 0.6 });
  }

  /* ---------- Painel ---------- */

  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  function itemHTML(p) {
    var midias = '';
    if (p.fotos.length) {
      midias += '<span class="item-midia">' + S.icone('camera') +
        '<span class="visualmente-oculto">' + plural(p.fotos.length, 'foto', 'fotos') + '</span>' +
        '<span aria-hidden="true">' + p.fotos.length + '</span></span>';
    }
    if (p.videos.length) {
      midias += '<span class="item-midia">' + S.icone('video') +
        '<span class="visualmente-oculto">' + plural(p.videos.length, 'vídeo', 'vídeos') + '</span>' +
        '<span aria-hidden="true">' + p.videos.length + '</span></span>';
    }
    return '<li><button type="button" class="item-ponto" data-id="' + S.escapar(p.id) + '" ' +
      'data-busca="' + S.escapar(S.semAcentos(p.nome).toLowerCase()) + '">' +
      '<span class="item-nome">' + S.escapar(p.nome) + '</span>' +
      (p.coords ? '' : '<span class="item-alerta">sem localização</span>') +
      (midias ? '<span class="item-midias">' + midias + '</span>' : '') + '</button></li>';
  }

  function htmlVisaoGeral() {
    var p = d.projeto;
    var h = '<div class="visao-geral">';
    h += '<h1 class="titulo-projeto">' + S.escapar(p.titulo) + '</h1>';
    if (p.subtitulo) h += '<p class="subtitulo-projeto">' + S.escapar(p.subtitulo) + '</p>';
    if (p.resumo) h += '<div class="resumo">' + S.md(p.resumo) + '</div>';
    h += S.erroDadosHTML();
    if (d.pontos.length) {
      h += '<p class="instrucao">Clique em um ponto no mapa ou escolha um nome abaixo.</p>';
      if (d.pontos.length > 8) {
        h += '<div class="busca" role="search"><label class="visualmente-oculto" for="busca">Buscar ponto pelo nome</label>' +
          S.icone('lupa') + '<input type="search" id="busca" placeholder="Buscar pelo nome" autocomplete="off" ' +
          'value="' + S.escapar(termoBusca) + '"></div>';
      }
      h += '<div class="grupos">';
      d.categorias.forEach(function (c) {
        h += '<section class="grupo" style="' + S.estiloCor(c) + '" aria-labelledby="' + c.id + '">' +
          '<h2 class="grupo-titulo" id="' + c.id + '"><span class="amostra" aria-hidden="true"></span>' + S.escapar(c.nome) +
          '<span class="grupo-contagem">' + plural(c.pontos.length, 'ponto', 'pontos') + '</span></h2>' +
          (c.descricao ? '<p class="grupo-descricao">' + S.escapar(c.descricao) + '</p>' : '') +
          '<ul class="lista-pontos">' + c.pontos.map(itemHTML).join('') + '</ul></section>';
      });
      h += '</div><p class="busca-vazia" hidden>Nenhum ponto com esse nome.</p>';
    } else if (!d.faltaPontos) {
      h += '<p class="nota-vazia">Ainda não há pontos cadastrados. O primeiro pode ser criado no painel de edição (endereço do site + /admin).</p>';
    }
    return h + '</div>';
  }

  function htmlPonto(p) {
    var i = d.pontos.indexOf(p);
    var anterior = d.pontos[i - 1], proximo = d.pontos[i + 1];
    var semConteudo = !p.descricao && !p.fotos.length && !p.videos.length;
    var h = '<article class="ponto" style="' + S.estiloCor(p.categoria) + '" aria-labelledby="titulo-ponto">';
    h += '<div class="ponto-topo">' +
      '<button type="button" class="botao botao--discreto" data-acao="voltar">' + S.icone('voltar') + 'Todos os pontos</button>' +
      (p.coords ? '<button type="button" class="botao botao--discreto so-celular" data-acao="ver-no-mapa">' + S.icone('mapa') + 'Ver no mapa</button>' : '') +
      '</div>';
    h += '<p class="ponto-categoria"><span class="amostra" aria-hidden="true"></span>' + S.escapar(p.categoria.nome) + '</p>';
    h += '<h2 class="placa placa--titulo" id="titulo-ponto" tabindex="-1">' + S.escapar(p.nome) + '</h2>';
    h += S.galeriaHTML(p, 'painel');
    if (p.descricao) h += '<div class="texto-corrido">' + S.md(p.descricao) + '</div>';
    if (semConteudo) h += '<p class="nota-vazia">Ainda não há fotos nem descrição para este ponto.</p>';
    h += S.videosHTML(p, 'h3');
    if (p.fontes) {
      h += '<section class="bloco"><h3 class="titulo-bloco">Fontes e referências</h3>' +
        '<div class="texto-corrido texto-menor">' + S.md(p.fontes) + '</div></section>';
    }
    h += '<section class="bloco"><h3 class="titulo-bloco">Localização</h3>';
    if (p.coords) {
      var lat = p.coords.lat, lng = p.coords.lng;
      h += '<p class="coordenadas"><span class="visualmente-oculto">Latitude e longitude: </span>' + S.coordenadasCurtas(p.coords) + '</p>' +
        '<div class="acoes">' +
        '<button type="button" class="botao" data-acao="copiar-coordenadas">' + S.icone('copiar') + 'Copiar coordenadas</button>' +
        '<button type="button" class="botao" data-acao="copiar-link">' + S.icone('link') + 'Copiar link deste ponto</button>' +
        '<a class="botao" href="https://www.openstreetmap.org/?mlat=' + lat + '&amp;mlon=' + lng + '#map=18/' + lat + '/' + lng + '" target="_blank" rel="noopener">' +
        S.icone('externo') + 'Abrir no OpenStreetMap</a>' +
        '<a class="botao" href="https://www.google.com/maps/search/?api=1&amp;query=' + lat + ',' + lng + '" target="_blank" rel="noopener">' +
        S.icone('externo') + 'Abrir no Google Maps</a>' +
        '</div>';
    } else {
      h += '<p class="nota-vazia">Este ponto ainda não tem coordenadas válidas. Use o formato copiado do Google Maps, por exemplo: -19.12345, -44.32101.</p>';
    }
    h += '</section>';
    if (anterior || proximo) {
      h += '<nav class="vizinhos" aria-label="Outros pontos">' +
        (anterior ? '<button type="button" class="vizinho" data-id="' + S.escapar(anterior.id) + '"><small>Anterior</small><span>' + S.escapar(anterior.nome) + '</span></button>' : '<span></span>') +
        (proximo ? '<button type="button" class="vizinho vizinho--proximo" data-id="' + S.escapar(proximo.id) + '"><small>Próximo</small><span>' + S.escapar(proximo.nome) + '</span></button>' : '') +
        '</nav>';
    }
    return h + '</article>';
  }

  /* ---------- Navegação ---------- */

  function selecionar(id, opcoes) {
    opcoes = opcoes || {};
    var p = d.porId[id];
    if (!p) return;
    if (ativo && ativo !== id) destacar(ativo, false);
    ativo = id;
    conteudo.innerHTML = htmlPonto(p);
    S.ligarGaleria(conteudo);
    painel.scrollTop = 0;
    if (marcadores[id]) {
      destacar(id, true);
      centralizar(p, opcoes.origem !== 'endereco');
    }
    if (opcoes.historico !== false && location.hash !== '#' + id) history.pushState({ ponto: id }, '', '#' + id);
    document.title = p.nome + ' – ' + d.projeto.titulo;
    if (opcoes.origem === 'endereco') return;
    if (telaEstreita.matches) painel.scrollIntoView({ behavior: reduzMovimento ? 'auto' : 'smooth', block: 'start' });
    var titulo = document.getElementById('titulo-ponto');
    if (titulo) titulo.focus({ preventScroll: true });
  }

  function voltar(opcoes) {
    opcoes = opcoes || {};
    var anterior = ativo;
    if (ativo) destacar(ativo, false);
    ativo = null;
    conteudo.innerHTML = htmlVisaoGeral();
    ligarBusca();
    if (termoBusca) filtrar(termoBusca);
    document.title = d.projeto.titulo;
    if (opcoes.historico !== false && location.hash) history.pushState(null, '', location.pathname + location.search);
    if (anterior && opcoes.focar !== false) {
      var item = conteudo.querySelector('.item-ponto[data-id="' + anterior + '"]');
      if (item) item.focus();
    }
  }

  function sincronizar() {
    var id = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (id && d.porId[id]) { if (id !== ativo) selecionar(id, { historico: false, origem: 'endereco' }); }
    else if (ativo) voltar({ historico: false });
  }

  /* ---------- Busca ---------- */

  function filtrar(termo) {
    termoBusca = termo;
    var t = S.semAcentos(termo).toLowerCase().trim();
    var algum = false;
    conteudo.querySelectorAll('.grupo').forEach(function (g) {
      var visiveis = 0;
      g.querySelectorAll('.item-ponto').forEach(function (b) {
        var ok = !t || b.getAttribute('data-busca').indexOf(t) >= 0;
        b.parentNode.hidden = !ok;
        if (ok) visiveis++;
        var m = marcadores[b.getAttribute('data-id')];
        if (m) m.setOpacity(ok ? 1 : 0.3);
      });
      g.hidden = !visiveis;
      if (visiveis) algum = true;
    });
    var vazio = conteudo.querySelector('.busca-vazia');
    if (vazio) vazio.hidden = algum;
  }

  function ligarBusca() {
    var campo = document.getElementById('busca');
    if (!campo) return;
    campo.addEventListener('input', function () { filtrar(campo.value); });
    campo.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var visiveis = Array.prototype.filter.call(conteudo.querySelectorAll('.item-ponto'), function (b) { return !b.parentNode.hidden; });
      if (visiveis.length === 1) { e.preventDefault(); selecionar(visiveis[0].getAttribute('data-id'), { origem: 'lista' }); }
    });
  }

  function realcar(id, ligado) {
    var m = marcadores[id];
    if (!m || id === ativo) return;
    if (ligado) m.openTooltip(); else m.closeTooltip();
  }

  /* ---------- Eventos ---------- */

  conteudo.addEventListener('click', function (e) {
    var alvo = e.target.closest('[data-id], [data-acao]');
    if (!alvo || !conteudo.contains(alvo)) return;
    var acao = alvo.getAttribute('data-acao');
    if (!acao) { selecionar(alvo.getAttribute('data-id'), { origem: 'lista' }); return; }
    var p = ativo && d.porId[ativo];
    if (acao === 'voltar') voltar();
    else if (acao === 'ver-no-mapa') elMapa.scrollIntoView({ behavior: reduzMovimento ? 'auto' : 'smooth', block: 'start' });
    else if (acao === 'copiar-coordenadas' && p) S.copiar(S.coordenadasCompletas(p.coords), 'Coordenadas copiadas.');
    else if (acao === 'copiar-link' && p) S.copiar(S.urlPonto(p.id), 'Link do ponto copiado.');
  });

  ['mouseover', 'focusin'].forEach(function (tipo) {
    conteudo.addEventListener(tipo, function (e) {
      var b = e.target.closest && e.target.closest('.item-ponto');
      if (b) realcar(b.getAttribute('data-id'), true);
    });
  });
  ['mouseout', 'focusout'].forEach(function (tipo) {
    conteudo.addEventListener(tipo, function (e) {
      var b = e.target.closest && e.target.closest('.item-ponto');
      if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) realcar(b.getAttribute('data-id'), false);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ativo && !document.documentElement.classList.contains('sem-rolagem')) voltar();
  });
  window.addEventListener('popstate', sincronizar);
  window.addEventListener('hashchange', sincronizar);

  /* ---------- Início ---------- */

  iniciarMapa();
  var inicial = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (inicial && d.porId[inicial]) selecionar(inicial, { historico: false, origem: 'endereco' });
  else voltar({ historico: false, focar: false });
})();
