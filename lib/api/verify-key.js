import { verifyKeyCredentials } from '../backend/auth.js';
import { readKeyRegistry, writeKeyRegistry } from '../backend/store.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const registry = await readKeyRegistry();
      const hasExistingKey = registry.keys.some((k) => k.status === 'active');
      return res.status(200).json({ hasExistingKey });
    } catch (error) {
      console.error('检查密钥失败:', error);
      return res.status(500).json({ hasExistingKey: false });
    }
  }

  if (req.method === 'POST') {
    try {
      const { keyFile } = req.body || {};
      if (!keyFile || typeof keyFile !== 'object') {
        return res.status(400).json({ success: false, message: '请提供有效的密钥文件' });
      }

      const keyId = keyFile.meta?.keyId;
      const secret = keyFile.auth?.secret;

      if (!keyId || !secret) {
        return res.status(400).json({ success: false, message: '密钥文件格式无效或已损坏（请使用新版密钥文件）' });
      }

      const auth = await verifyKeyCredentials(keyId, secret);
      if (!auth.ok) {
        return res.status(auth.status).json({ success: false, message: auth.message });
      }

      auth.keyRecord.usageCount = (auth.keyRecord.usageCount || 0) + 1;
      await writeKeyRegistry(auth.registry);

      return res.status(200).json({
        success: true,
        data: { valid: true, keyId, message: '密钥验证成功' },
      });
    } catch (error) {
      console.error('密钥验证失败:', error);
      return res.status(500).json({ success: false, message: '验证过程发生错误' });
    }
  }

  return res.status(405).json({ success: false, error: 'METHOD_NOT_ALLOWED', message: '只允许 GET 或 POST 请求' });
}
