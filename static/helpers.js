import { WORKSPACE_FILES } from './data.js';

export function formatDateTime() {
  const d = new Date();
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${mo}-${da} ${hh}:${mm}`;
}

export function setSessionCookie(userId) {
  const sid = `sess_${1000 + userId}`;
  try {
    document.cookie = `session_id=${sid}; path=/; SameSite=Lax`;
  } catch {
    // Ignore cookie errors in restricted contexts
  }
  return sid;
}

export function clearSessionCookie() {
  try {
    document.cookie = 'session_id=; path=/; max-age=0; SameSite=Lax';
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

export function readSessionCookie() {
  try {
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const [k, v] = part.trim().split('=');
      if (k === 'session_id' && v) return v;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function createResetCode(user) {
  return `${user.username}-${1000 + user.id}`;
}

/**
 * Resolves document names strictly against the in-memory WORKSPACE_FILES list.
 * No host filesystem access is ever performed.
 */
export function openDocument(inputName) {
  const raw = String(inputName || '').trim().replace(/\\/g, '/');
  if (!raw) {
    return { ok: false, file: null, path: '', message: 'Enter a filename to open.' };
  }

  const parts = `documents/${raw}`.split('/');
  const resolved = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') resolved.pop();
    else resolved.push(part);
  }
  const normalized = resolved.join('/');

  const found = WORKSPACE_FILES.find(
    (f) => f.path === normalized || f.name === raw
  );
  if (!found) {
    return {
      ok: false,
      file: null,
      path: normalized,
      message: `File not found: ${normalized}`,
    };
  }
  return {
    ok: true,
    file: found,
    path: found.path,
    message: null,
  };
}
