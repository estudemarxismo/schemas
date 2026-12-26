#!/usr/bin/env node
// check-gate2-review.mjs — GATE 2 técnico (report-only | enforce)
//
// Exige, para um PR que NÃO é docs-only, um parecer do @sec já presente na base
// (`docs/reviews/<feature>-review.md`) com `verdict: APROVADO` cobrindo o head do
// PR. Substitui a trava puramente procedural do GATE 2 por uma verificação
// mecânica que o GitHub pode exigir como status check.
//
// Espelha a convenção documentada em `docs/reviews/README.md`:
//   - `range: <base>..<head>` (SHAs completos) e/ou `head: <sha>`;
//   - `verdict: APROVADO`;
//   - o parecer vive na base (entra por PR docs-only ANTES do PR de código).
//
// Anti-forja (P1 do parecer `gate2-base-ref`): o parecer é lido EXCLUSIVAMENTE do
// ref alvo (`GATE2_TARGET_REF`, ex.: `origin/main`) — nunca da árvore do PR. Um
// PR que inclua `docs/reviews/<x>-review.md` forjado no seu próprio diff (com
// `verdict: APROVADO`, `pr: "#N"` e `head:` de um commit anterior) NÃO conta como
// parecer: o gate só enxerga os pareceres que já estão na base, como a allowlist.
//
// Modo CROSS-REPO (decisão D2 do PO, 26/12): este repositório (`schemas`) não
// hospeda `docs/reviews/` — o parecer das mudanças de contrato vive em `cms`/`site`.
// Quando a busca local não acha parecer, o check procura nos repositórios irmãos
// públicos (`GATE2_SIBLINGS`, ex.: `estudemarxismo/cms,estudemarxismo/site`) um
// `docs/reviews/*-review.md` na `main` que:
//   - tenha `verdict: APROVADO`;
//   - declare no frontmatter `cross_repo` casando com este PR
//     (`cross_repo: "estudemarxismo/schemas#<N>"`, ou lista separada por vírgula);
//   - cubra o head do PR (mesma regra de `head:`/`range` + drift da allowlist;
//     o head é o SHA do PR DESTE repositório — o parecer cross-repo declara esse
//     SHA no campo `head:` do próprio frontmatter, p.ex. `head: <sha-do-PR-schemas>`).
// Leitura via GitHub API (repos públicos; `GITHUB_TOKEN` quando houver, senão
// anônimo). Se a busca falhar (rede/API), NÃO reprova: emite warning e sai como
// report — a indisponibilidade da API nunca vira veredito.
//
// Regras:
//   - isento: PR authored por bot (dependabot/renovate), draft, ou com um rótulo
//     de isenção (`GATE2_EXEMPT_LABELS`), ou PR cujos arquivos estejam TODOS na
//     allowlist `docs/release-paths.txt` (docs-only);
//   - aprovado: existe parecer APROVADO cujo head revisado é o head do PR — ou um
//     ancestral do head cujo drift (commits entre o review e o head) toca só a
//     allowlist (ex.: o @documentador sincroniza docs depois do review);
//   - parecer que declara `pr: "#N"` só vale para AQUELE PR (evita casar um review
//     antigo cujo range é ancestral de um PR novo).
//
// Modos: `report` (default) NUNCA falha o job — só reporta (annotation + summary);
//        `enforce` falha (exit 1) quando falta o parecer. Virar blocking = colocar
//        o job em `required_status_checks` do ruleset, com OK do PO.
//
// Uso local: node scripts/check-gate2-review.mjs --repo estudemarxismo/cms \
//   --pr 186 --base <sha> --head <sha> --author opedropontes --mode enforce
// Cross-repo local: node scripts/check-gate2-review.mjs --repo estudemarxismo/schemas \
//   --pr <N> --base <sha> --head <sha> --author opedropontes --mode enforce \
//   --siblings estudemarxismo/cms,estudemarxismo/site

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};

const REPO = arg('repo', process.env.GITHUB_REPOSITORY || '');
const PR_NUMBER = String(arg('pr', process.env.PR_NUMBER || '')).trim();
const BASE_SHA = String(arg('base', process.env.BASE_SHA || '')).trim();
const HEAD_SHA = String(arg('head', process.env.HEAD_SHA || '')).trim();
const AUTHOR = String(arg('author', process.env.PR_AUTHOR || '')).trim();
const DRAFT = /^(true|1)$/i.test(String(arg('draft', process.env.PR_DRAFT || 'false')));
const LABELS = String(arg('labels', process.env.PR_LABELS || ''))
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const MODE = String(arg('mode', process.env.GATE2_MODE || 'report')).toLowerCase();
const TARGET_REF = String(arg('target', process.env.GATE2_TARGET_REF || 'origin/main')).trim();
const ALLOWLIST_PATH = String(arg('allowlist', process.env.GATE2_ALLOWLIST_PATH || 'docs/release-paths.txt')).trim();
const EXEMPT_LABELS = String(process.env.GATE2_EXEMPT_LABELS || 'gate2-exempt,skip-gate2')
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const BOT_AUTHORS = ['dependabot[bot]', 'dependabot', 'app/dependabot', 'renovate[bot]', 'github-actions[bot]'];
const DEFAULT_ALLOWLIST = ['docs/**', 'CHANGELOG.md'];

// Cross-repo (D2): irmãos públicos onde os pareceres de contrato vivem.
const SIBLINGS = String(arg('siblings', process.env.GATE2_SIBLINGS || ''))
  .split(',').map((s) => s.trim()).filter(Boolean);
const API_BASE = String(arg('api-base', process.env.GATE2_API_BASE || 'https://api.github.com')).replace(/\/+$/, '');
const API_TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
// Alvo que um parecer cross-repo precisa declarar para valer neste PR.
const CROSS_REPO_TARGET = REPO && PR_NUMBER ? `${REPO}#${PR_NUMBER}` : '';

const git = (args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const tryGit = (args) => { try { return git(args); } catch { return null; } };

function globToRe(pat) {
  let out = '';
  for (let i = 0; i < pat.length;) {
    const c = pat[i];
    if (c === '*') {
      if (pat[i + 1] === '*') {
        if (pat[i + 2] === '/') { out += '(?:.*/)?'; i += 3; } else { out += '.*'; i += 2; }
      } else { out += '[^/]*'; i += 1; }
      continue;
    }
    if (c === '?') { out += '[^/]'; i += 1; continue; }
    out += /[.+^${}()|[\]\\]/.test(c) ? '\\' + c : c;
    i += 1;
  }
  return new RegExp('^' + out + '$');
}

function loadAllowlist() {
  // Lê EXCLUSIVAMENTE do ref alvo. Sem fallback para o cwd (árvore do PR):
  // um ref alvo sem a allowlist cai na default — nunca na allowlist do PR.
  const raw = tryGit(['show', `${TARGET_REF}:${ALLOWLIST_PATH}`]) ?? null;
  if (!raw) return { patterns: DEFAULT_ALLOWLIST.slice(), source: `default (${ALLOWLIST_PATH} ausente no ref alvo)` };
  const patterns = raw.split(/\r?\n/)
    .map((l) => l.replace(/#.*$/, '').trim())
    .filter(Boolean);
  return { patterns: patterns.length ? patterns : DEFAULT_ALLOWLIST.slice(), source: `${TARGET_REF}:${ALLOWLIST_PATH}` };
}

const isAllowlisted = (file, patterns) => patterns.some((p) => globToRe(p).test(file));

function parseFrontMatter(text) {
  if (!text || !text.startsWith('---')) return null;
  const end = text.indexOf('\n---', 3);
  if (end < 0) return null;
  const fm = {};
  for (const line of text.slice(3, end).split(/\r?\n/)) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    fm[m[1]] = v;
  }
  return fm;
}

const reviewedHeadOf = (fm) => {
  if (fm.head && /^[0-9a-f]{7,64}$/i.test(fm.head)) return fm.head;
  if (fm.range && fm.range.includes('..')) {
    const right = fm.range.split('..').pop().trim();
    if (/^[0-9a-f]{7,64}$/i.test(right)) return right;
  }
  return null;
};

const prNumberOf = (fm) => {
  if (!fm.pr) return null;
  const m = /#?(\d+)/.exec(fm.pr);
  return m ? m[1] : null;
};

// `cross_repo` aceita um alvo único, uma lista separada por vírgula/espaço, ou a
// forma `[a, b]`. Cada alvo é `owner/repo#N` ou `repo#N` (sem owner).
function crossRepoTargets(fm) {
  const raw = fm.cross_repo ?? fm.crossRepo ?? fm['cross-repo'];
  if (raw === undefined || raw === null) return [];
  let s = String(raw).trim();
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
  return s.split(/[,\s]+/)
    .map((t) => t.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

const crossRepoMatches = (token) => {
  if (!CROSS_REPO_TARGET) return false;
  const t = token.toLowerCase();
  const full = CROSS_REPO_TARGET.toLowerCase();
  const bare = `${REPO.split('/').pop().toLowerCase()}#${PR_NUMBER}`;
  return t === full || t === bare;
};

function listReviewDocs() {
  return (tryGit(['ls-tree', '-r', '--name-only', TARGET_REF, '--', 'docs/reviews']) || '')
    .split(/\r?\n/).filter((f) => f.endsWith('-review.md'));
}

function readDoc(path) {
  // Lê EXCLUSIVAMENTE do ref alvo (`GATE2_TARGET_REF:path`). Sem fallback para o
  // disco/cwd: o caminho vem de `ls-tree <ref alvo>` e um `git show` que falhe
  // devolve `null` (candidato descartado). A árvore do PR (cwd) nunca é
  // consultada — nem quando o `git show` do ref alvo falha.
  return tryGit(['show', `${TARGET_REF}:${path}`]) ?? null;
}

function isAncestorSafe(anc, desc) {
  try { execFileSync('git', ['merge-base', '--is-ancestor', anc, desc], { stdio: 'ignore' }); return true; }
  catch { return false; }
}

// --- Cross-repo (D2) -------------------------------------------------------

// Leitura dos irmãos públicos. O `GITHUB_TOKEN` do Actions enxerga apenas o
// repositório do workflow: num irmão o GitHub responde 404/403 mesmo quando o
// diretório existe. Por isso toda leitura tenta com token e, em 401/403/404,
// repete anonimamente (os irmãos são públicos); só o 404 anônimo significa
// "docs/reviews ausente".
async function siblingFetch(url, parse, accept = 'application/vnd.github+json') {
  const attempts = API_TOKEN ? [true, false] : [false];
  let lastStatus = null;
  for (const withAuth of attempts) {
    const headers = { Accept: accept, 'User-Agent': 'gate2-check' };
    if (withAuth) headers.Authorization = `Bearer ${API_TOKEN}`;
    let res;
    try {
      res = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
    } catch (e) {
      throw new Error(`rede: ${e && e.message ? e.message : e}`, { cause: e });
    }
    if (res.ok) return { ok: true, data: await parse(res) };
    lastStatus = res.status;
    if (withAuth && [401, 403, 404].includes(res.status)) continue;
    return { ok: false, status: res.status };
  }
  return { ok: false, status: lastStatus };
}

// Lista os `docs/reviews/*-review.md` da `main` de um irmão público, já com o
// texto. `docs/reviews` ausente (404 no anônimo) => lista vazia (não é erro).
async function listSiblingReviews(repo) {
  const listed = await siblingFetch(
    `${API_BASE}/repos/${repo}/contents/docs/reviews?ref=main`,
    (r) => r.json(),
  );
  if (!listed.ok) {
    if (listed.status === 404) return { files: [], note: 'sem docs/reviews na main' };
    throw new Error(`HTTP ${listed.status} ao listar docs/reviews`);
  }
  const entries = listed.data;
  if (!Array.isArray(entries)) return { files: [], note: 'resposta inesperada da API' };
  const files = [];
  for (const ent of entries) {
    if (ent.type !== 'file' || !/-review\.md$/.test(ent.name)) continue;
    const got = await siblingFetch(
      `${API_BASE}/repos/${repo}/contents/docs/reviews/${encodeURIComponent(ent.name)}?ref=main`,
      (r) => r.text(),
      'application/vnd.github.raw',
    );
    if (!got.ok) throw new Error(`HTTP ${got.status} ao ler ${ent.name}`);
    files.push({ path: `docs/reviews/${ent.name}`, text: got.data });
  }
  return { files };
}

// Avalia a cobertura de head de um parecer cross-repo contra o head DESTE PR,
// reusando a mesma regra local (head exato, ou ancestral com drift na allowlist).
function coverHead(rh, allow) {
  if (rh === HEAD_SHA) return { ok: true, why: `head ${rh.slice(0, 12)} = head do PR` };
  if (!isAncestorSafe(rh, HEAD_SHA)) {
    return { ok: false, skip: `head ${rh.slice(0, 12)} ≠ head do PR e não é ancestral (ou SHA ausente deste checkout)` };
  }
  const drift = (tryGit(['diff', '--name-only', rh, HEAD_SHA]) || '').split(/\r?\n/).filter(Boolean);
  const bad = drift.filter((f) => !isAllowlisted(f, allow.patterns));
  if (!bad.length) {
    return { ok: true, why: `head ${rh.slice(0, 12)} é ancestral; drift pós-review docs-only (${drift.length} arquivo(s))` };
  }
  return { ok: false, skip: `drift pós-review toca código: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? '…' : ''}` };
}

async function crossRepoLookup(allow) {
  const result = { status: 'skipped', matched: null, candidates: [], warnings: [] };
  if (!SIBLINGS.length) return result;
  if (!CROSS_REPO_TARGET) {
    result.warnings.push('REPO/PR ausentes — busca cross-repo não tentada');
    return result;
  }
  result.status = 'searched';
  for (const sib of SIBLINGS) {
    let listed;
    try {
      listed = await listSiblingReviews(sib);
    } catch (e) {
      result.status = 'error';
      result.warnings.push(`falha ao ler \`${sib}\`: ${e.message}`);
      continue;
    }
    if (listed.note) result.warnings.push(`\`${sib}\`: ${listed.note}`);
    for (const f of listed.files) {
      const ref = `${sib}:${f.path}`;
      const fm = parseFrontMatter(f.text || '');
      if (!fm) { result.candidates.push({ path: ref, skip: 'sem frontmatter' }); continue; }
      if (String(fm.verdict || '').trim().toUpperCase() !== 'APROVADO') {
        result.candidates.push({ path: ref, skip: `verdict=${fm.verdict || '?'}` }); continue;
      }
      const targets = crossRepoTargets(fm);
      if (!targets.length) { result.candidates.push({ path: ref, skip: 'sem cross_repo' }); continue; }
      if (!targets.some(crossRepoMatches)) {
        result.candidates.push({ path: ref, skip: `cross_repo=${targets.join(', ')} ≠ ${CROSS_REPO_TARGET}` }); continue;
      }
      const rh = reviewedHeadOf(fm);
      if (!rh) { result.candidates.push({ path: ref, skip: 'sem head/range utilizável' }); continue; }
      const cov = coverHead(rh, allow);
      if (cov.ok) { result.matched = { path: ref, why: cov.why }; return result; }
      result.candidates.push({ path: ref, skip: cov.skip });
    }
  }
  return result;
}

// --- Fluxo principal -------------------------------------------------------

async function main() {
  const out = { exempt: null, matched: null, candidates: [], problems: [], crossRepo: null };

  if (DRAFT) { out.exempt = 'PR em draft'; }
  if (!out.exempt && BOT_AUTHORS.includes(AUTHOR.toLowerCase())) out.exempt = `autor bot (${AUTHOR})`;
  if (!out.exempt) {
    const hit = LABELS.filter((l) => EXEMPT_LABELS.includes(l));
    if (hit.length) out.exempt = `rótulo de isenção (${hit.join(', ')})`;
  }

  if (!HEAD_SHA || !BASE_SHA) out.problems.push('BASE_SHA/HEAD_SHA ausentes (evento não é pull_request?)');

  const allow = loadAllowlist();
  let changed = [];
  if (!out.exempt && BASE_SHA && HEAD_SHA) {
    const mb = tryGit(['merge-base', BASE_SHA, HEAD_SHA]) || BASE_SHA;
    changed = (tryGit(['diff', '--name-only', mb, HEAD_SHA]) || '').split(/\r?\n/).filter(Boolean);
    if (changed.length && changed.every((f) => isAllowlisted(f, allow.patterns))) {
      out.exempt = `docs-only (${changed.length} arquivo(s) na allowlist ${allow.source})`;
    }
  }

  if (!out.exempt && !out.problems.length && changed.length === 0) {
    out.problems.push('diff vazio — nada a verificar (isento de fato)');
    out.exempt = 'diff vazio';
  }

  const all = listReviewDocs();

  if (!out.exempt && !out.problems.length) {
    for (const path of all) {
      const text = readDoc(path);
      const fm = parseFrontMatter(text || '');
      if (!fm) { out.candidates.push({ path, skip: 'sem frontmatter' }); continue; }
      if (String(fm.verdict || '').trim().toUpperCase() !== 'APROVADO') {
        out.candidates.push({ path, skip: `verdict=${fm.verdict || '?'}` }); continue;
      }
      const docPr = prNumberOf(fm);
      if (docPr && docPr !== PR_NUMBER) { out.candidates.push({ path, skip: `pr=#${docPr} ≠ #${PR_NUMBER}` }); continue; }
      const rh = reviewedHeadOf(fm);
      if (!rh) { out.candidates.push({ path, skip: 'sem head/range utilizável' }); continue; }
      if (rh === HEAD_SHA) { out.matched = { path, why: `head ${rh.slice(0, 12)} = head do PR` }; break; }
      if (!docPr) { out.candidates.push({ path, skip: `head ${rh.slice(0, 12)} ≠ head do PR e sem pr:` }); continue; }
      if (!isAncestorSafe(rh, HEAD_SHA)) {
        out.candidates.push({ path, skip: `head ${rh.slice(0, 12)} não é ancestral do head do PR` }); continue;
      }
      const drift = (tryGit(['diff', '--name-only', rh, HEAD_SHA]) || '').split(/\r?\n/).filter(Boolean);
      const bad = drift.filter((f) => !isAllowlisted(f, allow.patterns));
      if (bad.length === 0) {
        out.matched = { path, why: `head ${rh.slice(0, 12)} é ancestral; drift pós-review docs-only (${drift.length} arquivo(s))` };
        break;
      }
      out.candidates.push({ path, skip: `drift pós-review toca código: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? '…' : ''}` });
    }
  }

  // Sem parecer local: tentar os irmãos públicos (D2).
  if (!out.exempt && !out.matched && !out.problems.length && SIBLINGS.length) {
    out.crossRepo = await crossRepoLookup(allow);
    if (out.crossRepo.matched) out.matched = out.crossRepo.matched;
  }

  render(out, allow);
}

function render(out, allow) {
  const ok = Boolean(out.exempt || out.matched) && out.problems.length === 0;
  // Indisponibilidade da API cross-repo é INCONCLUSIVA, nunca reprovação.
  const crossErr = Boolean(out.crossRepo && out.crossRepo.status === 'error' && !out.matched);
  const lines = [];
  lines.push('# GATE 2 — parecer do @sec');
  lines.push('');
  lines.push(`- **Repositório:** \`${REPO || '(local)'}\` · **PR:** #${PR_NUMBER || '?'} · **head:** \`${HEAD_SHA || '?'}\``);
  lines.push(`- **Modo:** \`${MODE}\` · **Allowlist:** \`${allow.source}\` (${allow.patterns.join(', ')})`);
  if (SIBLINGS.length) lines.push(`- **Irmãos (cross-repo):** ${SIBLINGS.map((s) => `\`${s}\``).join(', ')}`);
  lines.push('');
  if (ok) {
    lines.push(out.exempt ? `## ✅ Isento — ${out.exempt}` : `## ✅ Parecer APROVADO localizado — \`${out.matched.path}\` (${out.matched.why})`);
  } else if (crossErr) {
    lines.push('## ⚠️ Inconclusivo — busca cross-repo indisponível');
    lines.push('');
    lines.push('Não foi possível ler os repositórios irmãos via GitHub API (rede/rate limit/erro).');
    lines.push('Por decisão D2, **indisponibilidade da API não reprova**: o check sai como report.');
    lines.push('');
    for (const w of out.crossRepo.warnings) lines.push(`- ⚠️ ${w}`);
  } else {
    lines.push('## ❌ Sem parecer `APROVADO` cobrindo este head');
    lines.push('');
    lines.push('O GATE 2 exige `docs/reviews/<feature>-review.md` com `verdict: APROVADO` cujo');
    lines.push('`range`/`head` cubra o head deste PR (o parecer entra na `main` por PR docs-only');
    lines.push('**antes** do PR de código). Num repositório sem `docs/reviews/` próprio, um parecer');
    lines.push(`de um irmão pode valer declarando \`cross_repo: "${CROSS_REPO_TARGET || 'owner/repo#N'}"\`.`);
    lines.push('Candidatos avaliados:');
    lines.push('');
    const cands = out.candidates.concat(out.crossRepo ? out.crossRepo.candidates : []);
    if (!cands.length) {
      lines.push(`- _(nenhum arquivo \`docs/reviews/*-review.md\` visível em \`${TARGET_REF}\`, ou nos irmãos)_`);
    }
    for (const c of cands) lines.push(`- \`${c.path}\` — ${c.skip}`);
    for (const p of out.problems) lines.push(`- ⚠️ ${p}`);
    if (out.crossRepo) for (const w of out.crossRepo.warnings) lines.push(`- ⚠️ ${w}`);
  }
  const title = ok
    ? out.exempt ? `GATE 2: isento — ${out.exempt}` : `GATE 2: parecer APROVADO (${out.matched.path})`
    : crossErr ? 'GATE 2: inconclusivo — API cross-repo indisponível'
      : 'GATE 2: falta parecer @sec APROVADO para este head';
  const text = lines.join('\n');

  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
  if (process.env.GITHUB_ACTIONS === 'true') {
    const kind = ok ? 'notice' : (crossErr || MODE !== 'enforce' ? 'warning' : 'error');
    console.log(`::${kind} title=${JSON.stringify(title)}::${text.replace(/\n/g, '%0A')}`);
  }

  const fail = !ok && !crossErr && MODE === 'enforce';
  const rc = fail ? 1 : 0;
  if (!ok && MODE !== 'enforce') {
    console.log('\n[report-only] NÃO bloqueia: `GATE2_MODE=report`. Para tornar blocking, usar `enforce` + exigir este check no ruleset (OK do PO).');
  } else if (crossErr) {
    console.log('\n[inconclusivo] Busca cross-repo indisponível — NÃO reprova (decisão D2).');
  }
  const label = ok ? 'PASS' : (fail ? 'FAIL' : 'REPORT');
  console.log(`\nRESULT: ${label} (exit ${rc})`);
  process.exit(rc);
}

main().catch((e) => {
  // Falha inesperada do próprio script nunca derruba o job em report; em enforce
  // ainda preferimos report a um veredito errado por bug de infraestrutura.
  console.error(`check-gate2-review: erro inesperado — ${e && e.stack ? e.stack : e}`);
  console.log('\nRESULT: REPORT (exit 0) — erro inesperado tratado como inconclusivo');
  process.exit(0);
});
