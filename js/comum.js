/*
  Funções compartilhadas pelas páginas do site (mapa, lista de pontos e sobre o projeto).
  Não é preciso editar este arquivo: os textos e os pontos ficam em
  dados/projeto.js e dados/pontos.js (ou no painel de edição, em /admin).
*/
(function () {
  'use strict';

  // Cores usadas quando uma categoria nova não tiver cor definida:
  // azul colonial, ocre, verde-buriti, vermelho-colonial, roxo-quaresmeira, azul-petróleo.
  var CORES_RESERVA = ['#1F4F8F', '#9A5A12', '#2E6B4F', '#7A2E2A', '#5B4A8A', '#2F6B78'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
    'setembro', 'outubro', 'novembro', 'dezembro'];
  var MESES_ABREV = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  var MARCA = String.fromCharCode(1);
  var AVISO_FAPESP_PADRAO = 'As opiniões, hipóteses e conclusões ou recomendações expressas neste material são de responsabilidade do(s) autor(es) e não necessariamente refletem a visão da FAPESP.';
  var DIREITOS_PADRAO = 'As fotografias e os vídeos têm a autoria indicada em cada legenda. Salvo indicação em contrário, os direitos pertencem aos respectivos autores; a reprodução é permitida para fins acadêmicos e educacionais, sem fins comerciais, desde que citadas a autoria e a fonte.';

  /* ---------- Texto ---------- */

  function texto(v) { return (v === null || v === undefined) ? '' : String(v).trim(); }

  function escapar(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var RE_ACENTOS;
  try { RE_ACENTOS = new RegExp('\\p{M}', 'gu'); }
  catch (e) { RE_ACENTOS = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g'); }

  function semAcentos(v) {
    var t = texto(v);
    return t.normalize ? t.normalize('NFD').replace(RE_ACENTOS, '') : t;
  }

  function slug(v) {
    return semAcentos(v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function listaDe(v) {
    if (Array.isArray(v)) return v.filter(function (x) { return x !== null && x !== undefined && x !== ''; });
    return (v === null || v === undefined || v === '') ? [] : [v];
  }

  /* Formatação simples (negrito, itálico, links, listas e parágrafos), segura contra código. */
  function md(fonte) {
    var t = texto(fonte).replace(/\r\n?/g, '\n');
    if (!t) return '';
    return t.split(/\n[ \t]*\n+/).map(function (bloco) {
      var linhas = bloco.split('\n').filter(function (l) { return l.trim() !== ''; });
      if (!linhas.length) return '';
      if (linhas.every(function (l) { return /^\s*[-*+•]\s+/.test(l); })) {
        return '<ul>' + linhas.map(function (l) {
          return '<li>' + emLinha(l.replace(/^\s*[-*+•]\s+/, '')) + '</li>';
        }).join('') + '</ul>';
      }
      if (linhas.every(function (l) { return /^\s*\d+[.)]\s+/.test(l); })) {
        return '<ol>' + linhas.map(function (l) {
          return '<li>' + emLinha(l.replace(/^\s*\d+[.)]\s+/, '')) + '</li>';
        }).join('') + '</ol>';
      }
      var titulo = linhas.length === 1 && linhas[0].match(/^\s*#{1,6}\s+(.+?)\s*#*\s*$/);
      if (titulo) return '<p class="intertitulo">' + emLinha(titulo[1]) + '</p>';
      if (linhas.every(function (l) { return /^\s*>/.test(l); })) {
        return '<blockquote><p>' + linhas.map(function (l) {
          return emLinha(l.replace(/^\s*>\s?/, ''));
        }).join('<br>') + '</p></blockquote>';
      }
      return '<p>' + linhas.map(function (l) {
        return emLinha(l.replace(/(\\|\s{2,})$/, ''));
      }).join('<br>') + '</p>';
    }).join('');
  }

  function emLinha(fonte) {
    var guardados = [];
    function guardar(html) { guardados.push(html); return MARCA + (guardados.length - 1) + MARCA; }
    var t = String(fonte).replace(/\\([\\`*_{}\[\]()#+\-.!>~|])/g, function (m, c) { return guardar(escapar(c)); });
    t = escapar(t);
    t = t.replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g, function (m, rotulo, url) {
      return guardar('<a href="' + url + '" target="_blank" rel="noopener">' + rotulo + '</a>');
    });
    t = t.replace(/(^|[\s(])((?:https?:\/\/|www\.)[^\s<]*[^\s<.,;:!?)\]])/g, function (m, antes, url) {
      var href = /^www\./i.test(url) ? 'https://' + url : url;
      return antes + guardar('<a href="' + href + '" target="_blank" rel="noopener">' + url + '</a>');
    });
    t = t.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
      .replace(/__(?=\S)([\s\S]*?\S)__/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*(?=\S)([^*]*?\S)\*(?![*\w])/g, '$1<em>$2</em>')
      .replace(/(^|[^_\w])_(?=\S)([^_]*?\S)_(?![_\w])/g, '$1<em>$2</em>');
    var re = new RegExp(MARCA + '(\\d+)' + MARCA, 'g');
    for (var n = 0; t.indexOf(MARCA) >= 0 && n < 6; n++) {
      t = t.replace(re, function (m, i) { return guardados[+i]; });
    }
    return t;
  }

  /* ---------- Datas ---------- */

  function formatarData(v) {
    var t = texto(v), m;
    if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/)) && +m[2] >= 1 && +m[2] <= 12) {
      return parseInt(m[3], 10) + ' ' + MESES_ABREV[+m[2] - 1] + ' ' + m[1];
    }
    if ((m = t.match(/^(\d{4})-(\d{2})$/)) && +m[2] >= 1 && +m[2] <= 12) {
      return MESES_ABREV[+m[2] - 1] + ' ' + m[1];
    }
    return t;
  }

  function dataPorExtenso(v) {
    var m = texto(v).match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
    if (!m || +m[2] < 1 || +m[2] > 12) return texto(v);
    return (m[3] ? parseInt(m[3], 10) + ' de ' : '') + MESES[+m[2] - 1] + ' de ' + m[1];
  }

  function mesAno(v) {
    var m = texto(v).match(/^(\d{4})-(\d{2})/);
    return (m && +m[2] >= 1 && +m[2] <= 12) ? MESES[+m[2] - 1] + ' de ' + m[1] : texto(v);
  }

  function dataABNT(d) { return d.getDate() + ' ' + MESES_ABREV[d.getMonth()] + ' ' + d.getFullYear(); }

  /* ---------- Coordenadas ---------- */

  function decimal(v) { return parseFloat(String(v).replace(',', '.')); }

  function validar(lat, lng) {
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat: lat, lng: lng };
  }

  function grausDecimais(g, m, s) {
    return decimal(g) + (m ? decimal(m) / 60 : 0) + (s ? decimal(s) / 3600 : 0);
  }

  // Aceita: "-19.12345, -44.32101" (como o Google Maps copia), "-19,12345; -44,32101",
  // graus/minutos/segundos (19°07'08"S 44°19'22"W) e [lat, lng].
  function lerCoordenadas(valor) {
    if (valor && typeof valor === 'object') {
      if (Array.isArray(valor) && valor.length >= 2) return validar(decimal(valor[0]), decimal(valor[1]));
      if (valor.type === 'Point' && Array.isArray(valor.coordinates)) return validar(+valor.coordinates[1], +valor.coordinates[0]);
      if ('lat' in valor) return validar(decimal(valor.lat), decimal(valor.lng !== undefined ? valor.lng : valor.lon));
      return null;
    }
    var t = texto(valor);
    if (!t) return null;
    if (t.charAt(0) === '{') { try { return lerCoordenadas(JSON.parse(t)); } catch (e) { return null; } }
    var gms = t.match(/(\d+(?:[.,]\d+)?)\s*°\s*(?:(\d+(?:[.,]\d+)?)\s*['′’]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:"|″|”|'')\s*)?([NSns])[\s,;]*(\d+(?:[.,]\d+)?)\s*°\s*(?:(\d+(?:[.,]\d+)?)\s*['′’]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:"|″|”|'')\s*)?([LOEWloew])/);
    if (gms) {
      return validar(
        grausDecimais(gms[1], gms[2], gms[3]) * (/[Ss]/.test(gms[4]) ? -1 : 1),
        grausDecimais(gms[5], gms[6], gms[7]) * (/[OoWw]/.test(gms[8]) ? -1 : 1));
    }
    if (t.indexOf(';') >= 0) {
      var p = t.split(';');
      return p.length === 2 ? validar(decimal(p[0]), decimal(p[1])) : null;
    }
    var virgulas = t.match(/^\s*(-?\d+),(\d+)\s*,\s*(-?\d+),(\d+)\s*$/);
    if (virgulas) return validar(decimal(virgulas[1] + '.' + virgulas[2]), decimal(virgulas[3] + '.' + virgulas[4]));
    var nums = t.match(/-?\d+(?:\.\d+)?/g);
    return (nums && nums.length === 2) ? validar(+nums[0], +nums[1]) : null;
  }

  function coordenadasCurtas(c) { return c.lat.toFixed(5) + ', ' + c.lng.toFixed(5); }
  function coordenadasCompletas(c) { return c.lat + ', ' + c.lng; }

  /* ---------- Arquivos de fotos e vídeos ---------- */

  function caminhoArquivo(valor) {
    var t = texto(valor);
    if (!t) return '';
    if (/^(https?:)?\/\//i.test(t) || /^data:image\//i.test(t)) return t;
    t = t.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
    if (t.indexOf('/') < 0) t = 'fotos/' + t;
    return /%[0-9a-f]{2}/i.test(t) ? t : encodeURI(t);
  }

  function segundos(v) {
    if (!v) return 0;
    if (/^\d+$/.test(v)) return +v;
    var m = String(v).match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/);
    return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
  }

  function dominio(url) {
    var m = texto(url).match(/^https?:\/\/(?:www\.)?([^\/?#:]+)/i);
    return m ? m[1] : 'link externo';
  }

  function analisarVideo(url) {
    var u = texto(url), m;
    if ((m = u.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/))) {
      var t = u.match(/[?&#](?:t|start)=([0-9hms]+)/);
      var inicio = t ? segundos(t[1]) : 0;
      return { tipo: 'youtube', servico: 'YouTube',
        embed: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0' + (inicio ? '&start=' + inicio : '') };
    }
    if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/))) {
      return { tipo: 'vimeo', servico: 'Vimeo', embed: 'https://player.vimeo.com/video/' + m[1] + '?dnt=1' };
    }
    if ((m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]+)/))) {
      return { tipo: 'drive', servico: 'Google Drive', embed: 'https://drive.google.com/file/d/' + m[1] + '/preview' };
    }
    if (/\.(mp4|webm|ogv|ogg|m4v|mov)(\?|#|$)/i.test(u)) {
      return { tipo: 'arquivo', servico: 'Arquivo de vídeo', src: caminhoArquivo(u) };
    }
    return { tipo: 'link', servico: dominio(u) };
  }

  function credito(item, rotulo) {
    var partes = [];
    if (item.autoria) partes.push(item.autoria);
    if (item.data) partes.push(formatarData(item.data));
    if (item.local) partes.push(item.local);
    var t = partes.length ? rotulo + ': ' + partes.join(', ') + '.' : '';
    if (item.direitos) t += (t ? ' ' : '') + item.direitos;
    return t;
  }

  /* ---------- Cores ---------- */

  function corValida(c) {
    var t = texto(c);
    if (/^#[0-9a-f]{3}$/i.test(t)) t = '#' + t.charAt(1) + t.charAt(1) + t.charAt(2) + t.charAt(2) + t.charAt(3) + t.charAt(3);
    return /^#[0-9a-f]{6}$/i.test(t) ? t.toUpperCase() : '';
  }

  function luminancia(hex) {
    var canais = [1, 3, 5].map(function (i) {
      var v = parseInt(hex.substr(i, 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
  }

  function estiloCor(cat) { return '--cor:' + cat.cor + ';--cor-texto:' + cat.corTexto; }

  /* ---------- Dados ---------- */

  function normalizarProjeto(b) {
    b = (b && typeof b === 'object') ? b : {};
    function pessoas(lista) {
      return listaDe(lista).map(function (a) {
        if (typeof a !== 'object') a = { nome: a };
        return { nome: texto(a.nome), nome_citacao: texto(a.nome_citacao), instituicao: texto(a.instituicao),
          funcao: texto(a.funcao), lattes: texto(a.lattes), orcid: texto(a.orcid), email: texto(a.email) };
      }).filter(function (a) { return a.nome; });
    }
    var fin = (b.financiamento && typeof b.financiamento === 'object') ? b.financiamento : {};
    var objetivos = listaDe(b.objetivos).map(function (o) {
      return texto(o && typeof o === 'object' ? (o.objetivo || o.texto || '') : o);
    }).filter(Boolean);
    if (objetivos.length === 1 && objetivos[0].indexOf('\n') >= 0) {
      objetivos = objetivos[0].split(/\n+/).map(function (o) { return texto(o.replace(/^\s*[-*•]\s*/, '')); }).filter(Boolean);
    }
    var chaves = listaDe(b.palavras_chave);
    if (chaves.length === 1 && /[;,]/.test(chaves[0])) chaves = chaves[0].split(/[;,]/);
    return {
      titulo: texto(b.titulo) || 'Mapa interativo de Cordisburgo (MG)',
      nome_curto: texto(b.nome_curto) || 'Cordisburgo',
      subtitulo: texto(b.subtitulo),
      resumo: texto(b.resumo),
      descricao: texto(b.descricao),
      objetivos: objetivos,
      metodologia: texto(b.metodologia),
      origem_dos_dados: texto(b.origem_dos_dados),
      autoria: pessoas(b.autoria),
      orientacao: pessoas(b.orientacao),
      financiamento: {
        agencia: texto(fin.agencia) || 'Fundação de Amparo à Pesquisa do Estado de São Paulo (FAPESP)',
        processo: texto(fin.processo),
        modalidade: texto(fin.modalidade)
      },
      outros_apoios: texto(b.outros_apoios),
      aviso_fapesp: b.aviso_fapesp === undefined ? AVISO_FAPESP_PADRAO : texto(b.aviso_fapesp),
      agradecimentos: texto(b.agradecimentos),
      versao: texto(b.versao),
      data_versao: texto(b.data_versao),
      local_publicacao: texto(b.local_publicacao),
      url_oficial: texto(b.url_oficial),
      citacao_personalizada: texto(b.citacao_personalizada),
      direitos_imagens: b.direitos_imagens === undefined ? DIREITOS_PADRAO : texto(b.direitos_imagens),
      palavras_chave: chaves.map(texto).filter(Boolean)
    };
  }

  function normalizarDados() {
    var brutoPontos = window.DADOS_PONTOS;
    var categorias = [];
    var porNome = {};

    function categoria(nome, cor, descricao) {
      var chave = semAcentos(nome).toLowerCase();
      var c = porNome[chave];
      if (!c) {
        var corFinal = corValida(cor) || CORES_RESERVA[categorias.length % CORES_RESERVA.length];
        c = { nome: nome, cor: corFinal, descricao: texto(descricao), pontos: [], indice: categorias.length };
        c.corTexto = luminancia(corFinal) > 0.221 ? '#1D2733' : '#FFFFFF';
        c.id = 'categoria-' + (slug(nome) || c.indice);
        porNome[chave] = c;
        categorias.push(c);
      }
      return c;
    }

    var bruto = (brutoPontos && typeof brutoPontos === 'object') ? brutoPontos : {};
    listaDe(bruto.categorias).forEach(function (c) {
      if (c && typeof c === 'object' && texto(c.nome)) categoria(texto(c.nome), c.cor, c.descricao);
    });

    var usados = {};
    var pontos = listaDe(bruto.pontos).filter(function (p) { return p && typeof p === 'object'; }).map(function (p, i) {
      var nome = texto(p.nome) || 'Ponto sem nome';
      var cat = categoria(texto(p.categoria) || 'Outros');
      var base = slug(p.id) || slug(nome) || ('ponto-' + (i + 1));
      var id = base;
      for (var n = 2; usados[id]; n++) id = base + '-' + n;
      usados[id] = true;
      var coords = lerCoordenadas(p.coordenadas !== undefined ? p.coordenadas
        : (p.latitude !== undefined ? [p.latitude, p.longitude] : null));

      var fotos = listaDe(p.fotos).map(function (f) {
        if (typeof f !== 'object') f = { arquivo: f };
        var item = {
          src: caminhoArquivo(f.arquivo || f.imagem || f.foto || f.url),
          arquivo: texto(f.arquivo || f.imagem || f.foto || f.url),
          legenda: texto(f.legenda),
          autoria: texto(f.autoria),
          data: texto(f.data),
          local: texto(f.local),
          direitos: texto(f.direitos)
        };
        item.alt = texto(f.descricao_alternativa) || item.legenda || ('Foto de ' + nome);
        item.credito = credito(item, 'Foto');
        item.creditoCurto = item.autoria ? 'Foto: ' + item.autoria : '';
        return item;
      }).filter(function (f) { return f.src; });

      var videos = listaDe(p.videos).map(function (v) {
        if (typeof v !== 'object') v = { url: v };
        var item = {
          url: texto(v.url), titulo: texto(v.titulo), autoria: texto(v.autoria),
          data: texto(v.data), local: texto(v.local), direitos: texto(v.direitos)
        };
        item.info = analisarVideo(item.url);
        item.credito = credito(item, 'Vídeo');
        return item;
      }).filter(function (v) { return v.url; });

      var ponto = {
        id: id, nome: nome, categoria: cat, coords: coords,
        descricao: texto(p.descricao), fontes: texto(p.fontes),
        fotos: fotos, videos: videos
      };
      cat.pontos.push(ponto);
      return ponto;
    });

    var usadas = categorias.filter(function (c) { return c.pontos.length; });
    var ordenados = [];
    usadas.forEach(function (c) { ordenados.push.apply(ordenados, c.pontos); });
    var mapa = {};
    ordenados.forEach(function (p) { mapa[p.id] = p; });

    return {
      projeto: normalizarProjeto(window.DADOS_PROJETO),
      categorias: usadas,
      pontos: ordenados,
      porId: mapa,
      faltaPontos: !(brutoPontos && typeof brutoPontos === 'object'),
      faltaProjeto: !(window.DADOS_PROJETO && typeof window.DADOS_PROJETO === 'object'),
      erros: window.__errosDados || []
    };
  }

  var dados = normalizarDados();

  function erroDadosHTML() {
    if (!dados.faltaPontos) return '';
    var detalhes = (dados.erros || []).filter(function (e) { return /pontos/.test(e.arquivo || ''); }).map(function (e) {
      return '<li>' + escapar(e.arquivo) + (e.linha ? ', linha ' + e.linha : '') + ': ' + escapar(e.mensagem) + '</li>';
    }).join('');
    return '<div class="mensagem-erro" role="alert"><p><strong>Não foi possível ler o arquivo de pontos (dados/pontos.js).</strong></p>' +
      '<p>Se ele foi editado à mão, confira se não falta uma vírgula, aspas ou chave perto da linha indicada abaixo. ' +
      'Também é possível voltar à versão anterior do arquivo no histórico do GitHub.</p>' +
      (detalhes ? '<ul>' + detalhes + '</ul>' : '') + '</div>';
  }

  /* ---------- Ícones ---------- */

  var ICONES = {
    voltar: '<path d="M15 18l-6-6 6-6"/>',
    anterior: '<path d="M15 18l-6-6 6-6"/>',
    proxima: '<path d="M9 18l6-6-6-6"/>',
    fechar: '<path d="M18 6L6 18M6 6l12 12"/>',
    play: '<path d="M8.5 5.8v12.4L19 12z" fill="currentColor" stroke="none"/>',
    camera: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
    video: '<rect x="3" y="6" width="12.5" height="12" rx="1.5"/><path d="M15.5 10.5l5-3v9l-5-3"/>',
    copiar: '<rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    externo: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    mapa: '<path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    alvo: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    imprimir: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="1.5"/><path d="M7 14h10v6H7z"/>',
    baixar: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    pino: '<path d="M12 21s-7-7.2-7-12a7 7 0 0 1 14 0c0 4.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    lupa: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'
  };

  function icone(nome) {
    return '<svg class="icone" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      (ICONES[nome] || '') + '</svg>';
  }

  /* ---------- Galeria (miniaturas) ---------- */

  function galeriaHTML(p, variante) {
    if (!p.fotos.length) return '';
    var itens = p.fotos.map(function (f, i) {
      var legenda;
      if (variante === 'lista') {
        legenda = '<figcaption class="legenda-completa">' +
          (f.legenda ? '<span class="legenda-texto">' + escapar(f.legenda) + '</span> ' : '') +
          (f.credito ? '<span class="credito">' + escapar(f.credito) + '</span>' : '') + '</figcaption>';
      } else {
        legenda = (f.legenda || f.creditoCurto) ? '<figcaption class="legenda-curta">' +
          (f.legenda ? '<span class="legenda-texto">' + escapar(f.legenda) + '</span>' : '') +
          (f.creditoCurto ? '<span class="credito">' + escapar(f.creditoCurto) + '</span>' : '') + '</figcaption>' : '';
      }
      return '<li><figure class="foto">' +
        '<button type="button" class="miniatura" data-galeria="' + escapar(p.id) + '" data-indice="' + i + '" ' +
        'aria-label="Ampliar foto ' + (i + 1) + ' de ' + p.fotos.length + ': ' + escapar(f.alt) + '">' +
        '<img src="' + escapar(f.src) + '" alt="' + escapar(f.alt) + '" loading="lazy" decoding="async" ' +
        'data-arquivo="' + escapar(f.arquivo) + '"></button>' + legenda + '</figure></li>';
    }).join('');
    var titulo = p.fotos.length === 1 ? 'Foto' : 'Fotos (' + p.fotos.length + ')';
    return '<section class="galeria galeria--' + variante + '" aria-label="' + titulo + '">' +
      (variante === 'lista' ? '<h4 class="titulo-bloco">' + titulo + '</h4>' : '') +
      '<ul class="grade-fotos">' + itens + '</ul></section>';
  }

  function videosHTML(p, nivelTitulo) {
    if (!p.videos.length) return '';
    var tag = nivelTitulo || 'h3';
    var embutidos = 0;
    var itens = p.videos.map(function (v, i) {
      var conteudo = '<span class="video-icone" aria-hidden="true">' + icone('play') + '</span>' +
        '<span class="video-textos"><span class="video-titulo">' + escapar(v.titulo || ('Vídeo ' + (i + 1))) + '</span>' +
        (v.credito ? '<span class="video-credito">' + escapar(v.credito) + '</span>' : '') +
        '<span class="video-servico">' + escapar(v.info.servico) + '</span></span>';
      if (v.info.tipo === 'link') {
        return '<li><a class="video-item" href="' + escapar(v.url) + '" target="_blank" rel="noopener">' + conteudo +
          '<span class="visualmente-oculto"> (abre em nova aba)</span></a></li>';
      }
      var indice = p.fotos.length + (embutidos++);
      return '<li><a class="video-item" href="' + escapar(v.url) + '" data-galeria="' + escapar(p.id) + '" data-indice="' + indice + '">' +
        conteudo + '</a></li>';
    }).join('');
    return '<section class="bloco videos"><' + tag + ' class="titulo-bloco">' + (p.videos.length === 1 ? 'Vídeo' : 'Vídeos') + '</' + tag + '>' +
      '<ul class="lista-videos">' + itens + '</ul></section>';
  }

  function itensGaleria(p) {
    var itens = p.fotos.map(function (f) {
      return { tipo: 'foto', src: f.src, alt: f.alt, legenda: f.legenda, credito: f.credito };
    });
    p.videos.forEach(function (v) {
      if (v.info.tipo === 'link') return;
      itens.push({ tipo: 'video', info: v.info, url: v.url, legenda: v.titulo, credito: v.credito });
    });
    return itens;
  }

  // Liga as miniaturas e os vídeos de um trecho da página ao visualizador ampliado.
  function ligarGaleria(container) {
    container.querySelectorAll('.miniatura img').forEach(function (img) {
      function falhou() {
        var botao = img.closest('.miniatura');
        if (!botao) return;
        botao.classList.add('miniatura--ausente');
        botao.disabled = true;
        botao.innerHTML = '<span class="foto-ausente"><strong>Foto não encontrada</strong>' +
          '<span>Confira se o arquivo <code>' + escapar(img.getAttribute('data-arquivo') || img.getAttribute('src')) +
          '</code> está na pasta “fotos”, com o nome escrito igual (maiúsculas e minúsculas contam).</span></span>';
      }
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) falhou();
      else img.addEventListener('error', falhou, { once: true });
    });
    if (container.__galeriaLigada) return;
    container.__galeriaLigada = true;
    container.addEventListener('click', function (e) {
      var alvo = e.target.closest('[data-galeria]');
      if (!alvo || !container.contains(alvo)) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button === 1) return;
      var p = dados.porId[alvo.getAttribute('data-galeria')];
      if (!p) return;
      e.preventDefault();
      abrirGaleria(itensGaleria(p), +alvo.getAttribute('data-indice') || 0, alvo);
    });
  }

  /* ---------- Visualizador ampliado (fotos e vídeos) ---------- */

  var lb = null;

  function criarVisualizador() {
    var el = document.createElement('div');
    el.className = 'lightbox';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Visualização ampliada');
    el.innerHTML =
      '<div class="lb-barra"><p class="lb-contador" aria-live="polite"></p>' +
      '<button type="button" class="lb-botao lb-fechar" aria-label="Fechar (tecla Esc)">' + icone('fechar') + '</button></div>' +
      '<div class="lb-palco">' +
      '<button type="button" class="lb-botao lb-anterior" aria-label="Anterior (seta para a esquerda)">' + icone('anterior') + '</button>' +
      '<figure class="lb-figura"><div class="lb-midia"></div><figcaption class="lb-legenda"></figcaption></figure>' +
      '<button type="button" class="lb-botao lb-proxima" aria-label="Próxima (seta para a direita)">' + icone('proxima') + '</button>' +
      '</div>';
    document.body.appendChild(el);

    var estado = { itens: [], i: 0, gatilho: null };
    var midia = el.querySelector('.lb-midia');
    var legenda = el.querySelector('.lb-legenda');
    var contador = el.querySelector('.lb-contador');
    var anterior = el.querySelector('.lb-anterior');
    var proxima = el.querySelector('.lb-proxima');
    var fechar = el.querySelector('.lb-fechar');

    function mostrar(i) {
      var n = estado.itens.length;
      estado.i = (i + n) % n;
      var item = estado.itens[estado.i];
      midia.classList.remove('lb-midia--zoom');
      midia.innerHTML = '';
      if (item.tipo === 'foto') {
        var img = document.createElement('img');
        img.src = item.src;
        img.alt = item.alt || '';
        img.title = 'Clique para ver em tamanho real';
        img.addEventListener('click', function () { midia.classList.toggle('lb-midia--zoom'); });
        midia.appendChild(img);
        [estado.i + 1, estado.i - 1].forEach(function (k) {
          var vizinho = estado.itens[(k + n) % n];
          if (vizinho && vizinho.tipo === 'foto') { var pre = new Image(); pre.src = vizinho.src; }
        });
      } else if (item.info.tipo === 'arquivo') {
        var video = document.createElement('video');
        video.controls = true;
        video.preload = 'metadata';
        video.src = item.info.src;
        midia.appendChild(video);
      } else {
        var quadro = document.createElement('iframe');
        quadro.src = item.info.embed;
        quadro.title = item.legenda || 'Vídeo';
        quadro.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
        quadro.setAttribute('allowfullscreen', '');
        quadro.setAttribute('loading', 'lazy');
        quadro.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        midia.appendChild(quadro);
      }
      var html = '';
      if (item.legenda) html += '<span class="lb-texto">' + escapar(item.legenda) + '</span>';
      if (item.credito) html += '<span class="lb-credito">' + escapar(item.credito) + '</span>';
      if (item.tipo === 'video' && item.url) {
        html += '<a class="lb-link" href="' + escapar(item.url) + '" target="_blank" rel="noopener">Abrir o vídeo em ' +
          escapar(item.info.servico) + icone('externo') + '</a>';
      }
      legenda.innerHTML = html;
      legenda.hidden = !html;
      contador.textContent = n > 1 ? (estado.i + 1) + ' de ' + n : '';
      anterior.hidden = proxima.hidden = n < 2;
    }

    function abrir(itens, i, gatilho) {
      if (!itens.length) return;
      estado.itens = itens;
      estado.gatilho = gatilho || document.activeElement;
      el.hidden = false;
      document.documentElement.classList.add('sem-rolagem');
      mostrar(i);
      fechar.focus();
    }

    function fecharVisualizador() {
      el.hidden = true;
      midia.innerHTML = '';
      document.documentElement.classList.remove('sem-rolagem');
      if (estado.gatilho && document.contains(estado.gatilho)) estado.gatilho.focus();
    }

    anterior.addEventListener('click', function () { mostrar(estado.i - 1); });
    proxima.addEventListener('click', function () { mostrar(estado.i + 1); });
    fechar.addEventListener('click', fecharVisualizador);
    el.addEventListener('click', function (e) {
      if (e.target === el || e.target.classList.contains('lb-palco') || e.target === midia) fecharVisualizador();
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharVisualizador(); }
      else if (e.key === 'ArrowLeft' && estado.itens.length > 1) { e.preventDefault(); mostrar(estado.i - 1); }
      else if (e.key === 'ArrowRight' && estado.itens.length > 1) { e.preventDefault(); mostrar(estado.i + 1); }
      else if (e.key === 'Tab') {
        var focaveis = Array.prototype.filter.call(el.querySelectorAll('button, a[href], iframe, video'), function (x) {
          return !x.hidden && x.offsetParent !== null;
        });
        if (!focaveis.length) return;
        var primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
      }
    });
    var toqueX = null;
    midia.addEventListener('touchstart', function (e) { toqueX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    midia.addEventListener('touchend', function (e) {
      if (toqueX === null || midia.classList.contains('lb-midia--zoom') || estado.itens.length < 2) return;
      var dx = e.changedTouches[0].clientX - toqueX;
      if (Math.abs(dx) > 50) mostrar(estado.i + (dx < 0 ? 1 : -1));
      toqueX = null;
    });
    return { abrir: abrir };
  }

  function abrirGaleria(itens, indice, gatilho) {
    if (!lb) lb = criarVisualizador();
    lb.abrir(itens, indice, gatilho);
  }

  /* ---------- Avisos, cópia e download ---------- */

  var temporizador;
  function aviso(mensagem) {
    var el = document.getElementById('aviso');
    if (!el) {
      el = document.createElement('div');
      el.id = 'aviso';
      el.className = 'aviso-flutuante';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = mensagem;
    el.classList.add('visivel');
    clearTimeout(temporizador);
    temporizador = setTimeout(function () { el.classList.remove('visivel'); }, 3500);
  }

  function copiar(conteudo, mensagem) {
    function ok() { aviso(mensagem || 'Copiado.'); }
    function alternativa() {
      var area = document.createElement('textarea');
      area.value = conteudo;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var deu = false;
      try { deu = document.execCommand('copy'); } catch (e) { deu = false; }
      document.body.removeChild(area);
      if (deu) ok(); else window.prompt('Copie o texto abaixo (Ctrl+C ou Cmd+C):', conteudo);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(conteudo).then(ok, alternativa);
    else alternativa();
  }

  function baixar(nome, conteudo, tipo) {
    var blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }

  /* ---------- Endereços ---------- */

  function urlBase() {
    var oficial = dados.projeto.url_oficial;
    if (oficial) {
      oficial = oficial.replace(/index\.html?$/i, '');
      return /\/$/.test(oficial) ? oficial : oficial + '/';
    }
    if (/^https?:$/.test(location.protocol)) return new URL('./', location.href).href;
    return '';
  }

  function urlPonto(id) {
    var base = urlBase();
    return base ? base + '#' + id : new URL('index.html#' + id, location.href).href;
  }

  /* ---------- Cabeçalho e rodapé ---------- */

  function aPreencher(rotulo) { return '<span class="a-preencher">' + escapar(rotulo || 'a preencher') + '</span>'; }

  function pessoasTexto(lista) {
    return lista.map(function (a) {
      return escapar(a.nome) + (a.instituicao ? ' (' + escapar(a.instituicao) + ')' : '');
    }).join('; ');
  }

  function renderizarRodape() {
    var el = document.getElementById('rodape');
    if (!el) return;
    var p = dados.projeto;
    var autoria = pessoasTexto(p.autoria);
    var orientacao = pessoasTexto(p.orientacao);
    var fin = p.financiamento;
    el.innerHTML =
      '<p class="rodape-titulo"><a href="sobre.html">' + escapar(p.titulo) + '</a>' +
      (p.versao ? ', versão ' + escapar(p.versao) : '') +
      (p.data_versao ? ' (' + escapar(mesAno(p.data_versao)) + ')' : '') + '.</p>' +
      '<p>Autoria: ' + (autoria || aPreencher()) + '. Orientação: ' + (orientacao || aPreencher()) + '.</p>' +
      '<p>Apoio: processo nº ' + (fin.processo ? escapar(fin.processo) : aPreencher()) + ', ' + escapar(fin.agencia) + '.' +
      (p.aviso_fapesp ? ' ' + escapar(p.aviso_fapesp) : '') + '</p>' +
      (p.direitos_imagens ? '<p>Imagens: ' + escapar(p.direitos_imagens) + '</p>' : '') +
      '<p>Mapa de fundo: © colaboradores do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. ' +
      '<a href="sobre.html#como-citar">Como citar este site</a>.</p>';
  }

  function prepararPagina() {
    document.querySelectorAll('[data-nome-curto]').forEach(function (el) { el.textContent = dados.projeto.nome_curto; });
    renderizarRodape();
  }

  window.Site = {
    dados: dados,
    texto: texto, escapar: escapar, slug: slug, semAcentos: semAcentos, md: md,
    formatarData: formatarData, dataPorExtenso: dataPorExtenso, mesAno: mesAno, dataABNT: dataABNT,
    coordenadasCurtas: coordenadasCurtas, coordenadasCompletas: coordenadasCompletas,
    estiloCor: estiloCor, icone: icone, aPreencher: aPreencher, pessoasTexto: pessoasTexto,
    galeriaHTML: galeriaHTML, videosHTML: videosHTML, itensGaleria: itensGaleria,
    ligarGaleria: ligarGaleria, abrirGaleria: abrirGaleria,
    aviso: aviso, copiar: copiar, baixar: baixar,
    urlBase: urlBase, urlPonto: urlPonto, erroDadosHTML: erroDadosHTML
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', prepararPagina);
  else prepararPagina();
})();
