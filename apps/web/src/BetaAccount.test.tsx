import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createData } from '@lean/data';
import { BetaAccount } from './BetaAccount';

const data = createData({ databaseName: `google-readiness-${crypto.randomUUID()}` });
afterEach(() => { vi.unstubAllEnvs(); });
it('does not offer an unconfigured Google login during staged rollout', () => {
 vi.stubEnv('VITE_GOOGLE_SIGN_IN_ENABLED', 'false');
 const html = renderToStaticMarkup(<BetaAccount data={data} notify={() => {}}/>);
 expect(html).toContain('Google sign-in is being prepared'); expect(html).not.toContain('Continue with Google');
});
it('exposes Google only when readiness is explicitly enabled', () => {
 vi.stubEnv('VITE_GOOGLE_SIGN_IN_ENABLED', 'true');
 expect(renderToStaticMarkup(<BetaAccount data={data} notify={() => {}}/>)).toContain('Continue with Google');
 vi.stubEnv('VITE_GOOGLE_SIGN_IN_ENABLED', 'TRUE');
 expect(renderToStaticMarkup(<BetaAccount data={data} notify={() => {}}/>)).not.toContain('Continue with Google');
});
