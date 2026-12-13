import { createHash, timingSafeEqual } from 'node:crypto';
import { useSession, setResponseHeader } from '@tanstack/react-start/server';

export function matchesPasscode(input: string, expected: string) {
  return timingSafeEqual(createHash('sha256').update(input).digest(), createHash('sha256').update(expected).digest());
}
function fingerprint() { return createHash('sha256').update(process.env['SITE_PASSWORD'] ?? '').digest('hex'); }
async function session() {
  const secret = process.env['SESSION_SECRET'];
  if (!secret) throw new Error('Secure access is not configured yet.');
  setResponseHeader('Cache-Control', 'private, no-store');
  return useSession<{ access?: string }>({ password: secret, name: 'iq-access', maxAge: 60 * 60 * 24 * 7, cookie: { httpOnly: true, secure: true, sameSite: 'none', path: '/' } });
}
export async function accessStatus() {
  if (!process.env['SITE_PASSWORD'] || !process.env['SESSION_SECRET']) return { unlocked: false, configured: false };
  const s = await session();
  return { unlocked: s.data.access === fingerprint(), configured: true };
}
export async function unlock(password: string) {
  const expected = process.env['SITE_PASSWORD'];
  if (!expected || !process.env['SESSION_SECRET']) return { ok: false, error: 'The owner needs to finish setting up friend access.' };
  if (!matchesPasscode(password, expected)) return { ok: false, error: 'That passcode is not correct. Please try again.' };
  const s = await session();
  await s.update({ access: fingerprint() });
  return { ok: true, error: '' };
}
export async function lock() { const s = await session(); await s.clear(); return { ok: true }; }
export async function requireAccess() {
  const status = await accessStatus();
  if (!status.unlocked) throw new Error('Unlock friend access before using AI.');
}
