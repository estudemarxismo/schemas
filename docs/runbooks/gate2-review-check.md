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

O parecer é procurado **exclusivamente no ref alvo** (`GATE2_TARGET_REF`, por
padrão `origin/main`) — nunca no diff do próprio PR: um `docs/reviews/*-review.md`
que exista **só no diff do PR** é **ignorado** (anti-forja; cards
`t_e3f23a2e`/`t_3625ab93`). A lista vem de `git ls-tree <ref alvo> docs/reviews` e
o conteúdo de `git show <ref alvo>:<path>`; a árvore do PR nunca é consultada (não
há fallback para o disco/cwd — se o `git show` do ref alvo falhar, o candidato é
descartado). Se
não houver parecer local e `GATE2_SIBLINGS` estiver definido, o check tenta os
repositórios irmãos (modo cross-repo, abaixo) — os irmãos são lidos via GitHub API,
nunca da árvore do PR.

## Modo cross-repo (decisão D2 do PO, 26/12)

`AGENTS.md` §2/§3 diz que o artefato do `@sec` é
`docs/reviews/<feature>-review.md` **no repositório de origem**. Uma mudança de
contrato nasce aqui, mas a issue (e hoje o parecer) pode viver em `cms` ou `site` —
o review do `destacar-na-timeline`, por exemplo, foi escrito no `site`
(`site/docs/reviews/destacar-na-timeline-review.md`) e cobre as duas pernas.

O PO decidiu (26/12) **não** criar `docs/reviews/` no `schemas`: o parecer
continua no repositório irmão e declara o PR deste repositório no frontmatter.

### Convenção do marker (lado do `@sec`, no repo irmão)

Um parecer `verdict: APROVADO` em `estudemarxismo/cms` ou `estudemarxismo/site`
cobre um PR do `schemas` quando o frontmatter tem:

```yaml
verdict: APROVADO
cross_repo: "estudemarxismo/schemas#<N>"   # N = número do PR no schemas
head: <sha-completo-do-head-do-PR-no-schemas>
```

- `cross_repo` aceita também uma lista (`cross_repo: ["estudemarxismo/schemas#12",
  "estudemarxismo/schemas#13"]` ou separada por vírgula/espaço) e a forma curta
  `schemas#<N>`. Casa só com o PR atual (`estudemarxismo/schemas#<PR_NUMBER>`).
- `head:` é o **SHA do head do PR do `schemas`** (não o head do repo irmão). Vale
  a mesma regra do parecer local: `head` exato, ou um ancestral do head cujo drift
  pós-review só toca a allowlist (`docs/release-paths.txt`). `range:` continua
  aceito como alternativa (`range: <base>..<head-do-schemas>`), mas o `range`
  normal do parecer irmão aponta para o repo irmão e **não** cobre o `schemas`.
- O parecer precisa estar na **`main`** do repo irmão (entra por PR docs-only
  antes do PR de código do `schemas`).
- `pr:` do parecer irmão é ignorado na busca cross-repo (lá ele se refere ao PR
  do próprio irmão).

### Comportamento implementado no check

Com `GATE2_SIBLINGS=estudemarxismo/cms,estudemarxismo/site` (definido no
workflow, `GATE2_MODE=enforce`), depois de esgotada a busca local:

1. lista `docs/reviews/*-review.md` da `main` de cada irmão via GitHub API
   (`contents`, `ref=main`);
2. considera só pareceres com `verdict: APROVADO` e `cross_repo` casando com o PR;
3. aplica a mesma regra de cobertura de head (`head:`/`range` + drift da
   allowlist) contra o head deste PR;
4. achou → `PASS` (`parecer APROVADO localizado — <irmão>:docs/reviews/...`);
   não achou → `REPORT` (report) ou `FAIL` (enforce), listando os candidatos e o
   motivo de cada descarte (`sem cross_repo`, `cross_repo=... ≠ ...`, `head ... ≠
   head do PR`, `sem docs/reviews na main`);
5. **falha de rede/API nunca reprova**: vira `⚠️ Inconclusivo — busca cross-repo
   indisponível` com warning e `RESULT: REPORT` (exit 0), mesmo em `enforce`.
   Um irmão sem `docs/reviews/` (404) não é falha de API (é lista vazia).

Leitura: `GITHUB_TOKEN` (quando presente no ambiente) com **fallback anônimo** —
o token do Actions só enxerga o repositório do workflow e num irmão responde
404/403, então o script repete a leitura sem token (os irmãos são públicos); só o
404 anônimo significa “sem `docs/reviews`”. Sem dependência nova (`fetch` do Node
24). `--api-base` / `GATE2_API_BASE` permite apontar para um mock em teste local.

Desde 26/12/2026 (D1) o check é blocking (`GATE2_MODE=enforce` +
`required_status_checks`): PR sem parecer local **nem** cross-repo reprova. A
isenção segue sendo o rótulo `gate2-exempt` — caminho previsto, entre outros, para
PRs que mexem em `.github/**` e por isso não têm parecer cobrindo o head.

## Modos

| `GATE2_MODE` | Comportamento | Bloqueia merge? |
| :--- | :--- | :--- |
| `report` | nunca falha o job; emite `::warning` + step summary | não |
| `enforce` (**default**) | `exit 1` quando falta o parecer | sim — o check está em `required_status_checks` |

O check nasceu em **report-only** e virou **bloqueante** em 26/12/2026 (decisão
D1 do PO). As duas mudanças exigidas foram aplicadas:

1. `GATE2_MODE: enforce` no workflow (este PR);
2. `GATE 2 — parecer @sec` em `required_status_checks` do ruleset `protege-main`
   (`30040968`), aplicado pelo `@maestro`.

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

# com busca cross-repo nos irmãos (D2)
node scripts/check-gate2-review.mjs --repo estudemarxismo/schemas --pr <N> \
  --base <base-sha> --head <head-sha> --author opedropontes --mode report \
  --siblings estudemarxismo/cms,estudemarxismo/site
```
