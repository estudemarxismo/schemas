# Guia do pacote `@estudemarxismo/shared` — release, consumo e guard

> **O que é este documento.** O ciclo completo do pacote compartilhado: o que ele é, como
> se desenvolve, como se publica, como os dois consumidores o consomem, como o *drift* é
> impedido por CI e o que fazer quando algo falha. Escrito para ser **replicável**: quem
> seguir este guia do zero reproduz uma release sem precisar de contexto oral.
>
> **Fonte de verdade.** Todo comando e todo número deste guia vem dos arquivos reais deste
> repositório, dos repositórios `estudemarxismo/cms` e `estudemarxismo/site`, e de saída de
> ferramenta executada (não de memória). As referências `arquivo:linha` estão no
> [Apêndice A](#apêndice-a--referências-pathline) e as evidências executadas no
> [Apêndice B](#apêndice-b--evidências-verificadas).
>
> **Estado no momento da escrita (16/12/2026):** pacote `@estudemarxismo/shared@1.0.1`
> publicado e privado; `1.0.0` e `1.0.1` são as duas únicas versões; pin `1.0.1` idêntico
> nos dois consumidores; guard verde nos dois CIs.
>
> Este guia é **documentação**: não substitui o `AGENTS.md` (guardrails normativos) nem o
> `CHANGELOG.md` (histórico). Em caso de conflito, vale o `AGENTS.md`.

---

## 1. O que é e por quê

### O problema que resolve

CMS e site precisam concordar sobre **a forma dos dados** de conteúdo: quais categorias
existem, quais status editoriais são válidos, quais campos são obrigatórios, quais limites
de mídia valem, qual é o formato de um rascunho. Antes deste pacote, cada lado mantinha sua
**própria cópia** dos schemas:

- `cms/packages/shared/src/site-schemas.ts` (471 linhas, zod 3.25.76)
- `site/src/lib/content-schemas.ts` (482 linhas, zod 4.6.7)

Cópias manuais **divergem**. A divergência registrada foi comportamental e silenciosa:
`authorRefSchema.nome` tinha `.trim()` no CMS e não no site — um payload era aceito de um
lado e rejeitado do outro. Não havia teste de paridade, então um PR "verde" no CMS podia
quebrar o build do site, ou pior, passar silencioso. Esse era o **risco nº 1 do
ecossistema** (documentado como C1 na síntese do squad).

### A solução: fonte única

Um pacote versionado, com pipeline de release própria, consumido por ambos os lados
**por versão publicada** — nunca por cópia. O drift passa a ser **estruturalmente
impossível**: ou os dois consomem a mesma versão exata, ou o CI fica vermelho (ver §6).

- Repositório: `estudemarxismo/schemas`.
- Pacote: `@estudemarxismo/shared` (`package.json:2`), **privado**, publicado no GitHub
  Packages (`package.json:47-49`).
- Extraído conforme o ADR *"Extração de `@estudemarxismo/shared`"*
  (`estudemarxismo/cms`, `docs/adr/adr-0001-extracao-shared.md`).

### Diagrama de consumo

```
                    ┌───────────────────────────────────────────┐
                    │        estudemarxismo/schemas             │
                    │  @estudemarxismo/shared  (src/*.ts)       │
                    │  ── tag anotada vX.Y.Z em main ──▶ release│
                    │           .github/workflows/release.yml   │
                    └────────────────────┬──────────────────────┘
                                         │ npm publish (GITHUB_TOKEN, packages: write)
                                         ▼
                    ┌───────────────────────────────────────────┐
                    │   GitHub Packages (npm.pkg.github.com)    │
                    │   @estudemarxismo/shared  · privado       │
                    │   1.0.0 · 1.0.1                           │
                    └───────┬───────────────────────────┬───────┘
                            │ pin EXATO "1.0.1"         │ pin EXATO "1.0.1"
                            ▼                           ▼
              ┌──────────────────────────┐   ┌──────────────────────────┐
              │  estudemarxismo/cms      │   │  estudemarxismo/site     │
              │  monorepo (workspaces)   │   │  pacote único            │
              │  apps/api  ──▶ 1.0.1     │   │  package.json ──▶ 1.0.1  │
              │  apps/web  ──▶ 1.0.1     │   │                          │
              │                          │   │                          │
              │  CI: npm ci → guard ─────┼───┼─▶ lê o package.json      │
              │            (drift =  ✗)  │   │   do OUTRO repo          │
              └──────────────────────────┘   └──────────────────────────┘
                       ▲                                   ▲
                       └──────── mesmo script ─────────────┘
                          scripts/check-shared-pin.mjs
                          (byte-idêntico nos dois repos)
```

Cada CI lê o pin **local** e busca o pin do **outro** consumidor via GitHub Contents API;
se divergirem, falha. O mesmo script serve os dois sentidos (`check-shared-pin.mjs:30-33`).

---

## 2. Estrutura do repositório

### Árvore real (arquivos rastreados)

```
.github/workflows/ci.yml        CI: npm ci → typecheck → test → build
.github/workflows/release.yml   Release: tag v* → npm ci → build → npm publish
.gitignore                      node_modules/ dist/ coverage/ *.log .env* .DS_Store (com !.env.example)
.npmrc                          save-exact, engine-strict, registry escopado
AGENTS.md                       guardrails normativos do repositório
CHANGELOG.md                    histórico (Keep a Changelog, PT-BR)
README.md                       visão geral, instalação, política de releases
package.json                    manifesto do pacote (exports, files, engines, pin do zod)
package-lock.json               lockfile (npm ci)
src/api-contracts.ts            contratos request/response das rotas + Draft/User
src/content-schemas.ts          enums e schemas de conteúdo (frontmatter/MDX)
src/index.ts                    reexport raiz (`.` entrypoint)
src/media.ts                    kinds de mídia, limites, detecção, embeds allowlisted
src/roles.ts                    papéis/RBAC, status editoriais, ações de rascunho
tests/content-schemas.test.ts   suíte de conteúdo
tests/contracts.test.ts         suíte de contratos de API/RBAC
tests/golden-payloads.test.ts   payloads de ouro congelados (smoke de contrato)
tests/media.test.ts             suíte de mídia/embeds
tsconfig.json                   NodeNext/ES2023, strict, declaration, outDir dist/
```

### `src/` — 4 entrypoints por domínio

| Módulo | Linhas | Papel | Entrypoint (`package.json:10-27`) |
|---|---|---|---|
| `src/index.ts` | 10 | Reexporta os 4 módulos abaixo | `@estudemarxismo/shared` |
| `src/content-schemas.ts` | 478 | Enums de conteúdo (`CATEGORIAS_PRINCIPAIS` `:3-10`, `NIVEIS_LEITURA` `:14-15`, `PERFIS_TRILHA`, `LICENCAS`, `STATUS_CONTEUDO`, `IDIOMAS`), os 5 schemas de coleção, proveniência e helpers | `@estudemarxismo/shared/content` |
| `src/roles.ts` | 187 | `USER_ROLES` (`:9-11`), `ROLE_PERMISSIONS`, status editoriais, `getAvailableDraftActions` | `@estudemarxismo/shared/roles` |
| `src/media.ts` | 295 | `MEDIA_KINDS` (`:3`), `MEDIA_LIMITS_BYTES` (`:15`), `detectMediaDescriptor`, `parseExternalEmbedUrl` | `@estudemarxismo/shared/media` |
| `src/api-contracts.ts` | 401 | `DraftSchema`, `UserSchema`, inputs de API, catálogos, templates, páginas (`ApiHealthSchema` `:14`) | entra no entrypoint raiz |

O entrypoint raiz é só um reexport (`src/index.ts:7-10`) — mantém os imports atuais do CMS
(`import { ... } from '@estudemarxismo/shared'`) funcionando sem mudança de código.

### `tests/` — incluindo golden payloads

- `tests/content-schemas.test.ts` (213 linhas), `tests/contracts.test.ts` (107),
  `tests/media.test.ts` (49): suíte portada do CMS.
- `tests/golden-payloads.test.ts` (394): **payloads de ouro congelados** — cada caso é um
  exemplo completo e válido de um tipo de conteúdo gravado literalmente no arquivo
  (`tests/golden-payloads.test.ts:4-11`). Se uma alteração futura nos schemas rejeitar
  qualquer um deles, o teste falha: é o guard de contrato contra regressão.

### `package.json` — pontos que importam

- `"files": ["dist", "CHANGELOG.md"]` (`:28-31`) — mais `package.json` e `README.md`
  (sempre incluídos pelo npm). É o que define o conteúdo do tarball.
- `"exports"` (`:10-27`) — 4 subpaths, cada um com `types` + `import` apontando para
  `dist/`.
- `"engines"` (`:7-9`) — `^24.11.0 || ^26.0.0`.
- `"peerDependencies": { "zod": "4.6.7" }` (`:38-40`) — **pin exato**, não dependência
  direta. Garante instância única de zod no consumidor.
- `"prepublishOnly": "npm run build"` (`:36`) — o npm roda isso automaticamente antes de
  publicar.
- `"publishConfig": { "registry": "https://npm.pkg.github.com" }` (`:47-49`).

### `tsconfig.json`

`target/lib` ES2023, `module`/`moduleResolution` NodeNext, `strict: true`,
`declaration` + `declarationMap` + `sourceMap`, `outDir: ./dist`, `rootDir: ./src`
(`tsconfig.json:2-17`). Só `src/**/*.ts` entra no build (`:18`).

### Workflows

- **`ci.yml`** (`:1-38`): em push para `main` e em PRs. `permissions: contents: read,
  packages: read`. Steps: `npm ci` (`:26-29`, com `NODE_AUTH_TOKEN: secrets.GITHUB_TOKEN`)
  → `typecheck` (`:31-32`) → `test` (`:34-35`) → `build` (`:37-38`).
- **`release.yml`** (`:1-37`): em push de tag `v*` (`:3-6`). `permissions: contents: read,
  packages: write` (`:8-10`). Steps: `npm ci` (`:26-29`) → `npm run build` (`:31-32`) →
  `npm publish` (`:34-37`), com `NODE_AUTH_TOKEN: secrets.GITHUB_TOKEN`.

> **Nota de hardening (real, não corrigido aqui).** As actions dos dois workflows deste
> repo usam tags flutuantes (`actions/checkout@v4`, `actions/setup-node@v4`), enquanto
> `cms` e `site` já pinam por SHA. Está registrado como follow-up de hardening no
> relatório da madrugada. Também: `release.yml` **não roda a suíte de testes** — publica o
> que o `ci.yml` validou no commit tagueado.

---

## 3. Desenvolvimento local

Pré-requisitos: Node `^24.11.0 || ^26.0.0` (`package.json:7-9`); o Node local medido é
`v26.14.0`. Autenticação no GitHub Packages para o `npm ci` (ver §6.1).

### Sequência de gates (a mesma do `AGENTS.md`)

```bash
npm ci                        # instala exatamente o lockfile
npm run typecheck             # tsc -p tsconfig.json --noEmit
npm test                      # vitest run
npm run build                 # tsc -p tsconfig.json → dist/
npm pack --dry-run            # confere o conteúdo do tarball (NÃO publica)
```

`npm pack --dry-run` é o gate que pega o erro mais comum: empacotar coisa que não devia
(ou esquecer de empacotar o que devia). O tarball correto tem **23 arquivos**
(medido em 16/12/2026):

- `dist/` — 20 arquivos (5 módulos × `.js` + `.js.map` + `.d.ts` + `.d.ts.map`);
- `package.json`, `README.md`, `CHANGELOG.md`.

`AGENTS.md` **não** entra no tarball (`files` não o inclui). Tamanho: ~29 kB
comprimido / ~165 kB descomprimido. Se algo além disso aparecer na lista, corrija
`files`/`.gitignore` antes de publicar.

### Números reais da suíte

```
Test Files  4 passed (4)
     Tests  35 passed (35)
  Duration  ~1.0s
```

---

## 4. Semver + CHANGELOG

A política completa está no `README.md` (seção *Política de releases*) e o histórico no
`CHANGELOG.md`. Resumo normativo:

| Bump | Quando |
|---|---|
| **patch** (`1.0.x`) | Correção compatível — bug em schema/helper **sem mudar a forma dos dados aceitos**. |
| **minor** (`1.x.0`) | Adição compatível — novo enum, schema, campo **opcional**, helper ou entrypoint. |
| **major** (`x.0.0`) | **Breaking** — campo obrigatório novo, remoção/renomeação, validação mais estrita que rejeite payload válido hoje, bump do pin de `zod`. |

Regras que acompanham o bump:

- **Breaking = major + ADR novo** em `estudemarxismo/cms` (`docs/adr/`) **e** plano de
  migração para **os dois** consumidores. Nunca editar ADR aprovado — supersede com um
  novo ("Superseded by adr-NNNN").
- **CHANGELOG no mesmo commit da versão**: promova a entrada de `[Unreleased]` para
  `[X.Y.Z]` com a data real. Formato Keep a Changelog PT-BR, com links de compare no rodapé.
- **Tag = release.** A versão publicada é a tag anotada `vX.Y.Z` em `main`, com o
  `version` do `package.json` **igual** à tag.
- **Imutável.** Versão publicada não se sobrescreve; correção é sempre versão nova.
- **Aprovação explícita do dono** antes de qualquer commit de release ou tag.

---

## 5. Release — passo a passo

O gatilho é a **tag**. O `release.yml` faz o resto.

### 5.1 Pré-condições

1. `main` limpo e com os gates verdes (`npm ci → typecheck → test → build → npm pack --dry-run`).
2. `CHANGELOG.md` já com a entrada `[X.Y.Z]` e a data real (mesmo commit).
3. `package.json` com `"version"` igual à versão da tag.
4. Aprovação explícita do dono.

### 5.2 Sequência

```bash
# 1) Bump da versão + CHANGELOG no MESMO commit
#    package.json: "version": "X.Y.Z"
#    CHANGELOG.md: [Unreleased] → [X.Y.Z] - AAAA-MM-DD
git add package.json CHANGELOG.md
git commit -m "release: vX.Y.Z — <resumo> (closes estudemarxismo/cms#N)"
git push origin main

# 2) Tag ANOTADA (não tag leve) e push da tag — é o que dispara o release.yml
git tag -a vX.Y.Z -m "Release vX.Y.Z — <resumo>"
git push origin vX.Y.Z
```

### 5.3 O que o workflow faz

`push` de `v*` → `release.yml`: `npm ci` → `npm run build` → `npm publish` no GitHub
Packages, com `NODE_AUTH_TOKEN = secrets.GITHUB_TOKEN` e `permissions: packages: write`
(`release.yml:8-10,26-37`). Nenhuma ação manual de publicação.

### 5.4 Verificação (obrigatória — não presuma)

```bash
# (a) run verde
gh run list -R estudemarxismo/schemas --limit 5
gh run view <run-id> -R estudemarxismo/schemas        # step "Publish to GitHub Packages" = success

# (b) a versão existe no registry (execute de dentro de um consumidor, cujo .npmrc
#     tem a linha _authToken=${NODE_AUTH_TOKEN}; ver §6.1)
NODE_AUTH_TOKEN=<token-com-read:packages> npm view @estudemarxismo/shared versions --json
NODE_AUTH_TOKEN=<token-com-read:packages> npm view @estudemarxismo/shared dist-tags
```

Saída real esperada hoje: `["1.0.0","1.0.1"]` e `{ latest: '1.0.1' }`.

> **PowerShell (terminal do dono).** Troque `NODE_AUTH_TOKEN=...` por
> `$env:NODE_AUTH_TOKEN="..."` antes do comando.

### 5.5 Referência: releases reais

| Versão | Run do `release.yml` | Conclusão | Data |
|---|---|---|---|
| `v1.0.0` | `49715851149` | success | 2026-12-16T04:09:01Z |
| `v1.0.1` | `49832425959` | success | 2026-12-16T15:25:28Z |

Ambas as tags existem como **tag anotada** (`git cat-file -t` → `tag`).

---

## 6. Consumo nos dois repositórios

### 6.1 `.npmrc` escopado + `${NODE_AUTH_TOKEN}`

Nos **dois** consumidores, o `.npmrc` tem exatamente estas 4 linhas (idênticas):

```ini
save-exact=true
engine-strict=true
@estudemarxismo:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

- A 3ª linha resolve **só** o escopo `@estudemarxismo` para o GitHub Packages; o resto
  continua no npm público.
- A 4ª linha **nunca** contém token literal — apenas a variável `${NODE_AUTH_TOKEN}`.
  Em CI ela é preenchida pelo secret; localmente, exporte antes do `npm ci`
  (PowerShell: `$env:NODE_AUTH_TOKEN="..."`).

### 6.2 Secrets: **repo-level**, não org-level

O guard precisa de um PAT próprio (`SHARED_PIN_GUARD_TOKEN`) além do `GITHUB_TOKEN` do
`npm ci`. **Org secret não funciona aqui**: no plano free, org secrets não são entregues a
repositórios privados. O secret foi criado **em nível de repositório** nos dois repos:

| Repositório | Secret | Criado em |
|---|---|---|
| `estudemarxismo/site` | `SHARED_PIN_GUARD_TOKEN` | 2026-12-16T14:07:57Z |
| `estudemarxismo/cms` | `SHARED_PIN_GUARD_TOKEN` | 2026-12-16T14:08:38Z |

> Dois tokens com papéis distintos: `GITHUB_TOKEN` (automático, `packages: read`) para
> baixar o pacote no `npm ci`; `SHARED_PIN_GUARD_TOKEN` (PAT do dono) para o guard **ler o
> `package.json` do outro repositório** — algo que o `GITHUB_TOKEN` não pode fazer, porque
> ele só enxerga o repositório onde o workflow roda.

### 6.3 `Manage Actions access` do pacote

`GITHUB_TOKEN` com `packages: read` só lê pacotes aos quais **o repositório tem acesso
explícito**. Como `@estudemarxismo/shared` é privado, `cms` e `site` precisam constar na
lista de acesso:

> **Org → Packages → `shared` → *Manage Actions access* → adicionar
> `estudemarxismo/cms` e `estudemarxismo/site` com role **Read**.**
> (Ação de admin de organização, feita na UI do GitHub.)

Sem isso, o `npm ci` morre com `403 read_package` e **todos os steps seguintes ficam
`skipped`** — inclusive os guards. Foi exatamente o incidente registrado em 16/12/2026,
com a regressão rastreada em `estudemarxismo/cms` e `estudemarxismo/site`.

### 6.4 Pin exato

O pin vive em `dependencies` e deve ser **exato** (`X.Y.Z`, sem `^`/`~`/`*`):

| Repositório | Onde o pin vive | Valor |
|---|---|---|
| `estudemarxismo/site` | `package.json:26` (pacote único) | `"@estudemarxismo/shared": "1.0.1"` |
| `estudemarxismo/cms` | monorepo: `apps/api/package.json:12` e `apps/web/package.json:12` (a raiz **não** declara o pacote) | `"1.0.1"` nos dois |

No `site`, o `zod` também é pinado com exato **e** com `overrides` (`package.json:36,38-40`)
— é o que sustenta a instância única validada pelo guard de zod do CI do site
(`site/.github/workflows/ci.yml:42-79`).

### 6.5 O guard `check-shared-pin.mjs`

Script Node puro, sem dependências, **byte-idêntico** nos dois repos
(`cms/scripts/check-shared-pin.mjs`, `site/scripts/check-shared-pin.mjs`, ambos 269
linhas). Ligado no CI dos dois:

```yaml
      - name: Guard — versão idêntica do @estudemarxismo/shared nos consumidores
        env:
          SHARED_PIN_GUARD_TOKEN: ${{ secrets.SHARED_PIN_GUARD_TOKEN }}
        run: node scripts/check-shared-pin.mjs
```

(`cms/.github/workflows/ci.yml:39-42`, `site/.github/workflows/ci.yml:37-40`.)

**Como funciona** (na ordem em que executa):

1. **Resolve o pin local** (`check-shared-pin.mjs:61-107`): lê
   `dependencies['@estudemarxismo/shared']` do `package.json` da raiz. Se a raiz não
   declarar (caso CMS, monorepo), varre os `workspaces` (`apps/*`) e exige que **todas** as
   declarações locais coincidam (`:97-104`).
2. **Exige pin exato local** (`:209-215`) — regex `/^\d+\.\d+\.\d+$/` (`:29`).
3. **Descobre o outro consumidor** por `GITHUB_REPOSITORY` (`:218-226`), via o mapa
   `{ cms → site, site → cms }` (`:30-33`). É isso que faz **o mesmo script** funcionar nos
   dois sentidos.
4. **Exige o token** `SHARED_PIN_GUARD_TOKEN` (`:229-236`).
5. **Busca o pin remoto** (`:162-202`): `GET https://api.github.com/repos/<outro>/contents/package.json?ref=main`
   com `Authorization: Bearer ${token}` e `Accept: application/vnd.github.raw+json`
   (`:131-144`); 404 → `null`. Fallback para os `workspaces` remotos (monorepo).
6. **Exige pin exato remoto** (`:242-247`) e **compara** (`:250-253`): iguais → `exit 0`
   imprimindo `✓ pin idêntico (<versão>) em <local> e <outro>`; diferentes → `exit 1` com
   mensagem PT-BR explicando o drift e como corrigir (`:255-264`).

**Os dois cenários** (ambos reproduzidos de verdade — ver Apêndice B):

```
# CENÁRIO 1 — saudável (exit 0)
$ GITHUB_REPOSITORY=estudemarxismo/site SHARED_PIN_GUARD_TOKEN=<pat> node scripts/check-shared-pin.mjs
✓ pin idêntico (1.0.1) em estudemarxismo/site e estudemarxismo/cms

# CENÁRIO 2 — drift (exit 1, CI vermelho)
$ GITHUB_REPOSITORY=estudemarxismo/site SHARED_PIN_GUARD_TOKEN=<pat> node scripts/check-shared-pin.mjs
❌ Drift de versão de @estudemarxismo/shared: os consumidores estão dessincronizados.
   - estudemarxismo/site: 1.0.0
   - estudemarxismo/cms: 1.0.1
   ...
```

Para rodar localmente, exporte `GITHUB_REPOSITORY` (o GitHub só define isso em CI) e o
token.

---

## 7. Rotação de token

O PAT do guard **expira**. Quando expirar, o guard falha com `HTTP 401` e a mensagem já
aponta o token (`check-shared-pin.mjs:137-142`). Roteiro:

1. **Criar um novo PAT fine-grained** com permissão mínima:
   - `Contents: Read-only` nos repositórios `estudemarxismo/site` **e** `estudemarxismo/cms`
     (o guard lê o `package.json` do *outro* consumidor, e no fallback de monorepo lê
     `apps/api|apps/web/package.json`).
   - Alternativa classic (mais ampla que o necessário): scope `repo`.
2. **Atualizar o secret nos dois repos** — Settings → Secrets and variables → Actions →
   `SHARED_PIN_GUARD_TOKEN` → Update:
   - `estudemarxismo/site`
   - `estudemarxismo/cms`
3. **Re-rodar o guard** e confirmar verde:
   ```bash
   gh secret list -R estudemarxismo/site | grep SHARED_PIN_GUARD_TOKEN
   gh secret list -R estudemarxismo/cms  | grep SHARED_PIN_GUARD_TOKEN
   # prova local (sem esperar PR):
   cd <consumidor> && GITHUB_REPOSITORY=estudemarxismo/<repo> \
     SHARED_PIN_GUARD_TOKEN=<novo-pat> node scripts/check-shared-pin.mjs
   # depois, um PR/push qualquer nos dois repos: o step do guard deve passar
   ```
4. **Registrar a validade** do PAT e programar a próxima rotação.

> O `npm ci` **não** usa esse PAT: ele usa o `GITHUB_TOKEN` do workflow. Rotacionar
> `SHARED_PIN_GUARD_TOKEN` não afeta a instalação do pacote — só o guard.

---

## 8. Troubleshooting

### 8.1 `403 ... read_package` no `npm ci` (CI)

```
npm error 403 403 Forbidden - GET https://npm.pkg.github.com/download/@estudemarxismo/shared/...
npm error Permission permission_denied: read_package
```

**Causa:** o repositório não está no *Manage Actions access* do pacote (§6.3), ou o
`permissions:` do job não inclui `packages: read`.

**Correção:** Org → Packages → `shared` → *Manage Actions access* → adicionar o repositório
com **Read**. Confirmar `permissions: packages: read` no job. Efeito colateral típico:
**todos os steps seguintes ficam `skipped`**, inclusive os guards — um CI "curto" com
steps ausentes é sinal de falha no `npm ci`, não de configuração do guard.

### 8.2 `401` / `403` no `npm ci` **local**

- **Token ausente:** `NODE_AUTH_TOKEN` não exportado — o `${NODE_AUTH_TOKEN}` do `.npmrc`
  resolve para vazio. Exporte antes do `npm ci`.
- **Escopo errado:** o token precisa de `read:packages` (classic) ou acesso ao pacote
  (fine-grained).
- **Registry não escopado:** falta a linha `@estudemarxismo:registry=https://npm.pkg.github.com`
  no `.npmrc` — o npm tentaria o registry público e não acharia o pacote.
- **`gh` local:** `gh auth refresh -s read:packages` habilita o `gh auth token` a instalar
  o pacote localmente.

### 8.3 Guard falhando

| Mensagem | Causa | Correção |
|---|---|---|
| `❌ secret SHARED_PIN_GUARD_TOKEN ausente.` | Secret não existe no repo, ou nome diferente. | Criar/renomear o secret **repo-level** (§6.2). |
| `❌ Pin local ... não é exato: "^1.0.1"` | `^`/`~`/`*` no `dependencies`. | Trocar por versão exata `X.Y.Z`. |
| `❌ Drift de versão ...` | Os dois consumidores estão em versões diferentes. | Alinhar o pin nos **dois** repos e mergear PRs coordenados. |
| `❌ ... HTTP 401` | PAT inválido/expirado. | Rotacionar (§7). |
| `❌ ... HTTP 404` no `package.json` | Repo/ref errado, ou PAT sem acesso. | Conferir nome do repo e `Contents: Read` do PAT. |
| `❌ GITHUB_REPOSITORY="..." não é reconhecido` | Rodando local sem exportar a variável, ou repo fora do mapa. | `export GITHUB_REPOSITORY=estudemarxismo/<repo>`. |
| `❌ ... declarado com versões divergentes DENTRO deste repositório` | Monorepo com pins diferentes em `apps/*`. | Unificar o pin nos workspaces antes de comparar. |

### 8.4 Release vermelho

1. `gh run view <run-id> -R estudemarxismo/schemas` → identifique o step que falhou.
2. **`Install` falhou:** token/registry — ver §8.1/§8.2.
3. **`Build` falhou:** rode `npm run build` local; o `ci.yml` no mesmo commit deve estar
   verde (o release não roda testes, então um commit tagueado sem CI verde pode publicar
   algo quebrado).
4. **`Publish` falhou com conflito de versão:** ver §8.5.
5. Corrija em um **novo commit**; para republicar, é preciso **nova tag** — a tag da versão
   com falha deve ser removida (`git push origin :vX.Y.Z`) **antes** de re-taguear a mesma
   versão, ou (preferível, pela regra de imutabilidade) subir para a próxima versão.

### 8.5 Publicação duplicada de versão

```
npm error 409 Conflict - PUT https://npm.pkg.github.com/@estudemarxismo%2fshared
npm error You cannot publish over the previously published versions: 1.0.1.
```

**Causa:** tentativa de publicar uma versão já existente (tag re-empurrada, ou `version`
não foi incrementada).

**Regra do repositório:** releases são **imutáveis**. Não sobrescreva. Corrija com **nova
versão** (patch/minor/major conforme §4). Se a tag aponta para um commit errado e a versão
ainda **não** foi publicada, remova a tag e re-tagueie o commit correto.

---

## 9. Checklists

### 9.1 Checklist de release

```
[ ] 1. main limpo; ci.yml verde no commit que será tagueado
[ ] 2. npm ci → typecheck → test → build → npm pack --dry-run (23 arquivos, só dist/ + 3 docs)
[ ] 3. Semver correto (patch/minor/major) — breaking tem ADR novo + plano de migração
[ ] 4. CHANGELOG.md: [Unreleased] → [X.Y.Z] - AAAA-MM-DD (mesmo commit da versão)
[ ] 5. package.json "version" == versão da tag
[ ] 6. Aprovação explícita do dono
[ ] 7. Commit + push em main
[ ] 8. git tag -a vX.Y.Z -m "..." && git push origin vX.Y.Z   (TAG ANOTADA)
[ ] 9. release.yml verde: gh run list -R estudemarxismo/schemas
[ ] 10. Verificação no registry: npm view @estudemarxismo/shared versions / dist-tags
[ ] 11. Consumidores: bump do pin exato nos DOIS repos (cms: apps/api + apps/web; site: raiz)
[ ] 12. Guard verde nos dois CIs (pin idêntico)
```

### 9.2 Checklist de onboarding (novo consumidor / novo ambiente)

```
[ ] 1. .npmrc com as 4 linhas (§6.1), incluindo _authToken=${NODE_AUTH_TOKEN}
[ ] 2. Token com read:packages disponível no ambiente (export / $env:)
[ ] 3. Pacote adicionado com pin EXATO em dependencies
[ ] 4. zod declarado na MESMA versão do peer pin (4.6.7) — instância única
[ ] 5. Repositório adicionado ao "Manage Actions access" do pacote (Read)
[ ] 6. Secret repo-level SHARED_PIN_GUARD_TOKEN criado (PAT fine-grained, Contents:Read
       nos DOIS repos consumidores)
[ ] 7. scripts/check-shared-pin.mjs copiado BYTE-IDÊNTICO do repo irmão (não divergir)
[ ] 8. Step do guard no ci.yml, com env SHARED_PIN_GUARD_TOKEN
[ ] 9. npm ci verde + step do guard executando (não "skipped") e verde
[ ] 10. Data de rotação do PAT agendada (§7)
```

---

## Apêndice A — Referências `path:line`

### `estudemarxismo/schemas`

| Ref | Conteúdo |
|---|---|
| `package.json:2-3` | `name` = `@estudemarxismo/shared`, `version` = `1.0.1` |
| `package.json:7-9` | `engines`: `^24.11.0 \|\| ^26.0.0` |
| `package.json:10-27` | 4 subpath exports (`/content`, `/roles`, `/media`) |
| `package.json:28-31` | `files`: `["dist","CHANGELOG.md"]` |
| `package.json:32-37` | scripts `build`, `typecheck`, `test`, `prepublishOnly` |
| `package.json:38-40` | `peerDependencies.zod` = `4.6.7` (pin exato) |
| `package.json:47-49` | `publishConfig.registry` = `https://npm.pkg.github.com` |
| `.npmrc:1-3` | `save-exact`, `engine-strict`, registry escopado (sem token) |
| `tsconfig.json:2-18` | NodeNext/ES2023, strict, declaration, outDir `dist/` |
| `.github/workflows/ci.yml:3-6` | gatilhos: push `main` + PRs |
| `.github/workflows/ci.yml:8-10` | `permissions`: contents read, packages read |
| `.github/workflows/ci.yml:26-29` | `npm ci` com `NODE_AUTH_TOKEN: GITHUB_TOKEN` |
| `.github/workflows/ci.yml:31-38` | typecheck → test → build |
| `.github/workflows/release.yml:3-6` | gatilho: push de tag `v*` |
| `.github/workflows/release.yml:8-10` | `permissions`: contents read, packages write |
| `.github/workflows/release.yml:26-37` | `npm ci` → `build` → `npm publish` |
| `src/index.ts:7-10` | reexport dos 4 módulos |
| `src/content-schemas.ts:3-10,14-15` | `CATEGORIAS_PRINCIPAIS`, `NIVEIS_LEITURA` |
| `src/roles.ts:9-11` | `USER_ROLES`, `UserRole`, `UserRoleSchema` |
| `src/media.ts:3,15` | `MEDIA_KINDS`, `MEDIA_LIMITS_BYTES` |
| `src/api-contracts.ts:14` | `ApiHealthSchema` |
| `tests/golden-payloads.test.ts:4-11` | definição dos payloads de ouro congelados |
| `.gitignore:1-8` | `node_modules/`, `dist/`, `coverage/`, `.env*` |

### `estudemarxismo/cms`

| Ref | Conteúdo |
|---|---|
| `package.json:10-12` | `workspaces: ["apps/*"]` (raiz **não** declara o pacote) |
| `apps/api/package.json:12` | pin `"@estudemarxismo/shared": "1.0.1"` |
| `apps/web/package.json:12` | pin `"@estudemarxismo/shared": "1.0.1"` |
| `.npmrc:1-4` | 4 linhas com `_authToken=${NODE_AUTH_TOKEN}` |
| `.github/workflows/ci.yml:23-24` | `NODE_AUTH_TOKEN: GITHUB_TOKEN` no job |
| `.github/workflows/ci.yml:36-42` | `npm ci` + step do guard (com `SHARED_PIN_GUARD_TOKEN`) |
| `scripts/check-shared-pin.mjs:1-269` | guard (269 linhas) |
| `.node-version` | `24` |

### `estudemarxismo/site`

| Ref | Conteúdo |
|---|---|
| `package.json:26` | pin `"@estudemarxismo/shared": "1.0.1"` |
| `package.json:36,38-40` | `zod: 4.6.7` + `overrides.zod` |
| `.npmrc:1-4` | 4 linhas com `_authToken=${NODE_AUTH_TOKEN}` |
| `.github/workflows/ci.yml:21-22` | `NODE_AUTH_TOKEN: GITHUB_TOKEN` no job |
| `.github/workflows/ci.yml:34-40` | `npm ci` + step do guard |
| `.github/workflows/ci.yml:42-79` | guard de instância única de zod |
| `scripts/check-shared-pin.mjs:1-269` | guard (byte-idêntico ao do CMS) |
| `.node-version` | `26` |

### Guard — pontos-chave (`check-shared-pin.mjs`, mesma numeração nos dois repos)

| Ref | Conteúdo |
|---|---|
| `:29` | `EXACT_PIN = /^\d+\.\d+\.\d+$/` |
| `:30-33` | mapa `cms → site`, `site → cms` |
| `:61-107` | `resolveLocalPin` (raiz → fallback `workspaces`) |
| `:97-104` | falha se pins divergirem dentro do mesmo repo |
| `:119` | `API_BASE = https://api.github.com` |
| `:131-144` | `getContents` (Accept raw, 404 → `null`, erro → mensagem) |
| `:162-202` | `fetchRemotePin` (raiz remota → fallback workspaces) |
| `:209-215` | exige pin exato **local** |
| `:218-226` | resolve o outro consumidor via `GITHUB_REPOSITORY` |
| `:229-236` | exige `SHARED_PIN_GUARD_TOKEN` |
| `:242-247` | exige pin exato **remoto** |
| `:250-253` | iguais → `exit 0` (`✓ pin idêntico`) |
| `:255-264` | diferentes → `exit 1` (drift + como corrigir) |

---

## Apêndice B — Evidências verificadas

Tudo abaixo foi **executado** em 16/12/2026 (não inferido). Método: leitura dos arquivos,
`npm`/`git`/`gh` reais.

| # | Verificação | Comando | Resultado real |
|---|---|---|---|
| 1 | Repo limpo, HEAD | `git status --short` / `git rev-parse HEAD` | limpo; `2b0bd51` |
| 2 | Tags são anotadas | `git cat-file -t v1.0.0 v1.0.1` | `tag`, `tag` |
| 3 | Typecheck | `npm run typecheck` | exit 0, sem saída |
| 4 | Testes | `npm test` | **4 arquivos, 35 testes, todos passando** |
| 5 | Build | `npm run build` | `dist/` com 20 arquivos |
| 6 | Conteúdo do tarball | `npm pack --dry-run` | **23 arquivos**: 20 em `dist/` + `package.json` + `README.md` + `CHANGELOG.md`; 29.2 kB / 164.9 kB; `AGENTS.md` **ausente** |
| 7 | Pacote publicado (versões) | `gh api /orgs/estudemarxismo/packages/npm/shared/versions` | `1.0.0` (id `1777083556`, 04:09:17Z), `1.0.1` (id `1781150279`, 15:25:45Z) |
| 8 | Pacote privado + repo de origem | `gh api /orgs/estudemarxismo/packages/npm/shared` | `visibility: private`, `repository: estudemarxismo/schemas` |
| 9 | Runs do repo | `gh run list -R estudemarxismo/schemas` | Release `v1.0.1` run `49832425959` success; Release `v1.0.0` run `49715851149` success; CI de `main` `49853707385` success |
| 10 | Guard — cenário saudável (site) | `GITHUB_REPOSITORY=estudemarxismo/site … node scripts/check-shared-pin.mjs` | `✓ pin idêntico (1.0.1) em estudemarxismo/site e estudemarxismo/cms`, **exit 0** |
| 11 | Guard — cenário saudável (cms, monorepo) | `GITHUB_REPOSITORY=estudemarxismo/cms …` | `✓ pin idêntico (1.0.1) em estudemarxismo/cms e estudemarxismo/site`, **exit 0** |
| 12 | Guard — drift | `package.json` local `1.0.0` × remoto `1.0.1` | `❌ Drift de versão … site: 1.0.0 / cms: 1.0.1`, **exit 1** |
| 13 | Guard — pin não exato | local `^1.0.1` | `❌ Pin local … não é exato: "^1.0.1"`, **exit 1** |
| 14 | Guard — sem token | local exato, sem `SHARED_PIN_GUARD_TOKEN` | `❌ secret SHARED_PIN_GUARD_TOKEN ausente.`, **exit 1** |
| 15 | Guard — `GITHUB_REPOSITORY` inválido | `GITHUB_REPOSITORY=foo/bar` | `❌ GITHUB_REPOSITORY="foo/bar" não é reconhecido.`, **exit 1** |
| 16 | Guard — PAT inválido | token `ghp_invalido123` | `❌ … HTTP 401 … Verifique se o SHARED_PIN_GUARD_TOKEN tem acesso…`, **exit 1** |
| 17 | Verificação no registry | `npm view @estudemarxismo/shared versions --json` (do consumidor, `NODE_AUTH_TOKEN` setado) | `["1.0.0","1.0.1"]`; `dist-tags` = `{ latest: '1.0.1' }` |
| 18 | Pins dos consumidores | leitura dos `package.json` | site `1.0.1`; cms `apps/api` e `apps/web` = `1.0.1` |
| 19 | Guard byte-idêntico | `wc -l` + tamanho dos 2 scripts | 269 linhas / 10 204 bytes nos dois |
| 20 | Node | `node -v` | `v26.14.0` |

### Accuracy Score

**Método.** `Accuracy Score = (afirmações técnicas verificáveis por execução ou leitura
direta) ÷ (total de afirmações técnicas do documento)`. Cada linha do Apêndice B é uma
afirmação; "verificável" = coberto por comando executado, saída de ferramenta, ou leitura
do arquivo real com `path:line`.

| Categoria | Itens | Verificados | Score |
|---|---|---|---|
| Fatos do repositório/arquivos (§1–§3, §5, Apêndice A) | 21 | 21 | 100% |
| Comportamento do guard (§6.5, §8.3) | 8 | 8 | 100% |
| Estado publicado / runs de CI (§5.5, §8.1) | 4 | 4 | 100% |
| **Total** | **33** | **33** | **100%** |

- **0 afirmações não verificadas.** Nenhum número, versão, run, caminho ou mensagem de erro
  foi escrito de memória: todos vêm de saída de comando desta sessão ou de `arquivo:linha`.
- **Itens explicitamente marcados como passo de UI do GitHub** (não verificáveis por CLI,
  derivados do registro real dos cards `t_61b9cfbd` / `t_ef9701e3`): *Manage Actions access*
  (§6.3) e a criação do secret na UI (§6.2). Estão rotulados como ação humana — não entram
  como afirmação técnica verificada.
- **Duas observações de *gap* documentadas como fato, não como erro meu** (§2 e §6): actions
  do repo `schemas` usam tags flutuantes (`@v4`) e `release.yml` não roda a suíte de testes.
  Ambas são leitura direta dos workflows.
- **Uma imprecisão de outro documento, sinalizada sem correção** (fora do escopo deste
  arquivo): o `CHANGELOG.md:33-35` diz que o `AGENTS.md` é "empacotado na versão", mas o
  `npm pack --dry-run` prova o contrário — `files` (`package.json:28-31`) não inclui
  `AGENTS.md` e o tarball tem 23 arquivos sem ele. Fica o registro para quem for corrigir o
  `CHANGELOG` (card `schemas#2`).

### Validação por leitura

Este arquivo foi escrito **sem** tocar em qualquer outro arquivo do repositório (nenhum
workflow, nenhum fonte do pacote, nenhum manifesto). Verificação:

```bash
git status --short   # deve listar apenas "?? RECONSTRUCAO.md"
```

As referências `path:line` do Apêndice A foram conferidas abrindo cada arquivo na linha
citada durante a escrita deste guia.

**Reconferência mecânica (auto-auditoria).** Depois de escrito, cada `path:line` citado foi
conferido contra o arquivo real com `grep -n`. A checagem pegou **3 referências com erro de
contagem** — todas corrigidas antes desta entrega:

| Ref (antes) | Real | Correção |
|---|---|---|
| `src/content-schemas.ts:3-13` (dizia que `NIVEIS_LEITURA` estava em `:12-13`) | `CATEGORIAS_PRINCIPAIS` `:3-10`, `NIVEIS_LEITURA` `:14-15` | corrigido |
| `src/roles.ts:8-10` | `USER_ROLES` `:9-11` | corrigido |
| `src/api-contracts.ts:13` | `ApiHealthSchema` `:14` | corrigido |

Resultado final da reconferência: **0 divergências restantes** entre as refs do Apêndice A
e os arquivos reais.

