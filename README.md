# Mapa interativo de Cordisburgo (MG)

Mapa interativo com espaços e ruas de Cordisburgo (MG), terra natal de João Guimarães Rosa.

- **Autoria:** Clara Campetelli Amaral (Universidade de São Paulo, USP)
- **Financiamento:** Fundação de Amparo à Pesquisa do Estado de São Paulo (FAPESP), processo nº 2025/24088-1 (Bolsa de Iniciação Científica), no âmbito do Projeto Temático Métis: artes e semânticas da criação e da memória (processo nº 2020/07886-8).
- **Versão:** 1.0 (dezembro de 2026)

As opiniões, hipóteses e conclusões ou recomendações expressas neste material são de responsabilidade do(s) autor(es) e não necessariamente refletem a visão da FAPESP.

## Como citar

AMARAL, Clara Campetelli. **Mapa interativo de Cordisburgo (MG)**. Versão 1.0. São Paulo, 2026. Disponível em: [endereço do site]. Acesso em: [data].

A página "Sobre o projeto" do site gera a citação atualizada (ABNT e APA) com o endereço correto.

## Conteúdo do repositório

| Caminho | O que é |
|---|---|
| `index.html` | Página do mapa |
| `lista.html` | Lista de pontos em texto (consulta, impressão, acessibilidade e download dos dados) |
| `sobre.html` | Sobre o projeto: objetivos, metodologia, autoria, financiamento e citação |
| `dados/pontos.js` | **Todos os pontos** (nome, categoria, coordenadas, descrição, fotos e vídeos) |
| `dados/projeto.js` | Textos da página "Sobre o projeto" e créditos do rodapé |
| `fotos/` | Fotos do site |
| `admin/` | Painel de edição (Decap CMS) e ferramenta para reduzir fotos |
| `css/`, `js/`, `bibliotecas/` | Aparência e funcionamento do site (não é preciso editar) |

O site é estático: não usa banco de dados, serviços pagos nem chaves de acesso. Funciona também aberto
direto do computador (dois cliques em `index.html`), sem internet; nesse caso, só o mapa de fundo não aparece.

## Licenças de terceiros

- Mapa de fundo: dados © colaboradores do OpenStreetMap (ODbL)
- Leaflet 1.9.4 (BSD-2-Clause), em `bibliotecas/leaflet/`
- qrcode-generator (MIT), em `bibliotecas/qrcode/`
- Fontes Literata e Barlow Semi Condensed (SIL Open Font License 1.1), em `bibliotecas/fontes/`
- Painel de edição: Decap CMS (MIT), carregado de jsDelivr ou unpkg

As fotografias têm a autoria da autora, Clara Campetelli Amaral, e devem ser citadas como tal.
