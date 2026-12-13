import fs from 'node:fs';
import { request, type FullConfig } from '@playwright/test';

export default async function globalTeardown(config: FullConfig) {
  const { baseURL } = config.projects[0].use;
  const api = await request.newContext({ baseURL, storageState: '.auth/user.json' });
  await api.get('/logout', { maxRedirects: 0 });
  await api.dispose();
  fs.rmSync('.auth/user.json');
}
