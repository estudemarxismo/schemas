# Releases — `@estudemarxismo/shared`

Ledger canônico das releases do pacote `@estudemarxismo/shared`, publicadas no
**GitHub Packages** (`npm.pkg.github.com`, escopo `@estudemarxismo`).

Cada linha mapeia **versão publicada** → **tag anotada** → **SHA do commit de
release** → **issue(s) de origem**. A tag é a fonte da verdade no git
(`git tag -l`, `git rev-parse vX.Y.Z^{commit}`); as notas de cada versão ficam no
[`CHANGELOG.md`](./CHANGELOG.md). Releases são **imutáveis**: versão publicada não
se sobrescreve — correção é sempre uma versão nova (`AGENTS.md` §6).

| Versão | Tag | Commit de release | Data | Issue(s) de origem | Resumo |
|---|---|---|---|---|---|
| 1.5.0 | `v1.5.0` | `22d4d4c` | 2026-12-21 | `estudemarxismo/site#28` | `destacar_na_timeline`/`timeline_meta` no `textoSchema` (`timelineMetaSchema`) + doc de contrato do `DraftHistoryEvent.actorEmail` |
| 1.4.0 | `v1.4.0` | `c64872d` | 2026-12-20 | `estudemarxismo/cms#15` | Contrato da revisão editorial: thread/resolução de comentários, `prStatus`/`ciStatus` no `Draft` e `DraftDiffSchema` |
| 1.3.0 | `v1.3.0` | `d2e2ccc` | 2026-12-19 | `estudemarxismo/cms#52` | `copyrightReviewedBy`/`ByName`/`At` no `DraftSchema` (auditoria de direitos autorais) |
| 1.2.0 | `v1.2.0` | `81bad71` | 2026-12-19 | `estudemarxismo/cms#52` | `FONTES_ORIGEM`/`fonte_origem`, `obra_terceiros` e regra de créditos MIA |
| 1.1.0 | `v1.1.0` | `02a3a9a` | 2026-12-17 | `estudemarxismo/cms#58` | `PublishDraftInputSchema` — concorrência otimista no publish (ADR-0010) |
| 1.0.1 | `v1.0.1` | `aa7dffc` | 2026-12-16 | `estudemarxismo/cms#58` | `normalizeContentSlug` multi-locale + `AGENTS.md` empacotado |
| 1.0.0 | `v1.0.0` | `e4638f8` | 2026-12-16 | `estudemarxismo/cms#61` | Extração inicial do `@estudemarxismo/shared` (4 entrypoints) |

## Notas de processo

- **Aprovação antes de publicar** (`AGENTS.md` §3): nenhuma tag `vX.Y.Z` é cortada sem
  aprovação explícita do dono, e a autorização é **por versão**.
- **Publicação**: push da tag `vX.Y.Z` → `.github/workflows/release.yml` → `npm publish`
  no GitHub Packages. A `version` do `package.json` é igual à tag, e o `CHANGELOG.md`
  é atualizado **no mesmo commit** da versão.
- **Pin único nos dois consumidores**: `estudemarxismo-cms` (`apps/api` + `apps/web`) e
  `estudemarxismo-site` fixam a **mesma** versão exata; o guard
  `scripts/check-shared-pin.mjs` (idêntico nos dois repos) compara os pins dos `main`
  remotos e falha o CI em caso de drift.
- **`v1.3.0` foi cortada em um commit de release dedicado** (`d2e2ccc`), fora da
  linhagem de `main`, antes de o contrato do `#15` entrar na linha principal; `main`
  recebeu depois o commit `243d17f`, que manteve o `#15` em `[Unreleased]`. Nada foi
  reescrito: a tag permanece onde foi publicada (releases são imutáveis).
