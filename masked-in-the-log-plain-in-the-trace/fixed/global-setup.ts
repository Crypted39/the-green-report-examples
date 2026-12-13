import { request, type FullConfig } from '@playwright/test';

export default async function globalSetup(config: FullConfig) {
  const { baseURL } = config.projects[0].use;
  const api = await request.newContext({ baseURL });
  const response = await api.post('/login', {
    form: { email: process.env.TEST_USER!, password: process.env.TEST_PASSWORD! },
    maxRedirects: 0,
  });
  if (response.status() !== 302) {
    throw new Error(`Login failed with status ${response.status()}`);
  }
  await api.storageState({ path: '.auth/user.json' });
  await api.dispose();
}
