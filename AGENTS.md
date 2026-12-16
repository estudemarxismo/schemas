# AGENTS.md — guardrails do repositório `estudemarxismo/schemas`

Repositório do pacote **`@estudemarxismo/shared`**: fonte única de verdade dos schemas Zod e contratos de API compartilhados entre o CMS (`estudemarxismo/cms`) e o site (`estudemarxismo/site`).

## Regras

1. **Fonte única**: todo schema de conteúdo/contrato compartilhado vive AQUI. Cópias nos consumidores são proibidas — mudança de contrato começa neste repo e chega aos consumidores **por versão publicada**, nunca por cópia.
2. **Docs vivos e ADR**: decisões arquiteturais vivem em ADR no repositório de origem do projeto (CMS: `docs/adr/`). Mudança de rumo exige **NOVO ADR** ("Superseded by adr-NNNN") — nunca editar ADR aprovado.
3. **Aprovação antes de publicar**: sem commit de release nem tag `vX.Y.Z` sem aprovação explícita do dono. Release = tag anotada aprovada → `release.yml` publica no GitHub Packages.
4. **Semver estrito**: patch = correção compatível; minor = adição compatível; **major = breaking** (exige ADR + plano de migração dos dois consumidores). Tag `vX.Y.Z`; CHANGELOG atualizado no mesmo commit da versão.
5. **Política de versões**: apenas estáveis/LTS; pinagem exata (`save-exact=true`); `engine-strict=true`; **zod é `peerDependency` com pin exato (4.6.7)** — nunca dependência direta.
6. **Releases são imutáveis**: versão publicada não se sobrescreve; correção = nova versão.
7. **Gates obrigatórios antes de qualquer entrega**: `npm ci` → `typecheck` → `test` → `build` → `npm pack --dry-run` (o tarball contém apenas `dist/`, `package.json`, `README.md`, `CHANGELOG.md`).
8. **Commits** referenciam a issue de origem (`closes estudemarxismo/cms#N` ou `estudemarxismo/site#N`), conforme AGENTS do workspace. Nunca `git add -A` sem conferir o conteúdo; sem `--no-verify`.
9. **Segredos**: jamais embutir tokens em `.npmrc`, workflows ou URLs de git. Registry usa `${NODE_AUTH_TOKEN}` (CI: `secrets.GITHUB_TOKEN`).
10. **Compatibilidade**: o pacote serve dois consumidores (Astro 7.4 / Node 24+). Breaking change só com major + janela de migração documentada.

## Estrutura

- `src/index.ts` — contratos de API + helpers de domínio
- `src/content-schemas.ts` — schemas de conteúdo (frontmatter/MDX)
- `src/roles.ts` — papéis e labels do workflow editorial
- `src/media.ts` — assets de mídia
- `src/api-contracts.ts` — tipos request/response das rotas
- `tests/` — inclui golden payloads (fixtures) e testes de contrato

## Publicação

Tag `vX.Y.Z` em `main` → `.github/workflows/release.yml` → GitHub Packages (`npm.pkg.github.com`, escopo `@estudemarxismo`).
