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
npm install @estudemarxismo/shared@1.0.1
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
```

## Release

Publique somente via tag aprovada (`vX.Y.Z`) — o workflow `release.yml` roda `npm ci`, build e `npm publish` no GitHub Packages. Nada é publicado automaticamente sem aprovação (ver `AGENTS.md`).
