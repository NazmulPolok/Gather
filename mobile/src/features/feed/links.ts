import { env } from '@/config/env';

/** Same shape the web app copies (`/#post-<id>`). The web app and API share one origin only in production. */
export const postLink = (id: number): string => `${env.apiUrl}/#post-${id}`;
