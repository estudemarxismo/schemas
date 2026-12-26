# Changelog

Todas as mudanças relevantes deste pacote são documentadas aqui.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o
versionamento segue [Semantic Versioning](https://semver.org/lang/pt-BR/) (semver
estrito — ver a seção *Política de releases* no `README.md`).

Cada entrada corresponde a uma tag anotada `vX.Y.Z` publicada em
`estudemarxismo/schemas`; as datas são as datas dos commits/tags no git.

## [Unreleased]

### Segurança

- **GATE 2 `pull_request_target` — anti-forja do PRÓPRIO workflow (`t_2b76109d`, espelha `site#125`, `#113`):** o anti-forja anterior protegia o **código** do gate (roda `scripts/` do ref base), mas o **arquivo de workflow** ainda era o do merge ref do PR: em `pull_request` o GitHub executa a definição **trazida pelo PR**, então bastava editar `.github/workflows/gate2-review.yml` (trocar o `run:` do gate por `echo ok`) para o check obrigatório `GATE 2 — parecer @sec` ficar **verde sem parecer**. O gatilho passa a `pull_request_target`: nele o GitHub executa **sempre a definição do branch padrão** (a `main`) — o workflow, e qualquer `actions/checkout` sem `ref`, vêm do branch padrão do repositório base, nunca do PR — e a edição trazida pelo PR é ignorada. O job observa os cuidados do evento: checkout **explícito** do branch padrão (`ref: github.event.repository.default_branch`, `fetch-depth: 0`, `persist-credentials: false` — e sem nenhuma expressão `github.event.pull_request.*`/`github.head_ref` no `ref:`, o que deixaria a regra Semgrep `pull-request-target-code-checkout`, gate obrigatório, vermelha), head do PR materializado **apenas como objeto git** (`refs/pull/<N>/head`, vale para PRs de fork; validado contra o `head.sha` do evento, *fail-closed*), valores do evento só por `env:` (`PR_NUMBER`/base ref validados), token de **leitura** e nenhum `run`/checkout de código do PR. Invariante novo em `tests/gate2-trigger.test.ts`; runbook `docs/runbooks/gate2-review-check.md` (§Gatilho `pull_request_target`, §Limites conhecidos). **Pré-requisito de plataforma:** desde **02/12/2026** o GitHub **bloqueia `pull_request_target` por padrão em repositórios públicos** — o gatilho só opera com uma **Actions event policy** aplicável (`POST /repos/estudemarxismo/schemas/actions/policies`, `workflow_path` = `.github/workflows/gate2-review.yml`, `allowed_events: ["pull_request_target"]`; exige admin do repo). Sem a policy, cada run morre em **`startup_failure`** e o contexto obrigatório **não é publicado**. A mesma migração foi aplicada em `estudemarxismo/cms` (card `t_2b76109d`).
- **GATE 2: o check deixa de cair para o disco (cwd) quando o `git show` do ref alvo falha (`#25`, card `t_ccc89f86`):** `readDoc`/`loadAllowlist` de [`scripts/check-gate2-review.mjs`](scripts/check-gate2-review.mjs) liam o **cwd** (árvore do PR no CI) se `git show <ref alvo>:<path>` falhasse — era o único caminho restante que consultava a árvore do PR, contradizendo o runbook. Removido o fallback: a lista vem de `git ls-tree <ref alvo> docs/reviews` e o conteúdo **exclusivamente** de `git show <ref alvo>:<path>`; um `git show` que falhe devolve `null` e o candidato é descartado (a allowlist ausente no ref alvo cai na *default*). Regressão E-D3 em [`tests/gate2-self-review-forge.test.ts`](tests/gate2-self-review-forge.test.ts) (card `t_ccc89f86`): um PR que reescreve no próprio diff um parecer `REPROVADO → APROVADO` sai `1` — o RED (`exit 0`) é contra o script da **base** `46530b9`, e o caso trava o comportamento corrigido em `d58c3e9` (não foi o commit do fallback que mudou o E-D3). Cobertura automatizada dos dois vetores do fallback (allowlist e `readDoc`) no mesmo arquivo de teste (S5 do parecer da rodada 2, card `t_8f639fae`): com o fallback de disco restaurado os dois casos ficam RED; no script atual, GREEN.

- **GATE 2 à prova de auto-parecer — o parecer é lido só do ref base, nunca do diff do PR (card `t_3625ab93`):** o `scripts/check-gate2-review.mjs` aceitava um `docs/reviews/*-review.md` presente no **diff do próprio PR** e o lia da árvore do PR (`listReviewDocs().inPr` + `readDoc(path, preferHead)` lendo `HEAD_SHA:<path>`). Um colaborador com push deixava o check `GATE 2 — parecer @sec` verde **sem revisão independente**, bastando incluir um parecer forjado (`verdict: APROVADO`, `pr: #N`, `head:` de um commit anterior do PR — o drift docs-only era permitido pela regra de ancestralidade). O parecer passa a ser procurado **exclusivamente no ref alvo** (`GATE2_TARGET_REF`, ex.: `origin/main`): a lista vem de `git ls-tree <ref alvo> docs/reviews` e o conteúdo de `git show <ref alvo>:<path>`; a árvore do PR nunca é consultada (a busca cross-repo continua lendo os repositórios irmãos via GitHub API, nunca do diff). Dry-run (E-D): PR com parecer forjado no diff saía `0` (`✅ Parecer APROVADO localizado`) e passa a sair `1` (`❌ Sem parecer APROVADO`). Regressão em `tests/gate2-self-review-forge.test.ts`; runbook `docs/runbooks/gate2-review-check.md` (§O que o check verifica). Correção irmã em revisão/aprovada nos PRs #124 (`site`) e #235 (`cms`).

- **GATE 2 à prova de forja — executa o check do ref base, nunca da árvore do PR (`t_37f37a63`, espelha `site#113`/PR #114):** o job `GATE 2 — parecer @sec` rodava `node scripts/check-gate2-review.mjs` da árvore do PR (merge ref) — um PR podia substituir o script por `process.exit(0)` e ficar verde sem parecer `APROVADO`. O passo passa a materializar `scripts/` do ref base confiável (`GATE2_TARGET_REF` = `origin/main`) num diretório temporário (`git archive`) e a rodar o gate de lá — *fail-closed*. Invariante em `tests/infra-config.test.ts`; runbook `docs/runbooks/gate2-review-check.md` (§Anti-forja, §Limites conhecidos, com a dívida residual: o arquivo de workflow ainda vem do PR em `pull_request`).
- **`minimatch` transitivo 10.2.6 → 11.0.22 via `overrides.typedoc` (`#19`):** fecha os dois alertas medium do Dependabot Alerts — **GHSA-g3hv-75wg-m249** / **CVE-2026-118764** (negação de serviço por amplificação de `globparts`; corrigido em 11.0.1) e **GHSA-c859-jr93-m5j4** / **CVE-2026-140006** (`minimatch.escape()`; corrigido em 11.0.8). Cadeia: `typedoc@0.28.20 → minimatch@^10.2.5 → 10.2.6` (única instância vulnerável; `eslint`, `@eslint/config-array` e `@typescript-eslint/typescript-estree` já resolviam `11.0.20`). `typedoc@0.28.20` é a última estável publicada e fixa `minimatch@^10.2.5`, cujo último 10.x é o próprio `10.2.6` (sem patch na linha 10; o `npm audit` só oferece downgrade semver-major para `typedoc@0.23.25`) ⇒ `overrides: { "typedoc": { "minimatch": "11.0.22" } }` no `package.json` raiz, com o `minimatch` do topo subindo junto (`@isaacs/nonrecursive-glob-match` 1.1.9 → 1.1.10). **Cuidado conhecido:** o `typedoc@0.28.20` chama `Minimatch#matchOne` (removido no `minimatch@11`) em `glob()`/`discoverFiles` (`dist/node-utils.js:328`) — só quando a varredura do entry point encontra um diretório. Com `entryPoints: ["src/index.ts"]` + `entryPointStrategy: "resolve"` e `src/` plano (5 arquivos, sem subdiretório) o caminho não é exercido e `docs:build` + `docs:check` passam (2 warnings do baseline); **se `src/` ganhar subdiretório (ou o `typedoc.json` passar a `expand`), o Autodoc quebra com `TypeError: mini.matchOne is not a function`** — reavaliar/remover o override quando o `typedoc` suportar o `minimatch@11`. Gates: `npm audit` 0 · typecheck 0 · lint 0 · test 4 arquivos/65 passed · build 0 · docs:build + docs:check 0 · `npm pack --dry-run` ok.

## [1.5.0] - 2026-12-21

### Adicionado

- **`destacar_na_timeline` e `timeline_meta` no `textoSchema` (Issue
  `estudemarxismo/site#28`):** campos opcionais retrocompatíveis para um texto
  publicado virar marco automático da Linha do Tempo (trilha `teorico`).
  `destacar_na_timeline` é `boolean` com default `false`; `timeline_meta` é o
  novo **`timelineMetaSchema`** (+ tipo `TimelineMeta`), objeto estrito com
  allowlist de 5 campos — `titulo_curto`, `local_publicacao`,
  `conceito_destaque`, `impacto` e `explorador_isotype` (reusa o
  `timelineIsotypeSchema`, inclusive o refinamento `horas_necessarias <
  total_horas` do `workday`). Chave desconhecida em `timeline_meta` é erro de
  validação (`.strict()`), e `timeline_meta` sem `destacar_na_timeline: true`
  falha no refinamento com issue em `path: ['timeline_meta']`. A raiz do
  `textoSchema` continua *strip* (campos desconhecidos, como
  `copyrightReviewed*`, seguem descartados no publish do CMS);
  `SITE_CONTENT_SCHEMAS` mantém as 5 chaves e os golden payloads ficam
  inalterados.

### Alterado

- **Documentação de contrato — `DraftHistoryEvent.actorEmail` (sem mudança de
  schema e sem mudança de tipo):** o campo passa a vir **vazio (`''`)** para
  leitores sem direito à PII de colegas — hoje só o `webmaster` recebe o e-mail;
  `revisor`/`escritor` recebem `''` com `actorName` preservado (R12 da spec
  `autenticacao-e-rbac` do CMS, `resolveHistoryActor`). O TSDoc do campo e do
  `actorName` passam a declarar essa semântica; o tipo continua `string` e a
  chave sempre existe.

## [1.4.0] - 2026-12-20

### Added

- **Revisão editorial (Issue #15):**
  - `ReviewCommentSchema` ganhou, opcionais e nullable, `parentCommentId` e
    `fieldPath` (thread/anchor de campo) e os campos de **resolução**
    `resolvedAt`/`resolvedBy`/`resolvedByName` — a thread de comentários internos
    do rascunho passa a distinguir comentários abertos de resolvidos.
  - `DraftSchema` ganhou, opcionais e nullable, `prStatus` (`open`/`merged`/`closed`)
    e `ciStatus` (`unknown`/`queued`/`in_progress`/`success`/`failure`) — o status
    do Pull Request e do CI do rascunho publicado, exibido no card do editor.
  - `CreateReviewCommentInputSchema` ganhou os campos opcionais `parentCommentId`
    e `fieldPath` (respostas na thread e comentário ancorado a um campo).
  - **Novo contrato de diff** rascunho × versão publicada (`main`):
    `DraftDiffSchema` (+ `DraftDiffFieldSchema`, `DraftDiffLineSchema` e os tipos
    `DraftDiff`/`DraftDiffField`/`DraftDiffLine`) — resultado campo-a-campo +
    texto (por linha) para a aba "Comparação" da tela de revisão.

## [1.3.0] - 2026-12-19

### Added

- **Campos de auditoria da revisão de direitos autorais no `DraftSchema`** (Issue
  #52 / achado C11): `copyrightReviewedBy` (`users.id`), `copyrightReviewedByName`
  e `copyrightReviewedAt` (ISO) — opcionais e nullable para não quebrar o contrato
  de consumidores já pinados. Expõem, no `Draft` hidratado, **quem** revisou os
  direitos autorais e **quando**, para renderização em modo leitura.

## [1.2.0] - 2026-12-19

### Added

- **`FONTES_ORIGEM`** (enum `'mia' | 'autoral' | 'outro'`) + tipo `FonteOrigem` e o
  campo opcional **`fonte_origem`** nos schemas de conteúdo — origem canônica da
  proveniência, substituindo a heurística por regex (`isMiaSource`) sobre o
  `fonte_nome` de texto livre (Issue #52 / auditoria Squad Tech, achado C11).
- Campo **`obra_terceiros`** (boolean, default `false`): quando `true`, o schema
  de análise força `tipo: 'guia'` — obra de terceiros é publicada como guia de
  leitura, nunca como dossiê/ensaio/biografia própria (Issue #52 §3).

### Changed

- **Regra de créditos MIA** (Issue #52 §2): com `fonte_origem: 'mia'` sob
  `licenca: 'CC BY-SA 4.0'`, o conteúdo passa a exigir crédito explícito a
  `tradutores` e/ou `transcritores_mia` (reuso de obra de terceiros por
  tradução/transcrição). A regra de `fonte_url` do MIA permanece.
- **Compatibilidade de leitura**: a heurística por regex (`isMiaSource`) é
  preservada **apenas** para o acervo legado (conteúdo sem `fonte_origem`) e
  **apenas** para a regra de `fonte_url`; a origem declarada sempre manda e não
  há regressão para o conteúdo existente.

## [1.1.0] - 2026-12-17

### Added

- **`PublishDraftInputSchema`** (+ tipo `PublishDraftInput`) — corpo de
  `POST /api/drafts/:id/publish` com `expectedVersion` (inteiro positivo) **obrigatório**:
  concorrência otimista por revisão no publish (ADR-0010 *"Concorrência na publicação"*,
  parte **a**, `estudemarxismo/cms`). O servidor compara com a versão atual da revisão e
  responde **409 `STALE_DRAFT`** com `{ currentVersion, lastEditedBy, lastEditedAt }` quando a
  aba carregou uma revisão obsoleta — antes disso o publish não detectava staleness de
  negócio (só o `git push --force-with-lease`, que compara refs Git). Adição compatível:
  schema novo, nenhum contrato existente mudou.
- Cobertura de contrato do publish em `tests/contracts.test.ts` (campo obrigatório,
  rejeição de `0`/negativo/fracionário/string, campos extras ignorados).

### Changed

- `README.md`: exemplo de instalação passa a apontar para `@estudemarxismo/shared@1.1.0`.
- `README.md`: o pacote documenta a política de releases (semver estrito, tag = release,
  notas automáticas e CHANGELOG no mesmo commit da versão). Refs `estudemarxismo/cms#58`.

## [1.0.1] - 2026-12-16

### Fixed

- `normalizeContentSlug` agora remove **qualquer** prefixo de locale BCP-47 no início do
  caminho de conteúdo (`pt-br/`, `en/`, `es/`, `en-us/`, `es-419/`, `ZH-HANS/`…), e não
  apenas `pt-br/`. Antes, slugs de idiomas futuros (ex.: `es/mais-valia.mdx`) permaneciam
  com o prefixo. Correção compatível (patch); refs `estudemarxismo/cms#58`.
- Cobertura de teste dedicada em `tests/content-schemas.test.ts` para prefixos de locale
  multi-idioma (incluindo caixa alta como `ZH-HANS/`).

### Added

- `AGENTS.md` (docs de repositório, empacotados na versão): guardrails de fonte única,
  semver estrito, aprovação antes de publicar, gates obrigatórios, política de segredos e
  regras de compatibilidade para os dois consumidores.

## [1.0.0] - 2026-12-16

### Added

- Extração inicial do `@estudemarxismo/shared` para o repositório `estudemarxismo/schemas`
  (ADR *"Extração de `@estudemarxismo/shared`"*, `estudemarxismo/cms`; commit `e4638f8`,
  `closes estudemarxismo/cms#61`).
- **4 entrypoints** por domínio, com subpath exports no `package.json`:
  - `@estudemarxismo/shared` (`.` → `src/index.ts`) — reexport de tudo;
  - `@estudemarxismo/shared/content` (`content-schemas.ts`) — contratos de conteúdo
    unificados (CMS `site-schemas.ts` × site `content-schemas.ts`):
    `CATEGORIAS_PRINCIPAIS`, `NIVEIS_LEITURA`, `PERFIS_TRILHA`, `LICENCAS`,
    `STATUS_CONTEUDO`, `IDIOMAS`, os 5 schemas de coleção, proveniência e helpers;
  - `@estudemarxismo/shared/roles` (`roles.ts`) — `USER_ROLES`, `ROLE_PERMISSIONS`,
    status editoriais, alvos de rascunho e `getAvailableDraftActions`;
  - `@estudemarxismo/shared/media` (`media.ts`) — `MEDIA_KINDS`, limites, detecção de
    mídia e embeds externos allowlisted.
  - `api-contracts.ts` — `DraftSchema`, `UserSchema`, inputs de API, catálogos, templates
    e páginas (entra no entrypoint raiz).
- Build `tsc` (NodeNext/ES2023, `strict`, `declaration`) e `engines` Node `^24.11.0 || ^26.0.0`.
- Suíte de testes (vitest) portada do CMS — `content-schemas.test.ts`,
  `contracts.test.ts`, `media.test.ts` — mais `golden-payloads.test.ts` (fixtures de
  payload real) como smoke de contrato.
- CI (`ci.yml`: `npm ci` → `typecheck` → `test` → `build` em push para `main` e PRs) e
  release (`release.yml`: `npm ci` → `build` → `npm publish` no GitHub Packages disparado
  por tag `v*`).

### Notes

- **zod 4.6.7** como `peerDependency` com pin exato — instância única garantida no
  consumidor. O CMS migrou para a mesma versão antes desta extração.
- Reconciliado o lado **mais estrito** onde CMS e site divergiam; em especial
  `authorRefSchema.nome` agora aplica `.trim()` (o site alinhará no PR seguinte).
- Apresentação (`CATEGORY_META`/`classifyHistoricalPeriod` do site) permanece **local no site**,
  fora do contrato de dados.

[Unreleased]: https://github.com/estudemarxismo/schemas/compare/v1.5.0...HEAD
[1.5.0]: https://github.com/estudemarxismo/schemas/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/estudemarxismo/schemas/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/estudemarxismo/schemas/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/estudemarxismo/schemas/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/estudemarxismo/schemas/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/estudemarxismo/schemas/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/estudemarxismo/schemas/releases/tag/v1.0.0