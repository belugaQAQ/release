import { createKeyMaterial } from '../backend/key-crypto.js';
import { readKeyRegistry, writeKeyRegistry } from '../backend/store.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'METHOD_NOT_ALLOWED', message: '只允许 POST 请求' });
  }

  try {
    const registry = await readKeyRegistry();
    const activeKeys = registry.keys.filter((k) => k.status === 'active');

    if (activeKeys.length > 0) {
      return res.status(403).json({
        success: false,
        error: 'KEY_EXISTS',
        message: '已经存在有效的密钥，请先重置密钥后再生成新密钥',
      });
    }

    const { keyFile, registryRecord } = await createKeyMaterial();
    registry.keys.push(registryRecord);
    registry.metadata.totalKeys += 1;
    await writeKeyRegistry(registry);

    return res.status(200).json({
      success: true,
      message: '密钥生成成功',
      data: keyFile,
    });
  } catch (error) {
    console.error('密钥生成失败:', error);
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_ERROR',
      message: '密钥生成过程中发生错误',
    });
  }
}
