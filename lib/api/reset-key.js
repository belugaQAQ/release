import { requireAdmin } from '../backend/auth.js';
import { createKeyMaterial } from '../backend/key-crypto.js';
import { writeKeyRegistry } from '../backend/store.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'METHOD_NOT_ALLOWED', message: '只允许 POST 请求' });
  }

  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ success: false, error: 'UNAUTHORIZED', message: auth.message });
    }

    const { registry } = auth;
    const activeKeys = registry.keys.filter((k) => k.status === 'active');
    activeKeys.forEach((key) => {
      key.status = 'revoked';
    });

    registry.metadata.lastRotated = new Date().toISOString();
    registry.metadata.totalResets += 1;

    const { keyFile, registryRecord } = await createKeyMaterial();
    registry.keys.push(registryRecord);
    registry.metadata.totalKeys += 1;

    await writeKeyRegistry(registry);

    return res.status(200).json({
      success: true,
      message: '密钥重置成功，新密钥已生成',
      revokedKeys: activeKeys.map((k) => k.keyId),
      data: { newKeyFile: keyFile },
    });
  } catch (error) {
    console.error('密钥重置失败:', error);
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_ERROR',
      message: '密钥重置过程中发生错误',
    });
  }
}
