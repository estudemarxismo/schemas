# Autodoc — `@estudemarxismo/shared` (TypeDoc)

API pública do pacote renderizada a partir dos docblocks TSDoc de `src/`. O
entrypoint é `src/index.ts`, que reexporta os quatro módulos publicados
(`content-schemas`, `roles`, `api-contracts`, `media`).

Configuração em [`typedoc.json`](../typedoc.json). O HTML sai em `docs/api/`, que é
**gerado e gitignored** — o que se versiona é o `typedoc.json` e o baseline.

## Comandos

| Comando | O que faz |
| :--- | :--- |
| `npm run docs:build` | gera o HTML em `docs/api/` |
| `npm run docs:check` | roda o TypeDoc em modo validação e compara com `docs/typedoc-baseline.txt` |
| `npm run docs:baseline` | regrava o baseline com o estado atual do código |

`docs:check` falha em **warning novo** e também quando uma linha do baseline
**deixa de ocorrer** (baseline desatualizado — ele só encolhe). Para rodar sem
baseline nenhum:

```bash
node scripts/check-typedoc-baseline.mjs --strict   # TypeDoc com --treatWarningsAsErrors
```

## CI

O job `docs` do [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) roda
`docs:build` + `docs:check` e publica o HTML como artefato `typedoc-shared`
(retenção 7 dias). O `npm run build` continua sendo o gate do pacote; o Autodoc é
o gate da **documentação da superfície pública**.

## Escopo

- **Entrada:** `src/index.ts` (reexport dos quatro entrypoints do `package.json`).
- **Fora:** `tests/` (golden payloads) e `dist/` (artefato de build).

## Dívida registrada no baseline (2 warnings — 20/12/2026)

Os tipos exportados `IsotypeIconKind` e `TrilhaQuiz` derivam de
`isotypeIconSchema` e `trilhaQuizSchema`, que são `const` **não exportados**
(`src/content-schemas.ts:393` e `:277`). O TypeDoc não consegue incluir o schema
por trás do tipo e avisa "… is referenced by … but not included in the
documentation".

Correção (dono: @arq — é mudança de superfície pública, decide entre as opções):

1. exportar os dois schemas (adição compatível → **minor**); ou
2. manter privados e declarar o contrato do tipo na prosa do docblock.

Depois, `npm run docs:baseline` para zerar o arquivo.
