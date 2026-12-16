# Changelog

Todas as mudanças relevantes deste pacote são documentadas aqui.
O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e
[Semantic Versioning](https://semver.org/lang/pt-BR/).

## [1.0.1] — 2026-12-16

### Fixed

- `normalizeContentSlug` agora remove **qualquer** prefixo de locale BCP-47 no início do
  caminho de conteúdo (`pt-br/`, `en/`, `es/`, `en-us/`, `es-419/`, `ZH-HANS/`…), e não
  apenas `pt-br/`. Antes, slugs de idiomas futuros (ex.: `es/mais-valia.mdx`) permaneciam
  com o prefixo. Correção compatível (patch); refs `estudemarxismo/cms#58`.

## [1.0.0] — 2026-12-16

### Added

- Extração inicial do `@estudemarxismo/shared` para o repositório `estudemarxismo/schemas`
  (ADR *"Extração de `@estudemarxismo/shared`"*, `estudemarxismo/cms`).
- Módulos por domínio com subpath exports:
  - `content-schemas.ts` — contratos de conteúdo unificados (CMS `site-schemas.ts` × site
    `content-schemas.ts`): `CATEGORIAS_PRINCIPAIS`, `NIVEIS_LEITURA`, `PERFIS_TRILHA`,
    `LICENCAS`, `STATUS_CONTEUDO`, `IDIOMAS`, os 5 schemas de coleção, proveniência e helpers.
  - `roles.ts` — `USER_ROLES`, `ROLE_PERMISSIONS`, status editoriais, alvos de rascunho e
    `getAvailableDraftActions`.
  - `api-contracts.ts` — `DraftSchema`, `UserSchema`, inputs de API, catálogos, templates e páginas.
  - `media.ts` — `MEDIA_KINDS`, limites, detecção de mídia e embeds externos allowlisted.
- Build `tsc` (NodeNext/ES2023, `strict`, `declaration`), suíte de testes (vitest) portada do CMS
  e `golden-payloads.test.ts` como smoke de contrato.

### Notes

- **zod 4.6.7** (peer dependency, pin exato). O CMS migrou para a mesma versão antes desta extração.
- Reconciliado o lado **mais estrito** onde CMS e site divergiam; em especial
  `authorRefSchema.nome` agora aplica `.trim()` (o site alinhará no PR seguinte).
- Apresentação (`CATEGORY_META`/`classifyHistoricalPeriod` do site) permanece **local no site**,
  fora do contrato de dados.
