export type KeyFile = {
  meta: {
    version: string;
    keyId: string;
    createdAt: string;
    purpose: string;
  };
  auth: {
    secret: string;
  };
};

export type Release = {
  version: string;
  url: string;
  size: number;
  changelog: string;
  sha256: string;
  releaseDate: string;
};

export type Echo = {
  id: string | number;
  text: string;
  user: string;
  created_at?: string;
};

export type ReleaseForm = {
  version: string;
  url: string;
  size: string;
  changelog: string;
  sha256: string;
};

export type S3ObjectItem = {
  type: 'file' | 'directory';
  key: string;
  name: string;
  size: number;
  etag: string;
  updatedAt: string;
  url: string;
};

const STORAGE_KEY = 'shw_admin_key_v2';

export function loadStoredKey(): KeyFile | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KeyFile;
    if (!parsed?.meta?.keyId || !parsed?.auth?.secret) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredKey(keyFile: KeyFile) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(keyFile));
}

export function clearStoredKey() {
  sessionStorage.removeItem(STORAGE_KEY);
}

export function getAuthToken(keyFile: KeyFile | null): string {
  if (!keyFile?.meta?.keyId || !keyFile?.auth?.secret) return '';
  return `${keyFile.meta.keyId}.${keyFile.auth.secret}`;
}

export function notify(message: string) {
  if (typeof window !== 'undefined' && (window as any).M3eSnackbar?.open) {
    (window as any).M3eSnackbar.open(message, true);
  }
}

export async function apiJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.message || body.error || '请求失败');
  }
  return body as T;
}

export function downloadJson(data: unknown, filename: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export async function copyText(text: string, label = '内容') {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    notify(`已复制${label}`);
  } catch {
    notify('复制失败，请手动选择复制');
  }
}
