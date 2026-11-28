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
/** Accounts. Passwords compared as SHA-256 hashes so plain values are not kept in the bundle.
 *  Each account belongs to exactly one tenant; the tenant is derived server-side from the signed user. */
export type Tenant = 'links' | 'bajaj';
const ACCOUNTS: Record<string, { sha: string; tenant: Tenant }> = {
  nakul: { sha: 'caa95b50f05c26a3461fae070debddcf906221617fc19c0c46563e993b1d7bab', tenant: 'links' },
  nakul1: { sha: '0b7f384f955d9ba407b9579b9ae49401d24ddac3c58342d66cc1aa7cf493fa8e', tenant: 'bajaj' },
};
export const tenantOf = (user: string | null | undefined): Tenant | null => (user && ACCOUNTS[user]?.tenant) || null;
/** returns the canonical username on success, else null */
export async function checkCredentials(u: string, p: string): Promise<string | null> {
  const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(p)))).map(b => b.toString(16).padStart(2, '0')).join('');
  const user = u.trim().toLowerCase(), a = ACCOUNTS[user];
  return a && a.sha === h ? user : null;
}
