'use client';

import { LifeOsApiClient } from '@lifeos/api-client';

// Client-side singleton configured with cookie credentials for web App Router
export const apiClient = new LifeOsApiClient({
  baseUrl: '',
  credentials: 'include',
});

export { LifeOsApiClient };
