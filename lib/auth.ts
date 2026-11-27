// Server-side session: HMAC-signed, httpOnly cookie. Works in both the Node and edge (proxy) runtimes.
export const SESSION_COOKIE = 'links_session';
const SECRET = process.env.LINKS_SESSION_SECRET || 'links-local-session-key-change-in-production';
const enc = new TextEncoder();
async function hmac(v: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(v));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function sign(user: string) { const v = `${user}.${Date.now() + 7 * 864e5}`; return `${v}.${await hmac(v)}`; }
export async function verify(token: string | undefined) {
  if (!token) return null; const i = token.lastIndexOf('.'); if (i < 0) return null;
  const v = token.slice(0, i), sig = token.slice(i + 1); if ((await hmac(v)) !== sig) return null;
  const [user, exp] = v.split('.'); return Number(exp) > Date.now() ? user : null;
}
/** Single account. Password compared as a SHA-256 hash so the plain value is not kept in the bundle. */
const USER = 'nakul', PASS_SHA256 = '';
export async function checkCredentials(u: string, p: string) {
  const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(p)))).map(b => b.toString(16).padStart(2, '0')).join('');
  return u.trim().toLowerCase() === USER && h === (PASS_SHA256 || EXPECTED);
}
const EXPECTED = 'caa95b50f05c26a3461fae070debddcf906221617fc19c0c46563e993b1d7bab';
