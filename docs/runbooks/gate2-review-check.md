# GATE 2 técnico — check do parecer do `@sec`

O GATE 2 sempre teve duas metades: **procedural** (o PO autoriza o merge squash) e
**técnica** (o GitHub impõe PR + checks verdes). O `docs/reviews/<feature>-review.md`
do `@sec` é a prova do review independente, mas até 24/12/2026 era só procedimental:
o ruleset `protege-main` deste repositório tem
`required_approving_review_count: 0` e o GitHub nunca registrou um review formal
(`GET /pulls/<N>/reviews` vazio em todos os PRs do histórico). O incidente que expôs
isso foi no `cms` (`cms#180` mergeado em squash **antes** do parecer existir, card
`t_01ce5ce8`; parecer retroativo `#182` → `08cce36`).

Este check fecha a metade técnica: se um PR **não** é docs-only e **não** traz um
parecer `APROVADO` cobrindo o seu head, o job fica vermelho.

## O que o check verifica

Fonte: `scripts/check-gate2-review.mjs` (sem dependências, roda em ~1 s).

1. **Isenções** (não exige parecer):
   - PR em `draft`;
   - autor bot (`dependabot[bot]`, `renovate[bot]`, `github-actions[bot]`);
   - rótulo em `GATE2_EXEMPT_LABELS` (default `gate2-exempt,skip-gate2`);
   - **docs-only**: todos os arquivos do diff estão na allowlist
     `docs/release-paths.txt` (criada neste PR, irmã de `cms`/`site`).
2. **Parecer exigido** quando o diff toca código (`src/**`, `tests/**`,
   `scripts/**`, `.github/**`… — tudo fora da allowlist). Vale um
   `docs/reviews/*-review.md` que:
   - tenha `verdict: APROVADO`;
   - declare `pr: "#N"` igual ao PR atual (**obrigatório** quando o campo existe);
   - cubra o head do PR: `head:`/`range` iguais ao head, **ou** um ancestral do
     head cujo *drift* (commits entre o review e o head) toque só a allowlist.
     Push que mude **código** depois do review invalida o parecer — nova rodada.

O parecer é procurado **na `main`** e também no diff do próprio PR.

## ⚠️ Limite específico deste repositório: parecer cross-repo

`AGENTS.md` §2/§3 diz que o artefato do `@sec` é
`docs/reviews/<feature>-review.md` **no repositório de origem**. Uma mudança de
contrato nasce aqui, mas a issue (e hoje o parecer) pode viver em `cms` ou `site` —
o review do `destacar-na-timeline`, por exemplo, foi escrito no `site`
(`site/docs/reviews/destacar-na-timeline-review.md`) e cobre as duas pernas.

Este check **só enxerga o repositório local**. Consequência esperada, medida em
report-only: **todo PR de código do `schemas` aparece “sem parecer”** enquanto não
houver uma das duas decisões abaixo (é justamente o dado que este modo existe para
produzir):

- **(i)** o `schemas` passa a hospedar os pareceres das features cujo repositório de
  origem é ele (`docs/reviews/` próprio — hoje **não existe** aqui); ou
- **(ii)** o parecer cross-repo declara, no frontmatter, uma referência explícita ao
  PR deste repositório (ex.: `cross_repo: "estudemarxismo/schemas#12"`), e o check
  ganha um modo cross-repo (leitura dos irmãos públicos via API).

Até a decisão, PRs nessa condição usam o rótulo de isenção `gate2-exempt`.

## Modos

| `GATE2_MODE` | Comportamento | Bloqueia merge? |
| :--- | :--- | :--- |
| `report` (**default**) | nunca falha o job; emite `::warning` + step summary | não |
| `enforce` | `exit 1` quando falta o parecer | só se o check estiver em `required_status_checks` |

Tornar bloqueante exige **duas** mudanças, ambas com OK explícito do PO:

1. `GATE2_MODE: enforce` no workflow;
2. `GATE 2 — parecer @sec` em `required_status_checks` do ruleset `protege-main`
   (`30040968`).

## Limites conhecidos

- **Bypass.** O ruleset `protege-main` lista `OrganizationAdmin` com
  `bypass_mode: always`. Um admin pode mesclar por cima de qualquer ruleset —
  inclusive deste check. Nenhum ruleset constrange o próprio admin; o que este
  check faz é tornar o caminho irregular **explícito e auditável**.
- **Squash.** Os PRs entram por squash, então o head do PR nunca aparece no
  histórico da `main`: casar parecer por SHA só funciona contra o head vivo do
  PR (é o caso de uso) — nunca contra a `main`.
- **Releases são imutáveis.** O check **não** substitui a aprovação explícita do
  dono para tag/`release.yml` (AGENTS.md §3) — é outra decisão.

## Operação

```bash
# rodar o check localmente (ex.: depurar um PR)
node scripts/check-gate2-review.mjs --repo estudemarxismo/schemas --pr <N> \
  --base <base-sha> --head <head-sha> --author opedropontes --mode report
```
