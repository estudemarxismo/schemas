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

## Anti-forja — de onde o gate roda

O check **não** executa o script da árvore do PR. O passo materializa o conteúdo
de `scripts/` a partir do **ref base confiável** (`GATE2_TARGET_REF`, por padrão
`origin/main`) num diretório temporário (`git archive`) e roda
`node <tmp>/scripts/check-gate2-review.mjs` de lá. Assim, um PR que adultere
`scripts/check-gate2-review.mjs` **não** consegue forjar o próprio veredito: o
gate que o julga é sempre o da `main`. Mesmo padrão anti-forja já aplicado nos
irmãos (`estudemarxismo/site` PR #114; `estudemarxismo/cms`; card
`t_37f37a63`).

O `fetch-depth: 0` do checkout é mantido: o **código** do gate vem do ref base,
mas o script continua lendo o repositório (cwd) via `git show`/`merge-base`/
`diff` contra os SHAs do PR. O passo é *fail-closed*: se o ref base não tiver
`scripts/check-gate2-review.mjs`, o `git archive`/`test -f` falha e o job fica
vermelho.

A invariante é provada **comportamentalmente** em `tests/infra-config.test.ts`:
o teste parseia este workflow, extrai o `run` do passo e o **executa** num
repositório git temporário — script do ref base com sentinela (`exit 7`), script
forjado na árvore do PR com `exit 0`. E-A prova que roda o do ref base (não o
forjado); E-B (ref alvo inexistente) e E-C (ref alvo sem o script) provam o
*fail-closed*. Não é asserção de texto: um reformat do YAML não quebra o teste e
uma variante do bypass (`run:` inline fora do bloco `|`) continua coberta (card
`t_8fbe4e4c`, achado S1 do parecer do card `t_a779790e`).

**Convenção de commit desta feature** (achados S2/S4 do mesmo parecer): os
commits referenciam a **Issue de origem** na mensagem — `refs
estudemarxismo/site#113` — além do card do Kanban (`refs t_XXXXXXXX`), conforme a
regra do PO "Issue criada e referenciada no commit".

### Gatilho `pull_request_target` — anti-forja do próprio workflow

O passo acima protege o **código** do gate; faltava proteger a **definição** do
workflow. Em `pull_request` o GitHub executa o arquivo de workflow **trazido pelo
PR** (merge ref): um colaborador com push que editasse
`.github/workflows/gate2-review.yml` — trocando o `run:` do gate por `echo ok` —
neutralizaria o passo antes que ele rodasse, e o check obrigatório
`GATE 2 — parecer @sec` ficaria **verde sem parecer**.

O gatilho é `pull_request_target`: nesse evento o GitHub executa **sempre a
definição do branch padrão** (a `main`) — o workflow, e qualquer `actions/checkout`
sem `ref`, vêm do branch padrão do repositório base, nunca do PR
([docs: *Securely using `pull_request_target`*](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)).
A edição trazida pelo PR é ignorada. O desenho do job observa os cuidados do evento:

- o **checkout é explícito** do branch padrão
  (`ref: github.event.repository.default_branch` — o mesmo ref de onde o GitHub tira
  a definição; nunca o head/merge ref do PR), com `fetch-depth: 0` e
  `persist-credentials: false`. O `ref:` de propósito **não** usa nenhuma expressão
  `github.event.pull_request.*`/`github.head_ref`: o gate nunca faz checkout de
  código do PR — é o que a regra Semgrep `pull-request-target-code-checkout` (gate
  obrigatório) procura, e o job falha *fail-closed* se `GATE2_TARGET_REF` deixar de
  ser o branch padrão;
- o **head do PR entra apenas como objeto git** (`git fetch` de
  `refs/pull/<N>/head`, disponível inclusive para PRs de fork), validado contra o
  `head.sha` do evento — *fail-closed*. Nada da árvore do PR é escrito em disco
  nem executado; o gate só lê os objetos (`git show`/`diff`/`merge-base`);
- os valores do evento entram **só por `env:`** (nunca interpolados no texto do
  `run:`), com `PR_NUMBER`/base ref validados; o token do job é de **leitura**
  (`contents` + `pull-requests: read`);
- o único código executado continua sendo `scripts/` materializado do ref base
  (§Anti-forja acima — redundante com o novo gatilho, mantido como defesa em
  profundidade).

A invariante de **forma** é afirmada em `tests/gate2-trigger.test.ts` (o gatilho é
`pull_request_target`, não `pull_request`; checkout do branch padrão sem
`persist-credentials`; `refs/pull/<N>/head` validado contra `HEAD_SHA`). O
comportamento do runner não é exercido localmente — a prova ao vivo do desenho foi
feita no `site` (PR de prova `#146`, card `t_2b76109d`).

> Corolário operacional: como a definição vem da base, uma edição **deste
> workflow só passa a valer depois do merge** na `main`. Alterar o próprio gate
> não tem como ser testado pelo PR que o altera (valide em branch de prova ou
> depois do merge) — o gate não pode julgar a regra que ainda não está em vigor.

> **Pré-requisito de plataforma — Actions event policy (repo público).** Desde
> **02/12/2026** o GitHub **bloqueia o evento `pull_request_target` por padrão em
> repositórios públicos**, salvo quando uma **Actions event policy** aplicável o
> permite explicitamente. Sem a policy, o run deste workflow **nem começa**: morre
> em **`startup_failure` antes de qualquer job**, o contexto obrigatório
> `GATE 2 — parecer @sec` **não é publicado** e **todo PR fica `BLOCKED`** (só resta
> o bypass `OrganizationAdmin`, que ignora o ruleset inteiro). A policy aplicável
> (enforcement **Active**, condição `workflow_path` =
> `.github/workflows/gate2-review.yml`, regra `restrict_action_events` com
> `allowed_events: ["pull_request_target"]`) é **pré-requisito operacional** do
> gatilho — não entra em diff, é *setting*:
> `POST /repos/estudemarxismo/schemas/actions/policies` (`gh api` precisa de
> permissão de **Administration** no repo). Conferência:
> `gh api repos/estudemarxismo/schemas/actions/policies` (esperado: **1 policy ativa**).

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

- **Anti-forja do passo *e* do workflow.** O passo do gate roda o **código** do
  ref base (§Anti-forja) e o **arquivo de workflow** também vem do ref base
  (§Gatilho `pull_request_target`): editar `.github/workflows/gate2-review.yml` no
  PR não neutraliza mais o check. Limite remanescente: o gatilho é
  `pull_request_target` com `branches: [main]`, então só PRs **contra a `main`**
  são avaliados — um PR cuja base seja outro branch não roda o gate.
- **Plataforma — `pull_request_target` bloqueado em repo público.** Desde
  **02/12/2026** o GitHub **bloqueia o evento por padrão em repositório público**;
  o gatilho só opera com a **Actions event policy** descrita em §Gatilho. **Se a
  policy nunca existir/sumir:** o run cai em **`startup_failure` antes de qualquer
  job**, o contexto `GATE 2 — parecer @sec` **não é reportado** e **todo PR fica
  `BLOCKED`** — sem alternativa além do bypass `OrganizationAdmin`. Onde conferir:
  `gh api repos/estudemarxismo/schemas/actions/policies` (esperado: **1 policy ativa**
  com `workflow_path` = `.github/workflows/gate2-review.yml`).
- **Repositório público.** Com `persist-credentials: false` o `git fetch` do head é
  **anônimo** — funciona porque `site`/`cms`/`schemas` são públicos. Se um deles
  virar privado, o passo precisa de credencial de leitura e a decisão de
  `persist-credentials` tem de ser revista.
- **O gate não julga o próprio gate.** Como a definição do workflow vem da base,
  uma alteração deste arquivo só entra em vigor **depois do merge**: durante o PR
  que a altera, ainda roda a definição antiga da `main`. Alteração do gatilho/passo
  tem de ser validada em branch de prova ou depois do merge.
- **Auto-parecer no diff do PR.** O script aceita `docs/reviews/*-review.md` do
  diff do próprio PR (`listReviewDocs().inPr` + `readDoc(preferHead)`): um PR de
  código pode incluir o próprio parecer e satisfazer o check. Dívida registrada
  no site (card `t_e3f23a2e`, `[MÉDIO]`); vale igualmente para este repositório.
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
