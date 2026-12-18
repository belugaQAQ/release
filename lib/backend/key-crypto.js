import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export function generateKeyId() {
  const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `key_${timestamp}_${crypto.randomBytes(6).toString('hex')}`;
}

export function generateSecret() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSecret(secret) {
  return bcrypt.hash(secret, 12);
}

export function verifySecret(secret, keyHash) {
  if (!secret || !keyHash) return Promise.resolve(false);
  return bcrypt.compare(secret, keyHash);
}

export async function createKeyMaterial() {
  const keyId = generateKeyId();
  const secret = generateSecret();
  const createdAt = new Date().toISOString();
  const keyHash = await hashSecret(secret);

  const keyFile = {
    meta: {
      version: '2.0',
      keyId,
      createdAt,
      purpose: 'StickyHomeworks Update Manager Authentication',
    },
    auth: {
      secret,
    },
  };

  const registryRecord = {
    keyId,
    keyHash,
    createdAt,
    expiresAt: null,
    usageCount: 0,
    status: 'active',
  };

  return { keyFile, registryRecord };
}
