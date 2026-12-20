# @estudemarxismo/shared

Fonte única de contratos do **Estude Marxismo (Atlas Dialético)**: schemas [zod 4](https://zod.dev) de conteúdo, roles/RBAC, contratos de API/páginas e mídia. Consumido pelo **CMS** (`estudemarxismo/cms`) e pelo **site** (`estudemarxismo/site`), garantindo paridade por construção.

> Extraído de `packages/shared` (CMS) e `src/lib/content-schemas.ts` (site) conforme o ADR *"Extração de `@estudemarxismo/shared`"* (`estudemarxismo/cms` · `docs/adr/adr-0001-extracao-shared.md`).

## Instalação

Pacote privado no **GitHub Packages**. Autentique com um token com escopo `read:packages`:

```ini
# .npmrc do consumidor
@estudemarxismo:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

```bash
npm install @estudemarxismo/shared@1.4.0
```

`zod` é uma **peer dependency** com pin exato (`4.6.7`) — o consumidor deve declarar a **mesma** versão, garantindo instância única.

## Subpath exports

| Import | Conteúdo |
|---|---|
| `@estudemarxismo/shared` | Tudo (reexport dos módulos abaixo) |
| `@estudemarxismo/shared/content` | Enums e schemas de conteúdo (`textoSchema`, `trilhaSchema`, …), proveniência e helpers |
| `@estudemarxismo/shared/roles` | `USER_ROLES`, `ROLE_PERMISSIONS`, status editoriais, `getAvailableDraftActions` |
| `@estudemarxismo/shared/media` | `MEDIA_KINDS`, limites, detecção de mídia e embeds allowlisted |

## Uso

```ts
// Site: importa só o contrato de conteúdo
import { SITE_CONTENT_SCHEMAS, validateSiteContentPayload } from '@estudemarxismo/shared/content';

// CMS: importa tudo
import { DraftSchema, ROLE_PERMISSIONS, getAvailableDraftActions } from '@estudemarxismo/shared';
```

## Desenvolvimento

```bash
npm install
npm run typecheck   # tsc --noEmit
npm test            # vitest run (suíte portada + golden payloads)
npm run build       # gera dist/ com os 4 entrypoints
npm run docs:build  # Autodoc (TypeDoc) da API pública em docs/api/ — ver docs/autodoc.md
npm run docs:check  # gate: nenhum warning do TypeDoc fora do baseline versionado
```

## Política de releases

Semver **estrito** sobre o que o contrato expõe (schemas, enums, helpers e contratos de API):

| Bump | Quando |
|---|---|
| **patch** (`1.0.x`) | correção compatível — bug em schema/helper sem mudar a forma dos dados aceitos |
| **minor** (`1.x.0`) | adição compatível — novo enum, schema, campo opcional, helper ou entrypoint |
| **major** (`x.0.0`) | **breaking** — campo obrigatório novo, remoção/renomeação, validação mais estrita que rejeite payload válido hoje, bump do pin de `zod` |

Regras:

- **Breaking = major**, e exige ADR novo em `estudemarxismo/cms` (`docs/adr/`) mais plano de migração para os **dois** consumidores (CMS e site). Nunca editar ADR aprovado.
- **Tag = release.** Versão publicada é a tag anotada `vX.Y.Z` em `main`, com `version` do `package.json` igual à tag. Publicar somente com aprovação explícita do dono (ver `AGENTS.md`).
- **Imutável.** Versão publicada não se sobrescreve; correção é sempre uma versão nova.
- **Notas automáticas do GitHub.** Ao criar a Release a partir da tag, as notas são geradas automaticamente (`--generate-notes` é o comportamento padrão de `gh release create` por tag) — comportamento **a confirmar na próxima release**: hoje `v1.0.0` … `v1.4.0` existem como tags anotadas, mas o workflow `.github/workflows/release.yml` publica apenas o pacote e ainda não há Release object com notas no GitHub (verificado em 20/12/2026: `gh release list` vazio).
- **`CHANGELOG.md` no mesmo commit da versão**, promovendo a entrada de `[Unreleased]` para `[X.Y.Z]` com a data real.
- Gates antes de qualquer entrega: `npm ci` → `typecheck` → `test` → `build` → `npm pack --dry-run` (o tarball contém apenas `dist/`, `package.json`, `README.md`, `CHANGELOG.md`).

O histórico de mudanças fica no [`CHANGELOG.md`](./CHANGELOG.md).
