import { describe, expect, it } from 'vitest';
import {
  CreateDraftInputSchema,
  CreateUserInputSchema,
  DraftSchema,
  EditorialStatusSchema,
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
});
