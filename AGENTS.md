# AGENTS.md — Estude Marxismo · Schemas (`estudemarxismo/schemas`)

Regras para qualquer agente de IA (Hermes, Claude Code, Codex, Cursor, Copilot ou chat assistido) que atue neste repositório. **Metodologia v2**, adotada em 20/12/2026 (plano de adequação v2, decisões D2–D11). Este repositório guarda o pacote **`@estudemarxismo/shared`**: fonte única de verdade dos schemas Zod e contratos de API compartilhados entre o CMS (`estudemarxismo/cms`) e o site (`estudemarxismo/site`). As dez regras originais do repositório continuam valendo e estão no §5.

## 1. Ecossistema

O **Estude Marxismo** (`estudemarxismo.com.br`) é uma plataforma educacional livre, gratuita, sem fins lucrativos, sob licença **CC BY-SA 4.0** e em PT-BR. A organização [`github.com/estudemarxismo`](https://github.com/estudemarxismo) tem **três repositórios**:

| Repositório | Domínio | Stack | Deploy |
| :--- | :--- | :--- | :--- |
| `estudemarxismo/schemas` (este) | pacote `@estudemarxismo/shared`: schemas Zod e contratos de API compartilhados | TypeScript 5.9, Zod `peerDependency` 4.6.7, Vitest | GitHub Packages (`npm.pkg.github.com`) |
| `estudemarxismo/cms` | painel editorial e administrativo (`central.estudemarxismo.com.br`) | monorepo npm workspaces: `apps/api` (Node 24/26, Hono, `node:sqlite`, Drizzle, Zod) + `apps/web` (React 19, Vite, Tailwind CSS 4) | Docker/Coolify + Cloudflare Tunnel + Cloudflare Access (Zero Trust) |
| `estudemarxismo/site` | portal público (`estudemarxismo.com.br`) | Astro 7.4, React 19 (islands), Tailwind CSS 4, Pagefind | Cloudflare Workers (Static Assets) |

Os demais repositórios do ecossistema têm o próprio `AGENTS.md`; no workspace local, o `AGENTS.md` da raiz aponta para os três.

### Contrato entre repos — por versão publicada

- A mudança de contrato **começa aqui**: PR → review → release (`vX.Y.Z` em tag anotada no SHA aprovado da `main` → `.github/workflows/release.yml` → GitHub Packages) → bump do pin **exato** nos dois consumidores (`cms/apps/api/package.json`, `cms/apps/web/package.json` e `site/package.json`) dentro do range revisado. O contrato chega aos consumidores **por versão publicada**, nunca por cópia.
- O ledger canônico das versões publicadas (versão → tag → SHA do commit de release → issue de origem) é `RELEASES.md`; as notas de cada versão ficam no [CHANGELOG.md](./CHANGELOG.md). O pin vigente de cada consumidor está no respectivo `package.json`.
- O guard `scripts/check-shared-pin.mjs` (idêntico nos dois consumidores, roda no CI) compara os pins dos `main` remotos e falha em drift; os dois consumidores fixam a **mesma** versão exata.
- Superfície pública (`exports` do `package.json`): `.` (`src/index.ts`), `./content` (`content-schemas.ts`), `./roles` (`roles.ts`), `./media` (`media.ts`); `api-contracts.ts` alimenta o entrypoint raiz.
- Decisões estruturais (ADRs) vivem em `estudemarxismo-cms/docs/adr/` — por exemplo a ADR-0001 (extração do shared) e a ADR-0018 (release do shared: tag anotada no SHA aprovado da `main`).

### Leitura mínima

- [README.md](./README.md) — instalação, uso e consumo pelos consumidores (`cms` e `site`).
- [RECONSTRUCAO.md](./RECONSTRUCAO.md) — guia de reconstrução do pacote (release, consumo, guard).
- [CHANGELOG.md](./CHANGELOG.md) — notas por versão (Keep a Changelog).
- `RELEASES.md` — ledger canônico: versão → tag → commit de release → data → issue → resumo.

## 2. Roster e pipeline

**@maestro** (orquestrador, não executa) e cinco especialistas:

| Perfil | Entrega | Artefato |
| :--- | :--- | :--- |
| `@arq` | spec técnica (no repo de origem), ADR (no `cms`), contrato | `cms/docs/specs/<feature>.md` com `contrato: <semver>`; ADR em `cms/docs/adr/` |
| `@ui-ux` | UX da feature (se `area: frontend`), no repo de origem | `docs/ux/<feature>.md` |
| `@dev` | implementação com TDD | `src/**` + `tests/**` no mesmo PR |
| `@sec` | review independente (AppSec + QA) | `docs/reviews/<feature>-review.md` no repo de origem |
| `@documentador` | documentos e release (CHANGELOG, README, ledger, status de ADR) | commits `docs(...)` / `chore(release): ...` |
| `@infra` | CI/CD, segredos, governança do GitHub | workflows, settings |

Perfis extintos: `fe`, `be`, `tl`, `pm`, `qa` (QA absorvido pelo `@sec`).

Pipeline, nesta ordem:

```text
@arq (spec no repo consumidor; ADR no cms; contrato = semver)
  → @ui-ux (docs/ux, se area: frontend)
  → GATE 1 (PO aprova spec + UX)
  → @dev (TDD: RED → GREEN → REFACTOR)
  → @sec (docs/reviews/<feature>-review.md; veredito APROVADO/REPROVADO)
  → @documentador (CHANGELOG, README, ledger RELEASES.md)
  → GATE 2 (PO autoriza; merge squash do PR)
  → release (tag anotada vX.Y.Z aprovada pelo PO) → GitHub Packages → bump de pin nos 2 consumidores
```

## 3. Gates

### G0 — Plano

Antes de qualquer ação relevante (feature, mudança de contrato, refactor amplo, release, comando destrutivo), apresente um plano curto — passos, riscos, mitigação — e aguarde aprovação do PO. Nada destrutivo (apagar arquivos, `reset`, force-push) sem confirmação explícita.

### GATE 1 — Spec + UX

- Entrada: spec no repositório de origem da issue (`cms/docs/specs/<feature>.md` ou `site/docs/specs/<feature>.md`) com frontmatter completo (`feature`, `status`, `area`, `risco_provisorio`, `risco_efetivo`, `triagem.*`, `contrato`, `adr`, `issue`, `branch`, `data`) e triagem das cinco perguntas: **muda auth? trata PII/menor? muda contrato cross-repo? mexe em dinheiro? migração destrutiva?** Mudança de contrato cross-repo responde `true` a `contrato_cross_repo` ⇒ `risco_provisorio: alto` ⇒ STRIDE completo.
- O campo `contrato` da spec é o semver de `@estudemarxismo/shared` que a feature exige (ex.: `1.4.0`) — é este repositório que publica essa versão.
- Efeito: `status: draft → aprovado` (escopo congelado). Sem GATE 1 não começa código de produção.

### GATE 2 — Review + merge squash

- Entrada: `docs/reviews/<feature>-review.md` (no repo de origem) com `verdict: APROVADO` (`bloqueante: 0`, `alto: 0`, nenhum check `FAIL`), `range` congelado `<base>..<head>` em SHAs completos e checks determinísticos colados (comando · versão · exit code · contagem · SHA): testes, lint, **Semgrep, Trivy, Gitleaks**. Check ainda não instrumentado no repo é registrado como `N/A — não instrumentado (card t_XXXXXXXX)`; nunca `PASS` inventado.
- `[BLOQUEANTE]` e `[ALTO]` sempre voltam ao `@dev`; `[MÉDIO]` e `[SUGESTÃO]` só viram pendência com id de card. Segredo em claro é `[BLOQUEANTE]` independente do risco (rotação + card `@infra`). **Circuit Breaker:** três rodadas `REPROVADO` na mesma feature ⇒ escala ao PO.
- Cross-repo = **2 reviews** (produtor e consumidor) e **pin no range revisado**: o review do `schemas` cobre a tag `vX.Y.Z` no SHA aprovado; o review do consumidor cobre o bump do pin.
- PR: branch `feat/issue-<N>-<slug>` (correção: `fix/issue-<N>-<slug>`), linha `Closes estudemarxismo/<repo>#N`, revisão do `@sec` no range revisado.
- Merge: **squash-only**, autorizado pelo PO. Este repositório é **público** e a `main` está protegida pelo ruleset `protege-main` **ativo** (`enforcement: active`, alvo `~DEFAULT_BRANCH`): PR obrigatório, deleção de branch e force-push bloqueados. Checks obrigatórios: `verify` (typecheck + test + build), `docs` (build do Autodoc TypeDoc + gate de warning novo contra `docs/typedoc-baseline.txt`), `Gitleaks (secret scan)`, `Semgrep (SAST — fail-on ERROR)` e `Trivy (fs — vuln,secret,misconfig · fail CRITICAL/HIGH)`. O ruleset **não exige revisor aprovador** (`required_approving_review_count: 0`) e aceita merge, squash e rebase, então o squash e a revisão do `@sec` continuam sendo regra **procedural** do GATE 2 — o que o GitHub impõe é PR + checks verdes. Bypass (`always`): `OrganizationAdmin`. Irmãos: `estudemarxismo/site` tem o mesmo ruleset ativo (7 checks exigidos: `Qualidade & Segurança`, `E2E & A11y (shard 1/2)`, `E2E & A11y (shard 2/2)`, `Lighthouse CI (mobile)`, `Gitleaks (secret scan)`, `Semgrep (SAST — fail-on ERROR)`, `Trivy (fs — vuln,secret,misconfig · fail CRITICAL/HIGH)`); `estudemarxismo/cms` também é **público** e tem `protege-main` ativo com 6 checks exigidos (inclui Semgrep e Trivy) — a lista de checks exigidos difere por repositório.
- **Publicação (fora do GATE 2, exige aprovação própria):** tag anotada `vX.Y.Z` no SHA aprovado da `main` → `release.yml` → GitHub Packages. Sem aprovação explícita do dono não há commit de release nem tag.

## 4. Artefatos obrigatórios por etapa

| Etapa | Artefato | Onde | Obrigatório quando |
| :--- | :--- | :--- | :--- |
| `@arq` | spec | `cms/docs/specs/<feature>.md` ou `site/docs/specs/<feature>.md` (template do repo de origem) | toda mudança de contrato; `contrato: <semver>` preenchido |
| `@arq` | ADR | `estudemarxismo-cms/docs/adr/adr-NNNN-<slug>.md` | decisão global/estrutural (ex.: breaking change, política de release); status terminal `Aprovado (DD/MM/AAAA)` ou `Superseded by adr-NNNN` |
| `@dev` | código + testes | `src/**`, `tests/**`, no mesmo PR | toda entrega (TDD; golden payloads em `tests/golden-payloads.test.ts` quando o contrato muda) |
| `@sec` | review | `docs/reviews/<feature>-review.md` no repo de origem | todo PR que não é docs-only |
| `@documentador` | release | `CHANGELOG.md` na seção `[X.Y.Z]` + `package.json` `version` + tag anotada `vX.Y.Z` + linha no ledger `RELEASES.md` | toda versão publicada |
| `@documentador` | docs | `README.md`, `RECONSTRUCAO.md`, `RELEASES.md`, build do Autodoc | depois do `@sec` APROVADO, antes do GATE 2 |
| `@infra` | governança | workflows (CI, release), settings do repo | mudança de processo, CI ou segredo |

- **`CHANGELOG.md`** segue Keep a Changelog: entradas em `[Unreleased]` durante o desenvolvimento, classificadas em `Adicionado`, `Alterado`, `Corrigido`, `Segurança`; a seção `[X.Y.Z]` é fechada **no mesmo commit** da versão.
- **`RELEASES.md`** recebe uma linha por release (versão, tag, commit de release, data, issue de origem, resumo). É a fonte para conferir o pin dos consumidores.
- **Autodoc:** build do TypeDoc da API pública sem warnings de símbolo não documentado nem link quebrado (D9; baseline versionado).

## 5. Guardrails — as 10 regras do pacote

1. **Fonte única.** Todo schema de conteúdo/contrato compartilhado vive AQUI. Cópias nos consumidores são proibidas — mudança de contrato começa neste repo e chega aos consumidores **por versão publicada**, nunca por cópia.
2. **Docs vivos e ADR.** Decisões arquiteturais vivem em ADR no repositório de origem do projeto (`estudemarxismo-cms/docs/adr/`). Mudança de rumo exige **NOVO ADR** ("Superseded by adr-NNNN") — nunca editar ADR aprovado.
3. **Aprovação antes de publicar.** Sem commit de release nem tag `vX.Y.Z` sem aprovação explícita do dono. Release = tag anotada aprovada → `release.yml` publica no GitHub Packages.
4. **Semver estrito.** Patch = correção compatível; minor = adição compatível; **major = breaking** (exige ADR + plano de migração dos dois consumidores). Tag anotada `vX.Y.Z` no SHA aprovado da `main`; `CHANGELOG.md` atualizado no mesmo commit da versão. A versão é bumpada **por release** (D5), nunca a cada commit.
5. **Política de versões.** Apenas estáveis/LTS (nunca alpha/beta/RC/canary); pinagem exata (`save-exact=true`); `engine-strict=true`; **zod é `peerDependency` com pin exato (4.6.7)** — nunca dependência direta.
6. **Releases são imutáveis.** Versão publicada não se sobrescreve; correção = nova versão. Tag publicada nunca é movida nem reescrita.
7. **Gates obrigatórios antes de qualquer entrega.** `npm ci` → `typecheck` → **`lint`** → `test` → `build` → `npm pack --dry-run` (o tarball contém apenas `dist/`, `package.json`, `README.md`, `CHANGELOG.md`).
8. **Commits referenciam a issue de origem** (`closes estudemarxismo/cms#N` ou `estudemarxismo/site#N`), conforme AGENTS do workspace. Nunca `git add -A` sem conferir o conteúdo; nunca `--no-verify`; nunca `push --force` (histórico publicado não se reescreve). Conventional Commits em pt-BR.
9. **Segredos.** Jamais embutir tokens em `.npmrc`, workflows ou URLs de git. Registry usa `${NODE_AUTH_TOKEN}` (CI: `secrets.GITHUB_TOKEN`). Segredo encontrado é `[BLOQUEANTE]` (rotação + card `@infra`).
10. **Compatibilidade.** O pacote serve dois consumidores (Astro 7.4 / Node 24+). Breaking change só com major + janela de migração documentada.
11. **Limites de busca do worker.** O worker trabalha dentro do seu workspace/repo; se um arquivo não estiver lá, leia do **caminho canônico** do repositório (`C:/Users/pspon/Desktop/20-Areas/Dev-Workspace/estudemarxismo/estudemarxismo-schemas`). **Jamais** varrer `~`, `C:/Users/pspon`, `Desktop`, `Documents` ou `OneDrive` — um `find`/`ls -R` no home dispara downloads do OneDrive no laptop do PO. Não achou? Pare e reporte no card — não explore o disco. Todo card cita o caminho absoluto do repo no body.

Complementos v2: **nada deletado sem confirmação** do PO (arquivo, pasta, schema, export ou dado); **escopo** — não alterar código fora da issue/spec nem remover funcionalidade existente sem pedido explícito; **docs vivas** — toda decisão global vira ADR, spec ou doc no repositório, nunca só no chat.

## 6. Comandos (este repo)

Node conforme o CI (`node-version: 24`; `engines`: `^24.11.0 || ^26.0.0`). `npm ci` exige `NODE_AUTH_TOKEN` com `read:packages` (registry `@estudemarxismo` no GitHub Packages).

```bash
npm ci
npm run typecheck        # tsc -p tsconfig.json --noEmit
npm run lint             # eslint . — `src/` sob o ruleset type-aware (no-floating-promises, no-unsafe-*)
npm test                 # vitest run (tests/)
npm run build            # tsc -p tsconfig.json -> dist/
npm pack --dry-run       # confere o conteúdo do tarball
```

Release (após GATE 2 e aprovação explícita do dono):

```bash
# version no package.json + CHANGELOG.md na seção [X.Y.Z] + linha no RELEASES.md, no mesmo commit
git tag -a vX.Y.Z -m "chore(release): @estudemarxismo/shared X.Y.Z — <resumo>"
git push origin vX.Y.Z   # dispara .github/workflows/release.yml -> GitHub Packages
```

```text
src/index.ts            contratos de API + helpers de domínio (entrypoint ".")
src/content-schemas.ts  schemas de conteúdo: frontmatter/MDX (entrypoint "./content")
src/roles.ts            papéis e labels do workflow editorial (entrypoint "./roles")
src/media.ts            assets de mídia (entrypoint "./media")
src/api-contracts.ts    tipos request/response das rotas (re-exportado no ".")
tests/                  golden payloads (fixtures) e testes de contrato
```

## 7. Kanban e GitHub

- **GitHub Project #1:** [orgs/estudemarxismo/projects/1](https://github.com/orgs/estudemarxismo/projects/1). Colunas: `Backlog`, `Todo`, `In Progress`, `Blocked`, `In Review`, `Done`.
- **IDs mudam.** Os identificadores do ProjectV2 (`projectId`, `fieldId`, `singleSelectOptionId`) são recriados quando o campo Status é editado — **nunca hard-code**. Resolva **por nome** na hora:

```bash
gh project field-list 1 --owner estudemarxismo --format json \
  | jq -r '.fields[] | select(.name=="Status") | .options[] | "\(.name)=\(.id)"'
```

- Issues: a issue de origem fica no repositório consumidor (`estudemarxismo/cms` ou `estudemarxismo/site`), referenciada no commit e no PR. Issues do próprio pacote: `gh issue list -R estudemarxismo/schemas --state open`.

```bash
gh issue view <N> -R estudemarxismo/cms --comments
gh issue view <N> -R estudemarxismo/site --comments
```

- Toda entrega está ligada a uma issue (`Closes estudemarxismo/<repo>#N`) e ao card do Kanban dos agentes (`t_XXXXXXXX`).

## 8. Definition of Done v2

- [ ] Spec aprovada no GATE 1 no repo de origem (com `contrato: <semver>`), e `docs/ux/<feature>.md` aprovado se `area: frontend`.
- [ ] Review `docs/reviews/<feature>-review.md` com `verdict: APROVADO` (bloqueante = 0, alto = 0, nenhum check `FAIL`), `range` congelado e checks determinísticos colados; STRIDE se `risco_efetivo: alto`; LGPD (7 itens) preenchida.
- [ ] ADR em status terminal no `cms`, quando houver decisão global (breaking change exige ADR + plano de migração).
- [ ] Testes novos ou atualizados no mesmo PR (`tests/` inclui golden payloads); `typecheck`, `lint`, `test`, `build` e `npm pack --dry-run` verdes; tarball só com `dist/`, `package.json`, `README.md`, `CHANGELOG.md`.
- [ ] `CHANGELOG.md` com a entrada em `[Unreleased]` (Adicionado/Alterado/Corrigido/Segurança); no commit da release, seção `[X.Y.Z]` + `version` + tag anotada `vX.Y.Z` no SHA aprovado da `main`.
- [ ] `RELEASES.md` com a linha da versão (versão → tag → SHA → data → issue → resumo); pin exato bumpado nos dois consumidores (`cms/apps/api`, `cms/apps/web`, `site`) no range revisado.
- [ ] `README.md` / `RECONSTRUCAO.md` sincronizados com o que o código faz e build do Autodoc sem warning novo.
- [ ] PR com `Closes estudemarxismo/<repo>#N`, review do `@sec` no range; merge **squash** autorizado pelo PO (GATE 2); release publicada só com aprovação explícita do dono.
- [ ] Nada fora de escopo; nenhum segredo; nenhum arquivo ou export deletado sem confirmação do PO.
