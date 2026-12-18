import { readKeyRegistry } from './store.js';
import { verifySecret } from './key-crypto.js';

export function parseBearerToken(req) {
  const authorization = req.headers.authorization || '';
  if (!authorization.startsWith('Bearer ')) return null;
  const token = authorization.slice(7).trim();
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0 || dotIndex === token.length - 1) return null;
  return {
    keyId: token.slice(0, dotIndex),
    secret: token.slice(dotIndex + 1),
  };
}

export async function verifyKeyCredentials(keyId, secret) {
  if (!keyId || !secret) {
    return { ok: false, status: 401, message: '缺少认证信息' };
  }
  const registry = await readKeyRegistry();
  const keyRecord = registry.keys.find((k) => k.keyId === keyId);
  if (!keyRecord || keyRecord.status !== 'active') {
    return { ok: false, status: 401, message: '密钥无效或已被撤销' };
  }
  if (keyRecord.expiresAt && new Date(keyRecord.expiresAt) <= new Date()) {
    return { ok: false, status: 401, message: '密钥已过期' };
  }
  const matched = await verifySecret(secret, keyRecord.keyHash);
  if (!matched) {
    return { ok: false, status: 401, message: '密钥校验失败' };
  }
  return { ok: true, keyId, keyRecord, registry };
}

export async function requireAdmin(req) {
  const parsed = parseBearerToken(req);
  if (!parsed) {
    return { ok: false, status: 401, message: '缺少有效的认证凭据' };
  }
  return verifyKeyCredentials(parsed.keyId, parsed.secret);
}
