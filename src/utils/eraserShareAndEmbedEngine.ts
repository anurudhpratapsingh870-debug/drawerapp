/**
 * Phase 3 Engine — Sharing (`6 linkAccess` modes), Embed Tokens,
 * Document Wikilinks (`+`), `@mentions`, and Live Figure Embeds.
 */

import crypto from 'node:crypto';
import type { LinkAccessMode } from './eraserPhase1Core.ts';

export interface AccessActorContext {
  isAuthenticated: boolean;
  isTeamMember: boolean;
  isSsoVerified: boolean;
  isAdmin: boolean;
}

export interface LinkAccessDecision {
  canView: boolean;
  canEdit: boolean;
  mode: LinkAccessMode;
  reason: string;
}

/**
 * Evaluates all 6 canonical Eraser linkAccess modes strictly.
 */
export function evaluateLinkAccess(
  mode: LinkAccessMode,
  isPrivate: boolean,
  actor: AccessActorContext
): LinkAccessDecision {
  if (actor.isAdmin || actor.isTeamMember) {
    return { canView: true, canEdit: true, mode, reason: 'team-member' };
  }
  if (isPrivate || mode === 'no-link-access') {
    return { canView: false, canEdit: false, mode, reason: 'private-or-no-link-access' };
  }
  switch (mode) {
    case 'publicly-viewable':
      return { canView: true, canEdit: false, mode, reason: 'public-view' };
    case 'publicly-editable':
    case 'anyone-with-link-can-edit':
      return { canView: true, canEdit: true, mode, reason: 'link-edit' };
    case 'sso-readable':
      return actor.isSsoVerified
        ? { canView: true, canEdit: false, mode, reason: 'sso-view' }
        : { canView: false, canEdit: false, mode, reason: 'sso-required' };
    case 'sso-editable':
      return actor.isSsoVerified
        ? { canView: true, canEdit: true, mode, reason: 'sso-edit' }
        : { canView: false, canEdit: false, mode, reason: 'sso-required' };
  }
}

export interface EmbedContentItem {
  type: 'diagram' | 'figure';
  id: string;
}

export interface EmbedTokenPayload {
  fileId: string;
  apiTokenId: string;
  content: EmbedContentItem[]; // max 20
  theme: 'light' | 'dark';
  footer: 'auto' | 'always' | 'never';
  titleLink: boolean;
  exp: number; // epoch ms
}

export function parseExpiresInMs(expiresIn: string | number | undefined): number {
  const defaultMs = 24 * 3600_000; // '1d'
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0) {
    return Math.min(365 * 24 * 3600_000, Math.max(60_000, Math.floor(expiresIn * 1000)));
  }
  if (typeof expiresIn === 'string') {
    const m = expiresIn.trim().match(/^(\d+)\s*([smhd])$/i);
    if (m) {
      const n = Number(m[1]);
      const unit = m[2].toLowerCase();
      const mult = unit === 's' ? 1000 : unit === 'm' ? 60_000 : unit === 'h' ? 3600_000 : 86400_000;
      return Math.min(365 * 86400_000, Math.max(60_000, n * mult));
    }
  }
  return defaultMs;
}

export function signEmbedToken(
  secret: string,
  input: Omit<EmbedTokenPayload, 'exp'> & { expiresIn?: string | number }
): { token: string; expiresAt: string; payload: EmbedTokenPayload } {
  const content = (input.content || []).slice(0, 20);
  const exp = Date.now() + parseExpiresInMs(input.expiresIn);
  const payload: EmbedTokenPayload = {
    fileId: input.fileId,
    apiTokenId: input.apiTokenId,
    content,
    theme: input.theme === 'dark' ? 'dark' : 'light',
    footer: input.footer === 'always' || input.footer === 'never' ? input.footer : 'auto',
    titleLink: Boolean(input.titleLink),
    exp,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return {
    token: `emb_${body}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
    payload,
  };
}

export function verifyEmbedToken(
  secret: string,
  rawToken: string,
  state: {
    revokedApiTokenIds: Set<string>;
    isFilePrivate: boolean;
    isFileArchived: boolean;
    isFileDeleted: boolean;
    isTemplateOrRef?: boolean;
  }
): { ok: true; payload: EmbedTokenPayload } | { ok: false; error: string } {
  if (!rawToken || !rawToken.startsWith('emb_')) {
    return { ok: false, error: 'Invalid embed token format.' };
  }
  const rest = rawToken.slice(4);
  const parts = rest.split('.');
  if (parts.length !== 2) return { ok: false, error: 'Malformed embed token.' };
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, error: 'Embed token signature mismatch.' };
    }
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as EmbedTokenPayload;
    if (!payload.exp || payload.exp < Date.now()) {
      return { ok: false, error: 'Embed token has expired.' };
    }
    if (state.revokedApiTokenIds.has(payload.apiTokenId)) {
      return { ok: false, error: 'Issuing API token has been revoked.' };
    }
    if (state.isFileDeleted || state.isFileArchived || state.isFilePrivate || state.isTemplateOrRef) {
      return { ok: false, error: 'Embed is no longer available for this file state.' };
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, error: 'Corrupt embed token.' };
  }
}

export interface ParsedDocumentLinkRef {
  kind: 'wikilink' | 'mention' | 'figure-embed';
  raw: string;
  target: string;
  mode?: 'expanded' | 'collapsed';
}

/**
 * Extracts `+wikilink`, `@mention`, and figure-embed tokens from Markdown documents.
 */
export function extractDocumentRefs(markdown: string): ParsedDocumentLinkRef[] {
  const refs: ParsedDocumentLinkRef[] = [];
  for (const m of markdown.matchAll(/\[\[figure:([a-zA-Z0-9_-]+)(?:\|(expanded|collapsed))?\]\]/g)) {
    refs.push({
      kind: 'figure-embed',
      raw: m[0],
      target: m[1],
      mode: (m[2] as 'expanded' | 'collapsed') || 'expanded',
    });
  }
  for (const m of markdown.matchAll(/(?:^|\s)\+([a-zA-Z0-9][a-zA-Z0-9_/-]{1,80})/g)) {
    refs.push({ kind: 'wikilink', raw: m[1], target: m[1] });
  }
  for (const m of markdown.matchAll(/(?:^|\s)@([a-zA-Z0-9._-]{2,60})/g)) {
    refs.push({ kind: 'mention', raw: m[1], target: m[1] });
  }
  return refs;
}

export function buildVersionLabel(kind: 'manual' | 'before-ai' | 'auto'): string {
  if (kind === 'before-ai') return 'Before Eraser AI';
  if (kind === 'auto') return `Auto Snapshot · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
  return `Saved Version · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
}
