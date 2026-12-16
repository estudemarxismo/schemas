import { z } from 'zod';

import type { Draft, User } from './api-contracts.js';

/* -------------------------------------------------------------------------- */
/* Papéis editoriais e administrativos (RBAC)                                  */
/* -------------------------------------------------------------------------- */

export const USER_ROLES = ['escritor', 'revisor', 'webmaster'] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const UserRoleSchema = z.enum(USER_ROLES);

/* -------------------------------------------------------------------------- */
/* Enums editoriais e de alvo de rascunho                                      */
/* -------------------------------------------------------------------------- */

export const EDITORIAL_STATUSES = [
  'draft',
  'in_review',
  'changes_requested',
  'pr_open',
  'published',
  'archived',
] as const;
export type EditorialStatus = (typeof EDITORIAL_STATUSES)[number];
export const EditorialStatusSchema = z.enum(EDITORIAL_STATUSES);

export const CONTENT_TYPES = [
  'textos',
  'analises',
  'glossario',
  'trilhas',
  'timeline',
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];
export const ContentTypeSchema = z.enum(CONTENT_TYPES);

export const WEBMASTER_AREAS = [
  'header',
  'footer',
  'navigation',
  'categories',
  'faq',
] as const;
export type WebmasterArea = (typeof WEBMASTER_AREAS)[number];
export const WebmasterAreaSchema = z.enum(WEBMASTER_AREAS);

export const DRAFT_TARGET_TYPES = [...CONTENT_TYPES, ...WEBMASTER_AREAS] as const;
export type DraftTargetType = (typeof DRAFT_TARGET_TYPES)[number];
export const DraftTargetTypeSchema = z.enum(DRAFT_TARGET_TYPES);

export function isWebmasterTarget(targetType: DraftTargetType): targetType is WebmasterArea {
  return (WEBMASTER_AREAS as readonly string[]).includes(targetType);
}

/* -------------------------------------------------------------------------- */
/* Categorias canônicas (paleta do CMS — distinta da apresentação do site)     */
/* -------------------------------------------------------------------------- */

export const CATEGORIES = [
  'materialismo-historico',
  'economia-politica',
  'filosofia-dialetica',
  'historia-movimentos',
  'teoria-critica',
  'questao-nacional-colonial',
] as const;
export type CategoryId = (typeof CATEGORIES)[number];
export const CategorySchema = z.enum(CATEGORIES);

export const CATEGORY_META: Record<CategoryId, { label: string; color: string }> = {
  'materialismo-historico': { label: 'Materialismo Histórico', color: '#8E1B2B' },
  'economia-politica': { label: 'Economia Política', color: '#1B4D8E' },
  'filosofia-dialetica': { label: 'Filosofia & Dialética', color: '#B37A00' },
  'historia-movimentos': { label: 'História & Movimentos', color: '#1F6A4A' },
  'teoria-critica': { label: 'Teoria Crítica', color: '#5A3278' },
  'questao-nacional-colonial': { label: 'Questão Nacional & Colonial', color: '#A34317' },
};

/* -------------------------------------------------------------------------- */
/* Permissões por papel (RBAC) e máquina de estados de rascunho                */
/* -------------------------------------------------------------------------- */

export interface RolePermissions {
  canWriteDrafts: boolean;
  canReview: boolean;
  canPublish: boolean;
  canManageWebmaster: boolean;
  canManageUsers: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  escritor: {
    canWriteDrafts: true,
    canReview: false,
    canPublish: false,
    canManageWebmaster: false,
    canManageUsers: false,
  },
  revisor: {
    canWriteDrafts: true,
    canReview: true,
    canPublish: true,
    canManageWebmaster: false,
    canManageUsers: false,
  },
  webmaster: {
    canWriteDrafts: true,
    canReview: true,
    canPublish: true,
    canManageWebmaster: true,
    canManageUsers: true,
  },
};

export interface AvailableDraftActions {
  canEdit: boolean;
  canSubmitForReview: boolean;
  canApprove: boolean;
  canRequestChanges: boolean;
  canArchive: boolean;
  canRestore: boolean;
  canDelete: boolean;
  canRestoreDeleted: boolean;
}

export function getAvailableDraftActions(
  user: Pick<User, 'id' | 'role'>,
  draft: Pick<Draft, 'targetType' | 'status' | 'authorId' | 'deletedAt'>,
): AvailableDraftActions {
  if (isWebmasterTarget(draft.targetType) && user.role !== 'webmaster') {
    return {
      canEdit: false,
      canSubmitForReview: false,
      canApprove: false,
      canRequestChanges: false,
      canArchive: false,
      canRestore: false,
      canDelete: false,
      canRestoreDeleted: false,
    };
  }

  const isOwner = draft.authorId === user.id;

  if (draft.deletedAt) {
    return {
      canEdit: false,
      canSubmitForReview: false,
      canApprove: false,
      canRequestChanges: false,
      canArchive: false,
      canRestore: false,
      canDelete: false,
      canRestoreDeleted: user.role === 'escritor' ? isOwner : true,
    };
  }

  if (user.role === 'escritor') {
    const editableStatus = draft.status === 'draft' || draft.status === 'changes_requested';
    return {
      canEdit: isOwner && editableStatus,
      canSubmitForReview: isOwner && editableStatus,
      canApprove: false,
      canRequestChanges: false,
      canArchive: isOwner && editableStatus,
      canRestore: isOwner && draft.status === 'archived',
      canDelete: isOwner && (editableStatus || draft.status === 'archived'),
      canRestoreDeleted: false,
    };
  }

  return {
    canEdit: draft.status !== 'archived',
    canSubmitForReview: draft.status === 'draft' || draft.status === 'changes_requested',
    canApprove: draft.status === 'in_review' || draft.status === 'pr_open',
    canRequestChanges: draft.status === 'in_review' || draft.status === 'pr_open',
    canArchive: draft.status !== 'archived',
    canRestore: draft.status === 'archived',
    canDelete:
      draft.status === 'draft' ||
      draft.status === 'changes_requested' ||
      draft.status === 'in_review' ||
      draft.status === 'archived',
    canRestoreDeleted: false,
  };
}
