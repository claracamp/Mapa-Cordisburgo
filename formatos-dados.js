/*
  Leitura e gravação dos arquivos de dados do site (dados/pontos.js e dados/projeto.js).

  Os dados ficam em arquivos .js, e não .json, por um motivo prático: assim o site
  funciona até quando é aberto direto do computador (com dois cliques no index.html),
  sem precisar de internet nem de servidor. O conteúdo é JSON comum, embrulhado em
  "window.NOME = ... ;". Este arquivo ensina o painel de edição a ler e gravar esse formato.

  Não é preciso mexer aqui.
*/
(function (raiz) {
  'use strict';

  var CABECALHOS = {
    DADOS_PONTOS: [
      'PONTOS DO MAPA',
      '',
      'Este arquivo guarda todos os pontos do mapa: nome, categoria, coordenadas,',
      'descrição, fotos e vídeos. O jeito mais fácil de editar é pelo painel de',
      'edição (endereço do site + /admin).',
      '',
      'Para editar à mão:',
      '- mude apenas o texto entre aspas;',
      '- mantenha as vírgulas entre os itens (o último item de cada lista não leva vírgula);',
      '- não apague a linha "window.DADOS_PONTOS =" nem o ponto e vírgula do final.',
      'As fotos ficam na pasta "fotos": escreva só o nome do arquivo, por exemplo "museu-1.jpg".'
    ],
    DADOS_PROJETO: [
      'SOBRE O PROJETO',
      '',
      'Textos da página "Sobre o projeto", autoria, orientação, financiamento, versão',
      'e créditos do rodapé. O jeito mais fácil de editar é pelo painel de edição',
      '(endereço do site + /admin).',
      '',
      'Para editar à mão: mude apenas o texto entre aspas e não apague a linha',
      '"window.DADOS_PROJETO =" nem o ponto e vírgula do final.'
    ]
  };

  // Ordem das informações dentro do arquivo, para ele ficar fácil de ler à mão.
  var ORDENS = {
    raizPontos: ['categorias', 'pontos'],
    categoria: ['nome', 'cor', 'descricao'],
    ponto: ['nome', 'categoria', 'coordenadas', 'descricao', 'fotos', 'videos', 'fontes', 'id'],
    foto: ['arquivo', 'legenda', 'descricao_alternativa', 'autoria', 'data', 'local', 'direitos'],
    video: ['url', 'titulo', 'autoria', 'data', 'local', 'direitos'],
    projeto: ['titulo', 'nome_curto', 'subtitulo', 'resumo', 'descricao', 'objetivos', 'metodologia',
      'origem_dos_dados', 'autoria', 'orientacao', 'financiamento', 'outros_apoios', 'aviso_fapesp',
      'agradecimentos', 'versao', 'data_versao', 'local_publicacao', 'url_oficial',
      'citacao_personalizada', 'direitos_imagens', 'palavras_chave'],
    pessoa: ['nome', 'nome_citacao', 'instituicao', 'funcao', 'lattes', 'orcid', 'email'],
    financiamento: ['agencia', 'processo', 'modalidade']
  };

  function tipoDe(o) {
    if ('pontos' in o || 'categorias' in o) return 'raizPontos';
    if ('arquivo' in o) return 'foto';
    if ('coordenadas' in o || 'categoria' in o) return 'ponto';
    if ('url' in o) return 'video';
    if ('cor' in o) return 'categoria';
    if ('agencia' in o || 'processo' in o) return 'financiamento';
    if ('titulo' in o && ('versao' in o || 'autoria' in o || 'resumo' in o)) return 'projeto';
    if ('nome' in o) return 'pessoa';
    return null;
  }

  function ordenar(valor) {
    if (Array.isArray(valor)) return valor.map(ordenar);
    if (!valor || typeof valor !== 'object') return valor;
    var ordem = ORDENS[tipoDe(valor)] || [];
    var originais = Object.keys(valor);
    function posicao(chave) {
      var i = ordem.indexOf(chave);
      return i >= 0 ? i : 1000 + originais.indexOf(chave);
    }
    var resultado = {};
    originais.slice().sort(function (a, b) { return posicao(a) - posicao(b); })
      .forEach(function (chave) { resultado[chave] = ordenar(valor[chave]); });
    return resultado;
  }

  function gerarArquivo(nomeVariavel, dados) {
    var cabecalho = CABECALHOS[nomeVariavel] || [];
    var comentario = ['/*'].concat(cabecalho.map(function (linha) {
      return linha ? '  ' + linha : '';
    })).concat(['*/']).join('\n');
    var json = JSON.stringify(ordenar(dados || {}), null, 2)
      .replace(new RegExp(String.fromCharCode(0x2028), 'g'), '\\u2028')
      .replace(new RegExp(String.fromCharCode(0x2029), 'g'), '\\u2029');
    return comentario + '\nwindow.' + nomeVariavel + ' = ' + json + ';\n';
  }

  function lerArquivo(texto) {
    var t = String(texto || '').replace(/^﻿/, '');
    t = t.replace(/^\s*\/\*[\s\S]*?\*\//, ''); // remove o comentário do início
    var inicio = t.indexOf('{');
    var fim = t.lastIndexOf('}');
    if (inicio < 0 || fim < inicio) {
      throw new Error('O arquivo de dados está vazio ou incompleto (faltam as chaves { }).');
    }
    try {
      return JSON.parse(t.slice(inicio, fim + 1));
    } catch (erro) {
      throw new Error('O arquivo de dados tem um erro de digitação (vírgula, aspas ou chave). ' +
        'Detalhe técnico: ' + erro.message);
    }
  }

  function registrarNoPainel(CMS) {
    if (!CMS || typeof CMS.registerCustomFormat !== 'function') return false;
    CMS.registerCustomFormat('pontos-js', 'js', {
      fromFile: lerArquivo,
      toFile: function (dados) { return gerarArquivo('DADOS_PONTOS', dados); }
    });
    CMS.registerCustomFormat('projeto-js', 'js', {
      fromFile: lerArquivo,
      toFile: function (dados) { return gerarArquivo('DADOS_PROJETO', dados); }
    });
    return true;
  }

  var api = { gerarArquivo: gerarArquivo, lerArquivo: lerArquivo, registrarNoPainel: registrarNoPainel };
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    raiz.FormatosDados = api;
  }
})(typeof window !== 'undefined' ? window : this);
