export type AdminCodeMode = 'env' | 'claimed' | 'unclaimed';

export interface AdminCodeStatusResponse {
  mode: AdminCodeMode;
}

export interface AdminCodeVerifyResponse {
  verified: boolean;
  mode: AdminCodeMode;
  token: string;
  expiresAt: number;
}

export async function fetchAdminCodeStatus(): Promise<AdminCodeStatusResponse> {
  const response = await fetch('/api/admin/code-status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error('Impossible de vérifier la configuration du code administrateur.');
  }
  return (await response.json()) as AdminCodeStatusResponse;
}

export async function setupInitialAdminCode(code: string): Promise<AdminCodeVerifyResponse> {
  const response = await fetch('/api/admin/setup-code', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ code }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<AdminCodeVerifyResponse> & {
    error?: string;
  };
  if (!response.ok || !data.token) {
    throw new Error(data.error || 'Impossible d’enregistrer le code administrateur.');
  }
  return data as AdminCodeVerifyResponse;
}

export async function verifyAdminAccessCode(code: string): Promise<AdminCodeVerifyResponse> {
  const response = await fetch('/api/admin/verify-code', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ code }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<AdminCodeVerifyResponse> & {
    error?: string;
  };
  if (!response.ok || !data.token) {
    throw new Error(data.error || 'Code administrateur incorrect.');
  }
  return data as AdminCodeVerifyResponse;
}

export async function checkAdminCodeTokenSession(token: string): Promise<boolean> {
  const response = await fetch('/api/admin/session', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  return response.ok;
}
