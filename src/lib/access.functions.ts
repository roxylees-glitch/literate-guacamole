import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
export const getAccess = createServerFn({ method: 'GET' }).handler(async () => {
  const { accessStatus } = await import('./access.server');
  return accessStatus();
});
export const unlockAccess = createServerFn({ method: 'POST' }).inputValidator((data: unknown) => z.object({ password: z.string().min(1).max(256) }).parse(data)).handler(async ({ data }) => {
  const { unlock } = await import('./access.server');
  return unlock(data.password);
});
export const lockAccess = createServerFn({ method: 'POST' }).handler(async () => {
  const { lock } = await import('./access.server');
  return lock();
});
