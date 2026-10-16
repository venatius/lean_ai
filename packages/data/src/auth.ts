export function authCode(url: string, redirectTo?: string): string {
  if (!redirectTo) throw new Error('An auth callback redirect must be configured.');
  let callback: URL;
  let expected: URL;
  try { callback = new URL(url); expected = new URL(redirectTo); }
  catch { throw new Error('Invalid sign-in callback.'); }
  const native = expected.protocol === 'app.lean.personal:' && expected.host === 'auth' && expected.pathname === '/callback';
  const local = expected.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(expected.hostname);
  if ((!native && !local && expected.protocol !== 'https:') || expected.username || expected.password ||
    callback.protocol !== expected.protocol || callback.host !== expected.host || callback.pathname !== expected.pathname ||
    callback.username || callback.password || callback.hash || callback.searchParams.has('access_token') ||
    callback.searchParams.has('refresh_token') || callback.searchParams.has('error') || callback.searchParams.getAll('code').length !== 1) {
    throw new Error('Invalid or expired sign-in callback. Request another link.');
  }
  const code = callback.searchParams.get('code')!;
  if (!/^[A-Za-z0-9_-]{1,2048}$/.test(code)) throw new Error('Invalid sign-in callback.');
  return code;
}

// Open only the configured Supabase authorize endpoint, never a provider-returned arbitrary URL.
export function googleAuthorizeUrl(value: string, supabaseUrl: string): string {
  const url = new URL(value), base = new URL(supabaseUrl);
  const local = base.protocol === 'http:' && ['localhost','127.0.0.1'].includes(base.hostname);
  if ((!local && base.protocol !== 'https:') || url.origin !== base.origin ||
      url.pathname !== `${base.pathname.replace(/\/$/,'')}/auth/v1/authorize` ||
      url.username || url.password || url.hash || url.searchParams.get('provider') !== 'google' ||
      url.searchParams.has('access_token') || url.searchParams.has('refresh_token')) throw Error('Invalid sign-in destination.');
  return url.href;
}
