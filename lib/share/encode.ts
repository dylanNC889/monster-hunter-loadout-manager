import { ARMOR_SLOTS, type Selection } from '../domain/types';

// Encode a build into a compact, URL-safe token so it can be shared/bookmarked
// with no backend. The token is base64url(JSON(selection)).

function toBase64Url(input: string): string {
  const b64 =
    typeof btoa !== 'undefined'
      ? btoa(unescape(encodeURIComponent(input)))
      : Buffer.from(input, 'utf-8').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): string {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  return typeof atob !== 'undefined'
    ? decodeURIComponent(escape(atob(b64)))
    : Buffer.from(b64, 'base64').toString('utf-8');
}

export interface SharedBuild {
  titleId: string;
  selection: Selection;
}

/** Encode a build (its title + selection) into a URL-safe token. */
export function encodeBuild(titleId: string, selection: Selection): string {
  return toBase64Url(JSON.stringify({ t: titleId, s: selection }));
}

/** Decode a build token back into { titleId, selection }, or null if malformed. */
export function decodeBuild(token: string): SharedBuild | null {
  try {
    const obj: unknown = JSON.parse(fromBase64Url(token));
    if (obj && typeof obj === 'object') {
      const o = obj as Record<string, unknown>;
      if (typeof o.t === 'string' && isSelection(o.s)) {
        return { titleId: o.t, selection: o.s };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function isSelection(value: unknown): value is Selection {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  if (!('weapon' in v) || !('armor' in v) || !('charm' in v)) return false;
  if (v.armor === null || typeof v.armor !== 'object') return false;
  // armor keys, if present, must be known slots
  for (const key of Object.keys(v.armor as object)) {
    if (!ARMOR_SLOTS.includes(key as (typeof ARMOR_SLOTS)[number])) return false;
  }
  return true;
}
