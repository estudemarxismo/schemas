import { z } from 'zod';

import {
  ContentTypeSchema,
  DraftTargetTypeSchema,
  EditorialStatusSchema,
  UserRoleSchema,
} from './roles.js';

/* -------------------------------------------------------------------------- */
/* Saúde e autenticação                                                        */
/* -------------------------------------------------------------------------- */

export const ApiHealthSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('estudemarxismo-cms'),
  version: z.string(),
  timestamp: z.string(),
});
export type ApiHealth = z.infer<typeof ApiHealthSchema>;

export const UserSchema = z.object({
  id: z.string(),
  email: z.email(),
  name: z.string().min(1),
  role: UserRoleSchema,
  active: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type User = z.infer<typeof UserSchema>;

export const CreateUserInputSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Informe um e-mail válido.')),
  name: z.string().trim().min(2, 'O nome deve ter pelo menos 2 caracteres.').max(120),
  role: UserRoleSchema,
  active: z.boolean().optional().default(true),
});
export type CreateUserInput = z.infer<typeof CreateUserInputSchema>;

export const UpdateUserInputSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    role: UserRoleSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  });
export type UpdateUserInput = z.infer<typeof UpdateUserInputSchema>;

export const MeResponseSchema = z.object({
  user: UserSchema,
  permissions: z.object({
    canWriteDrafts: z.boolean(),
    canReview: z.boolean(),
    canPublish: z.boolean(),
    canManageWebmaster: z.boolean(),
    canManageUsers: z.boolean(),
  }),
});
export type MeResponse = z.infer<typeof MeResponseSchema>;

export const AuthModeSchema = z.enum(['cloudflare', 'development']);
export type AuthMode = z.infer<typeof AuthModeSchema>;

export interface DevAuthUserOption {
  id: string;
  email: string;
  name: string;
  role: z.infer<typeof UserRoleSchema>;
}

export interface AuthConfigResponse {
  mode: AuthMode;
  logoutUrl: string;
  devUsers?: DevAuthUserOption[];
}

/* -------------------------------------------------------------------------- */
/* Rascunhos e revisão                                                         */
/* -------------------------------------------------------------------------- */

const SlugSchema = z
  .string()
  .trim()
  .min(1, 'O slug é obrigatório.')
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use apenas letras minúsculas, números e hífens no slug.');

export const ReviewCommentSchema = z.object({
  id: z.string(),
  draftId: z.string(),
  authorId: z.string(),
  authorName: z.string().optional(),
  body: z.string().min(1),
  /**
   * Comentário-pai na thread (respostas), quando houver (Issue #15). `null`/ausente
   * em comentários-raiz. Aditivo e opcional para não quebrar consumidores pinados.
   */
  parentCommentId: z.string().nullable().optional(),
  /**
   * Campo do rascunho ao qual o comentário está ancorado (ex.: `bodyMdx`,
   * `payload.ano`), quando houver (Issue #15).
   */
  fieldPath: z.string().nullable().optional(),
  createdAt: z.string(),
  /** Data ISO em que o comentário foi resolvido (Issue #15); `null`/ausente enquanto aberto. */
  resolvedAt: z.string().nullable().optional(),
  /** `users.id` de quem resolveu o comentário (Issue #15); `null`/ausente enquanto aberto. */
  resolvedBy: z.string().nullable().optional(),
  /** Nome de quem resolveu (`users.name`, resolvido; Issue #15); `null`/ausente enquanto aberto. */
  resolvedByName: z.string().nullable().optional(),
});
export type ReviewComment = z.infer<typeof ReviewCommentSchema>;

export const DraftSchema = z.object({
  id: z.string(),
  contentItemId: z.string().nullable().optional(),
  pageId: z.string().nullable().optional(),
  revisionNumber: z.number().int().positive().optional(),
  version: z.number().int().positive().optional(),
  contentTemplateId: z.string().nullable().optional(),
  contentTemplateCode: z.string().nullable().optional(),
  pageTemplateId: z.string().nullable().optional(),
  pageTemplateCode: z.string().nullable().optional(),
  targetType: DraftTargetTypeSchema,
  slug: SlugSchema,
  title: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  bodyMdx: z.string(),
  status: EditorialStatusSchema,
  authorId: z.string(),
  authorName: z.string().nullable().optional(),
  lastEditorId: z.string().nullable().optional(),
  lastEditorName: z.string().nullable().optional(),
  lastEditedAt: z.string().nullable().optional(),
  reviewerId: z.string().nullable(),
  reviewerName: z.string().nullable().optional(),
  lastReviewedAt: z.string().nullable().optional(),
  /**
   * Responsável pela revisão de direitos autorais (`users.id`, Issue #52) —
   * `null` enquanto o conteúdo não foi revisado. Aditivo e opcional para não
   * quebrar o contrato de consumidores já pinados.
   */
  copyrightReviewedBy: z.string().nullable().optional(),
  /**
   * Nome do responsável pela revisão de direitos autorais (resolvido de
   * `users.name`, Issue #52) — `null`/ausente quando não revisado.
   */
  copyrightReviewedByName: z.string().nullable().optional(),
  /** Data ISO da revisão de direitos autorais (Issue #52) — `null`/ausente quando não revisado. */
  copyrightReviewedAt: z.string().nullable().optional(),
  /**
   * Estado do Pull Request no GitHub do rascunho publicado como PR (Issue #15):
   * `open` | `merged` | `closed`. `null`/ausente enquanto não houver PR.
   */
  prStatus: z.string().nullable().optional(),
  /**
   * Status do CI do Pull Request (Issue #15): `unknown` | `queued` | `in_progress`
   * | `success` | `failure`. `null`/ausente enquanto não houver PR.
   */
  ciStatus: z.string().nullable().optional(),
  prNumber: z.number().int().positive().nullable(),
  prUrl: z.url().nullable(),
  latestReviewComment: ReviewCommentSchema.nullable().optional(),
  deletedAt: z.string().nullable().optional(),
  deletedBy: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Draft = z.infer<typeof DraftSchema>;

export type DraftHistoryEventKind =
  | 'created'
  | 'edited'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'archived'
  | 'restored'
  | 'deleted'
  | 'restored_deleted'
  | 'pr_opened'
  | 'pr_merged'
  | 'comment'
  | 'other';

export interface DraftHistoryEvent {
  id: string;
  kind: DraftHistoryEventKind;
  action: string;
  label: string;
  actorId: string | null;
  /**
   * Nome do ator para exibição (`users.name`). Quando o ator não resolve para um
   * usuário — conta removida/inativa, `LEFT JOIN users` vazio — cai no `actorId`.
   * **Nunca** é derivado de um e-mail que o leitor não tem direito de ver (R12 da
   * spec `autenticacao-e-rbac`, do `estudemarxismo/cms`).
   */
  actorName: string;
  /**
   * E-mail do ator. Vazio (`''`) quando o leitor não tem direito à PII de
   * colegas: hoje só o `webmaster` recebe o valor; `revisor`/`escritor` recebem
   * `''` com `actorName` preservado (R12 da spec `autenticacao-e-rbac`, do
   * `estudemarxismo/cms` — `resolveHistoryActor`). Também vem `''` quando o
   * ator não resolve para um usuário.
   *
   * A chave **sempre** existe — não é omitida nem `null`: trate `''` como
   * "indisponível para este leitor", nunca como dado corrompido. A linha do
   * tempo continua completa: `kind`, `action`, `label`, `actorName` e
   * `createdAt` não dependem deste campo.
   */
  actorEmail: string;
  comment?: string | null;
  fromStatus?: z.infer<typeof EditorialStatusSchema> | null;
  toStatus?: z.infer<typeof EditorialStatusSchema> | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export const CreateDraftInputSchema = z.object({
  targetType: DraftTargetTypeSchema,
  slug: SlugSchema,
  title: z.string().trim().min(2, 'O título deve ter pelo menos 2 caracteres.').max(200),
  payload: z.record(z.string(), z.unknown()).default({}),
  bodyMdx: z.string().default(''),
  templateCode: z.string().trim().min(1).max(80).optional(),
});
export type CreateDraftInput = z.infer<typeof CreateDraftInputSchema>;

export const UpdateDraftInputSchema = z
  .object({
    slug: SlugSchema.optional(),
    title: z.string().trim().min(2).max(200).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
    bodyMdx: z.string().optional(),
    templateCode: z.string().trim().min(1).max(80).nullable().optional(),
    expectedVersion: z.number().int().positive().optional(),
  })
  .refine((data) => Object.keys(data).some((k) => k !== 'expectedVersion'), {
    message: 'Informe ao menos um campo para atualizar.',
  });
export type UpdateDraftInput = z.infer<typeof UpdateDraftInputSchema>;

/**
 * Corpo de `POST /api/drafts/:id/publish` — **concorrência otimista por revisão**
 * (ADR-0010 *"Concorrência na publicação"*, parte **a**, `estudemarxismo/cms`).
 *
 * `expectedVersion` é a versão da revisão que o cliente carregou (`Draft.version`) e é
 * **obrigatória**: o servidor compara com a versão atual da revisão e responde
 * **409 `STALE_DRAFT`** com `{ currentVersion, lastEditedBy, lastEditedAt }` quando a
 * aba está desatualizada (a branch editorial **não** é sobrescrita com conteúdo velho).
 * Sem o campo a rota responde **400 `VALIDATION_ERROR`**.
 *
 * O campo é o **mesmo primitivo** do CAS do save (`UpdateDraftInputSchema.expectedVersion`);
 * a diferença é que aqui ele não é opcional — publicar é a operação em que uma revisão
 * obsoleta causa dano no repositório do site.
 */
export const PublishDraftInputSchema = z.object({
  expectedVersion: z.number().int().positive(),
});
export type PublishDraftInput = z.infer<typeof PublishDraftInputSchema>;

export const TransitionDraftStatusInputSchema = z.object({
  status: EditorialStatusSchema,
  comment: z.string().trim().max(2000).optional(),
  prNumber: z.number().int().positive().optional(),
  prUrl: z.url().optional(),
});
export type TransitionDraftStatusInput = z.infer<typeof TransitionDraftStatusInputSchema>;

export const CreateReviewCommentInputSchema = z.object({
  body: z.string().trim().min(1, 'O comentário não pode ser vazio.').max(4000),
  /**
   * Comentário-pai na thread, quando este comentário é uma **resposta** (Issue #15).
   * O servidor valida que o pai pertence ao mesmo rascunho.
   */
  parentCommentId: z.string().optional(),
  /** Campo do rascunho ao qual o comentário está ancorado (Issue #15), quando houver. */
  fieldPath: z.string().trim().min(1).max(200).optional(),
});
export type CreateReviewCommentInput = z.infer<typeof CreateReviewCommentInputSchema>;

/* -------------------------------------------------------------------------- */
/* Revisão editorial — diff rascunho × versão publicada (Issue #15)            */
/* -------------------------------------------------------------------------- */

/**
 * Um campo comparado no diff rascunho × versão publicada (`main`), Issue #15.
 *
 * `before` é o valor na versão publicada (`null` quando não há base) e `after` o
 * valor no rascunho. `changed` indica se os dois diferem (comparação por valor
 * serializado — objeto/array são comparados estruturalmente).
 */
export const DraftDiffFieldSchema = z.object({
  /** Caminho do campo (ex.: `title`, `bodyMdx`, `payload.ano`). */
  field: z.string(),
  /** Rótulo legível (pt-BR) do campo. */
  label: z.string(),
  /** Valor na versão publicada (`null` quando não há base). */
  before: z.unknown().nullable(),
  /** Valor no rascunho. */
  after: z.unknown().nullable(),
  /** `true` quando o valor mudou entre a base publicada e o rascunho. */
  changed: z.boolean(),
});
export type DraftDiffField = z.infer<typeof DraftDiffFieldSchema>;

/** Uma linha do diff de texto (corpo MDX) do rascunho × versão publicada (Issue #15). */
export const DraftDiffLineSchema = z.object({
  /** `added` (só no rascunho), `removed` (só na base) ou `unchanged`. */
  type: z.enum(['added', 'removed', 'unchanged']),
  /** Número da linha na versão publicada (`null` para linhas adicionadas). */
  beforeLine: z.number().int().nullable(),
  /** Número da linha no rascunho (`null` para linhas removidas). */
  afterLine: z.number().int().nullable(),
  /** Conteúdo da linha. */
  text: z.string(),
});
export type DraftDiffLine = z.infer<typeof DraftDiffLineSchema>;

/**
 * Resultado do diff rascunho × versão publicada (`main`) — Issue #15.
 *
 * `hasBase=false` quando o conteúdo ainda não tem versão publicada (diff só de
 * adições). `fields` é o diff campo-a-campo e `lines` o diff de texto (por linha
 * do corpo MDX).
 */
export const DraftDiffSchema = z.object({
  /** Id da revisão (rascunho) comparada. */
  draftId: z.string(),
  /** Id da revisão publicada usada como base (`null` quando não há base). */
  baseRevisionId: z.string().nullable(),
  /** `true` quando há uma versão publicada para comparar. */
  hasBase: z.boolean(),
  /** Diff campo-a-campo. */
  fields: z.array(DraftDiffFieldSchema),
  /** Diff de texto (por linha do corpo MDX). */
  lines: z.array(DraftDiffLineSchema),
  /** Resumo quantitativo do diff. */
  summary: z.object({
    /** Quantidade de campos alterados. */
    fieldsChanged: z.number().int().nonnegative(),
    /** Quantidade de linhas adicionadas. */
    linesAdded: z.number().int().nonnegative(),
    /** Quantidade de linhas removidas. */
    linesRemoved: z.number().int().nonnegative(),
  }),
});
export type DraftDiff = z.infer<typeof DraftDiffSchema>;

export const AuditLogSchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  actorEmail: z.string(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;

/* -------------------------------------------------------------------------- */
/* Catálogos canônicos, templates & páginas (Fase 2.5 — Modelo 4FN)            */
/* -------------------------------------------------------------------------- */

export const CatalogCategorySchema = z.object({
  id: z.string(),
  slug: SlugSchema,
  code: z.string().min(1).max(16),
  title: z.string().min(2).max(120),
  shortTitle: z.string().min(2).max(60),
  cssToken: z.string().min(2).max(40),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  description: z.string().min(4).max(500),
  position: z.number().int().nonnegative(),
  deletedAt: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CatalogCategory = z.infer<typeof CatalogCategorySchema>;

export const CreateCategoryInputSchema = z.object({
  slug: SlugSchema,
  code: z.string().trim().min(1).max(16),
  title: z.string().trim().min(2).max(120),
  shortTitle: z.string().trim().min(2).max(60),
  cssToken: SlugSchema,
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use cor hexadecimal (#RRGGBB).'),
  description: z.string().trim().min(4).max(500),
  position: z.number().int().nonnegative().default(0),
});
export type CreateCategoryInput = z.infer<typeof CreateCategoryInputSchema>;

export const UpdateCategoryInputSchema = CreateCategoryInputSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Informe ao menos um campo para atualizar.' },
);

export const CatalogAuthorSchema = z.object({
  id: z.string(),
  slug: SlugSchema,
  name: z.string().min(2).max(160),
  bioSummary: z.string().nullable().optional(),
  birthYear: z.number().int().min(1500).max(2100).nullable().optional(),
  deathYear: z.number().int().min(1500).max(2100).nullable().optional(),
  profileContentItemId: z.string().nullable().optional(),
  deletedAt: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CatalogAuthor = z.infer<typeof CatalogAuthorSchema>;

export const CreateAuthorInputSchema = z.object({
  slug: SlugSchema,
  name: z.string().trim().min(2).max(160),
  bioSummary: z.string().trim().max(1000).nullable().optional(),
  birthYear: z.number().int().min(1500).max(2100).nullable().optional(),
  deathYear: z.number().int().min(1500).max(2100).nullable().optional(),
  profileContentItemId: z.string().nullable().optional(),
});
export type CreateAuthorInput = z.infer<typeof CreateAuthorInputSchema>;

export const UpdateAuthorInputSchema = CreateAuthorInputSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Informe ao menos um campo para atualizar.' },
);

export const PAGE_BLOCK_KINDS = [
  'rich_text',
  'cta',
  'card_grid',
  'media',
  'embed',
  'faq_embed',
] as const;
export type PageBlockKind = (typeof PAGE_BLOCK_KINDS)[number];
export const PageBlockKindSchema = z.enum(PAGE_BLOCK_KINDS);

export const ContentTemplateSchema = z.object({
  id: z.string(),
  code: SlugSchema,
  contentType: ContentTypeSchema,
  name: z.string().min(2).max(120),
  description: z.string(),
  astroComponentKey: z.string().min(2).max(120),
  previewThumbnailMediaId: z.string().nullable().optional(),
  optionsSchema: z.record(z.string(), z.unknown()).nullable().optional(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ContentTemplate = z.infer<typeof ContentTemplateSchema>;

export const PageTemplateSlotSchema = z.object({
  id: z.string(),
  pageTemplateId: z.string(),
  slotKey: z.string().min(1).max(60),
  label: z.string().min(1).max(120),
  allowedBlockKind: PageBlockKindSchema,
  isRequired: z.boolean(),
  maxBlocks: z.number().int().positive().nullable(),
  position: z.number().int().nonnegative(),
});
export type PageTemplateSlot = z.infer<typeof PageTemplateSlotSchema>;

export const PageTemplateSchema = z.object({
  id: z.string(),
  code: SlugSchema,
  name: z.string().min(2).max(120),
  description: z.string(),
  astroComponentKey: z.string().min(2).max(120),
  previewThumbnailMediaId: z.string().nullable().optional(),
  optionsSchema: z.record(z.string(), z.unknown()).nullable().optional(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  slots: z.array(PageTemplateSlotSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PageTemplate = z.infer<typeof PageTemplateSchema>;

export const PageRevisionBlockInputSchema = z.object({
  templateSlotId: z.string().nullable().optional(),
  slotKey: z.string().trim().min(1).max(60).optional(),
  blockKind: PageBlockKindSchema,
  title: z.string().trim().max(200).nullable().optional(),
  bodyMdx: z.string().default(''),
  mediaAssetId: z.string().nullable().optional(),
  ctaLabel: z.string().trim().max(120).nullable().optional(),
  ctaHref: z.string().trim().max(500).nullable().optional(),
  config: z.record(z.string(), z.unknown()).nullable().optional(),
  position: z.number().int().nonnegative().default(0),
  isVisible: z.boolean().default(true),
});
export type PageRevisionBlockInput = z.infer<typeof PageRevisionBlockInputSchema>;

const RoutePathSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(
    /^\/[a-z0-9/_-]*\/?$/,
    'A rota deve começar com "/" e usar apenas letras minúsculas, números, "/", "-" ou "_".',
  );

export const CreatePageInputSchema = z.object({
  slug: SlugSchema,
  routePath: RoutePathSchema,
  languageCode: z.enum(['pt-br', 'es', 'en']).default('pt-br'),
  parentPageId: z.string().nullable().optional(),
  isSystemPage: z.boolean().default(false),
  pageTemplateCode: SlugSchema.optional(),
  pageTemplateId: z.string().optional(),
  title: z.string().trim().min(2).max(200),
  subtitle: z.string().trim().max(400).nullable().optional(),
  bodyMdx: z.string().default(''),
  metaTitle: z.string().trim().max(160).nullable().optional(),
  metaDescription: z.string().trim().max(320).nullable().optional(),
  ogImageMediaId: z.string().nullable().optional(),
  noindex: z.boolean().default(false),
  templateOptions: z.record(z.string(), z.unknown()).nullable().optional(),
  blocks: z.array(PageRevisionBlockInputSchema).default([]),
});
export type CreatePageInput = z.infer<typeof CreatePageInputSchema>;

export const UpdatePageInputSchema = z
  .object({
    slug: SlugSchema.optional(),
    routePath: RoutePathSchema.optional(),
    parentPageId: z.string().nullable().optional(),
    pageTemplateCode: SlugSchema.optional(),
    pageTemplateId: z.string().optional(),
    title: z.string().trim().min(2).max(200).optional(),
    subtitle: z.string().trim().max(400).nullable().optional(),
    bodyMdx: z.string().optional(),
    metaTitle: z.string().trim().max(160).nullable().optional(),
    metaDescription: z.string().trim().max(320).nullable().optional(),
    ogImageMediaId: z.string().nullable().optional(),
    noindex: z.boolean().optional(),
    templateOptions: z.record(z.string(), z.unknown()).nullable().optional(),
    blocks: z.array(PageRevisionBlockInputSchema).optional(),
    expectedVersion: z.number().int().positive().optional(),
  })
  .refine((data) => Object.keys(data).some((k) => k !== 'expectedVersion'), {
    message: 'Informe ao menos um campo para atualizar.',
  });
export type UpdatePageInput = z.infer<typeof UpdatePageInputSchema>;
