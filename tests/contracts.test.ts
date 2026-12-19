import { describe, expect, it } from 'vitest';
import {
  CreateDraftInputSchema,
  CreateReviewCommentInputSchema,
  CreateUserInputSchema,
  DraftDiffSchema,
  DraftSchema,
  EditorialStatusSchema,
  PublishDraftInputSchema,
  ReviewCommentSchema,
  ROLE_PERMISSIONS,
  UserSchema,
  USER_ROLES,
  getAvailableDraftActions,
} from '../src/index.js';

describe('@estudemarxismo/shared — roles/RBAC e contratos de API (face CMS)', () => {
  it('define permissões coerentes para os 3 papéis', () => {
    expect(USER_ROLES).toEqual(['escritor', 'revisor', 'webmaster']);
    expect(ROLE_PERMISSIONS.escritor.canPublish).toBe(false);
    expect(ROLE_PERMISSIONS.revisor.canReview).toBe(true);
    expect(ROLE_PERMISSIONS.webmaster.canManageUsers).toBe(true);
    expect(Object.keys(ROLE_PERMISSIONS)).toEqual(['escritor', 'revisor', 'webmaster']);
  });

  it('expõe a máquina de estados editorial', () => {
    expect(EditorialStatusSchema.options).toEqual([
      'draft',
      'in_review',
      'changes_requested',
      'pr_open',
      'published',
      'archived',
    ]);
  });

  it('deriva as ações disponíveis para o autor escritor no próprio rascunho', () => {
    const actions = getAvailableDraftActions(
      { id: 'u1', role: 'escritor' },
      { targetType: 'textos', status: 'draft', authorId: 'u1', deletedAt: null },
    );
    expect(actions.canEdit).toBe(true);
    expect(actions.canSubmitForReview).toBe(true);
    expect(actions.canApprove).toBe(false);
  });

  it('bloqueia rascunhos de Webmaster para não-webmasters', () => {
    const actions = getAvailableDraftActions(
      { id: 'u1', role: 'escritor' },
      { targetType: 'header', status: 'draft', authorId: 'u1', deletedAt: null },
    );
    expect(actions.canEdit).toBe(false);
    expect(actions.canDelete).toBe(false);
  });

  it('valida UserSchema e normaliza e-mail de entrada', () => {
    const user = UserSchema.safeParse({
      id: 'u1',
      email: 'editor@estudemarxismo.org',
      name: 'Editor',
      role: 'revisor',
      active: true,
      createdAt: '2026-12-16T00:00:00.000Z',
      updatedAt: '2026-12-16T00:00:00.000Z',
    });
    expect(user.success).toBe(true);

    const input = CreateUserInputSchema.parse({
      email: '  Editor@EstudeMarxismo.ORG ',
      name: '  Editor  ',
      role: 'escritor',
    });
    expect(input.email).toBe('editor@estudemarxismo.org');
    expect(input.name).toBe('Editor');
    expect(input.active).toBe(true);
  });

  it('exige slug válido e título com ao menos 2 caracteres em CreateDraftInputSchema', () => {
    expect(
      CreateDraftInputSchema.safeParse({ targetType: 'textos', slug: 'Slug Inválido', title: 'Ok' })
        .success,
    ).toBe(false);

    const valid = CreateDraftInputSchema.parse({
      targetType: 'textos',
      slug: 'manifesto-comunista',
      title: 'Manifesto Comunista',
    });
    expect(valid.payload).toEqual({});
    expect(valid.bodyMdx).toBe('');
  });

  it('valida um Draft completo (payload e prUrl)', () => {
    const draft = DraftSchema.safeParse({
      id: 'd1',
      targetType: 'textos',
      slug: 'manifesto-comunista',
      title: 'Manifesto Comunista',
      payload: {},
      bodyMdx: '',
      status: 'in_review',
      authorId: 'u1',
      reviewerId: null,
      prNumber: 42,
      prUrl: 'https://github.com/estudemarxismo/site/pull/42',
      createdAt: '2026-12-16T00:00:00.000Z',
      updatedAt: '2026-12-16T00:00:00.000Z',
    });
    expect(draft.success).toBe(true);
  });

  it('aceita os campos de auditoria da revisão de direitos autorais (Issue #52)', () => {
    // Revisado: id + nome do revisor + data.
    const reviewed = DraftSchema.safeParse({
      id: 'd1',
      targetType: 'textos',
      slug: 'manifesto-comunista',
      title: 'Manifesto Comunista',
      payload: {},
      bodyMdx: '',
      status: 'published',
      authorId: 'u1',
      reviewerId: null,
      copyrightReviewedBy: 'u9',
      copyrightReviewedByName: 'Revisor',
      copyrightReviewedAt: '2026-12-19T10:00:00.000Z',
      prNumber: null,
      prUrl: null,
      createdAt: '2026-12-16T00:00:00.000Z',
      updatedAt: '2026-12-16T00:00:00.000Z',
    });
    expect(reviewed.success).toBe(true);
    if (reviewed.success) {
      expect(reviewed.data.copyrightReviewedBy).toBe('u9');
      expect(reviewed.data.copyrightReviewedByName).toBe('Revisor');
      expect(reviewed.data.copyrightReviewedAt).toBe('2026-12-19T10:00:00.000Z');
    }

    // Não revisado: `null` explícito é aceito (o backend sempre emite a chave).
    const nulled = DraftSchema.safeParse({
      id: 'd2',
      targetType: 'textos',
      slug: 'outro',
      title: 'Outro',
      payload: {},
      bodyMdx: '',
      status: 'draft',
      authorId: 'u1',
      reviewerId: null,
      copyrightReviewedBy: null,
      copyrightReviewedByName: null,
      copyrightReviewedAt: null,
      prNumber: null,
      prUrl: null,
      createdAt: '2026-12-16T00:00:00.000Z',
      updatedAt: '2026-12-16T00:00:00.000Z',
    });
    expect(nulled.success).toBe(true);
    if (nulled.success) {
      expect(nulled.data.copyrightReviewedBy).toBeNull();
      expect(nulled.data.copyrightReviewedByName).toBeNull();
      expect(nulled.data.copyrightReviewedAt).toBeNull();
    }

    // Retrocompatível: os campos são opcionais (Drafts antigos sem o trio seguem válidos).
    const legacy = DraftSchema.safeParse({
      id: 'd3',
      targetType: 'textos',
      slug: 'legado',
      title: 'Legado',
      payload: {},
      bodyMdx: '',
      status: 'draft',
      authorId: 'u1',
      reviewerId: null,
      prNumber: null,
      prUrl: null,
      createdAt: '2026-12-16T00:00:00.000Z',
      updatedAt: '2026-12-16T00:00:00.000Z',
    });
    expect(legacy.success).toBe(true);
  });
});

describe('@estudemarxismo/shared — contrato do publish (ADR-0010a)', () => {
  it('exige `expectedVersion` (inteiro positivo) no corpo do publish', () => {
    const valid = PublishDraftInputSchema.safeParse({ expectedVersion: 1 });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.expectedVersion).toBe(1);
    }

    // Campo obrigatório: ausente/`undefined` não passa (diferente do save, onde é opcional).
    expect(PublishDraftInputSchema.safeParse({}).success).toBe(false);
    expect(PublishDraftInputSchema.safeParse(undefined).success).toBe(false);
    expect(PublishDraftInputSchema.safeParse(null).success).toBe(false);
    expect(PublishDraftInputSchema.safeParse({ expectedVersion: undefined }).success).toBe(false);
  });

  it('rejeita versões não-inteiras, zero, negativas e strings (CAS não aceita coerção)', () => {
    for (const invalid of [0, -1, 1.5, '1', '1', true, [], {}]) {
      expect(PublishDraftInputSchema.safeParse({ expectedVersion: invalid }).success).toBe(false);
    }
  });

  it('ignora campos extras do corpo (só `expectedVersion` é contrato do publish)', () => {
    const parsed = PublishDraftInputSchema.safeParse({
      expectedVersion: 7,
      force: true,
      comment: 'publicar mesmo assim',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({ expectedVersion: 7 });
    }
  });
});

describe('@estudemarxismo/shared — revisão editorial: comentários, diff e CI (Issue #15)', () => {
  it('aceita comentário com thread (parentCommentId) e estado de resolução (aditivo)', () => {
    const open = ReviewCommentSchema.safeParse({
      id: 'c-1',
      draftId: 'rev-1',
      authorId: 'u-1',
      body: 'Ajustar a nota de rodapé.',
      createdAt: '2026-12-19T00:00:00.000Z',
    });
    expect(open.success).toBe(true);

    const resolved = ReviewCommentSchema.safeParse({
      id: 'c-2',
      draftId: 'rev-1',
      authorId: 'u-2',
      authorName: 'Revisor',
      parentCommentId: 'c-1',
      fieldPath: 'bodyMdx',
      body: 'Resolvido.',
      createdAt: '2026-12-19T00:00:00.000Z',
      resolvedAt: '2026-12-19T01:00:00.000Z',
      resolvedBy: 'u-2',
      resolvedByName: 'Revisor',
    });
    expect(resolved.success).toBe(true);
    if (resolved.success) {
      expect(resolved.data.parentCommentId).toBe('c-1');
      expect(resolved.data.fieldPath).toBe('bodyMdx');
      expect(resolved.data.resolvedByName).toBe('Revisor');
    }
  });

  it('expõe prStatus/ciStatus no DraftSchema como campos opcionais/nullable', () => {
    const base = DraftSchema.safeParse({
      id: 'rev-1',
      targetType: 'textos',
      slug: 'manifesto',
      title: 'Manifesto',
      payload: {},
      bodyMdx: '',
      status: 'pr_open',
      authorId: 'u-1',
      reviewerId: null,
      prNumber: 42,
      prUrl: 'https://github.com/estudemarxismo/site/pull/42',
      prStatus: 'open',
      ciStatus: 'in_progress',
      createdAt: '2026-12-19T00:00:00.000Z',
      updatedAt: '2026-12-19T00:00:00.000Z',
    });
    expect(base.success).toBe(true);
    if (base.success) {
      expect(base.data.ciStatus).toBe('in_progress');
      expect(base.data.prStatus).toBe('open');
    }

    // Sem os campos (consumidores legados) continua válido.
    const legacy = DraftSchema.safeParse({
      id: 'rev-2',
      targetType: 'textos',
      slug: 'manifesto',
      title: 'Manifesto',
      payload: {},
      bodyMdx: '',
      status: 'draft',
      authorId: 'u-1',
      reviewerId: null,
      prNumber: null,
      prUrl: null,
      createdAt: '2026-12-19T00:00:00.000Z',
      updatedAt: '2026-12-19T00:00:00.000Z',
    });
    expect(legacy.success).toBe(true);
  });

  it('CreateReviewCommentInputSchema aceita parentCommentId/fieldPath opcionais', () => {
    const minimal = CreateReviewCommentInputSchema.safeParse({ body: 'ok' });
    expect(minimal.success).toBe(true);

    const reply = CreateReviewCommentInputSchema.safeParse({
      body: 'resposta',
      parentCommentId: 'c-1',
      fieldPath: 'payload.ano',
    });
    expect(reply.success).toBe(true);
    if (reply.success) {
      expect(reply.data.parentCommentId).toBe('c-1');
      expect(reply.data.fieldPath).toBe('payload.ano');
    }

    expect(CreateReviewCommentInputSchema.safeParse({ body: '' }).success).toBe(false);
  });

  it('DraftDiffSchema valida o diff campo-a-campo + texto', () => {
    const parsed = DraftDiffSchema.safeParse({
      draftId: 'rev-2',
      baseRevisionId: 'rev-1',
      hasBase: true,
      fields: [
        { field: 'title', label: 'Título', before: 'Antigo', after: 'Novo', changed: true },
      ],
      lines: [
        { type: 'unchanged', beforeLine: 1, afterLine: 1, text: '## Intro' },
        { type: 'removed', beforeLine: 2, afterLine: null, text: 'linha velha' },
        { type: 'added', beforeLine: null, afterLine: 2, text: 'linha nova' },
      ],
      summary: { fieldsChanged: 1, linesAdded: 1, linesRemoved: 1 },
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.fields[0].changed).toBe(true);
      expect(parsed.data.lines.map((l) => l.type)).toEqual(['unchanged', 'removed', 'added']);
    }

    // `type` de linha é restrito ao enum.
    expect(
      DraftDiffSchema.safeParse({
        draftId: 'x',
        baseRevisionId: null,
        hasBase: false,
        fields: [],
        lines: [{ type: 'changed', beforeLine: 1, afterLine: 1, text: 'x' }],
        summary: { fieldsChanged: 0, linesAdded: 0, linesRemoved: 0 },
      }).success,
    ).toBe(false);
  });
});
