import { requireAdmin } from '../backend/auth.js';
import { writeBetaChangelog, writeBetaData, writeChangelog, writeLatestData } from '../backend/store.js';

const VERSION_PATTERN = /^\d+\.\d+\.\d+\.\d+$/;
const SHA256_PATTERN = /^[\da-f]{64}$/i;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'METHOD_NOT_ALLOWED', message: '只允许 POST 请求' });
  }

  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ success: false, error: 'UNAUTHORIZED', message: auth.message });
    }

    const { data, beta } = req.body || {};
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ success: false, error: 'INVALID_REQUEST', message: '请提供有效的更新数据' });
    }

    const requiredFields = ['version', 'url', 'size', 'changelog', 'sha256'];
    const missingFields = requiredFields.filter((field) => !(field in data));
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_REQUEST',
        message: `缺少必要字段: ${missingFields.join(', ')}`,
      });
    }

    const version = String(data.version).trim();
    const url = String(data.url).trim();
    const size = Number(data.size);
    const changelog = String(data.changelog);
    const sha256 = String(data.sha256).trim();

    if (!VERSION_PATTERN.test(version)) {
      return res.status(400).json({ success: false, error: 'INVALID_REQUEST', message: '版本号格式无效，需为 x.x.x.x' });
    }
    if (!/^https?:\/\//i.test(url)) {
      return res.status(400).json({ success: false, error: 'INVALID_REQUEST', message: '下载链接必须以 http:// 或 https:// 开头' });
    }
    if (!Number.isFinite(size) || size <= 0) {
      return res.status(400).json({ success: false, error: 'INVALID_REQUEST', message: '文件大小必须为正整数' });
    }
    if (!SHA256_PATTERN.test(sha256)) {
      return res.status(400).json({ success: false, error: 'INVALID_REQUEST', message: 'SHA-256 必须为 64 位十六进制字符' });
    }

    const payload = { version, url, size, changelog, sha256 };
    const result = beta ? await writeBetaData(payload) : await writeLatestData(payload);
    if (beta) {
      await writeBetaChangelog(changelog);
    } else {
      await writeChangelog(changelog);
    }

    const mode = beta ? '测试版本' : '正式版本';
    return res.status(200).json({ success: true, message: `${mode}数据更新成功`, data: result });
  } catch (error) {
    console.error('数据更新失败:', error);
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_ERROR',
      message: '数据更新过程中发生错误',
    });
  }
}
