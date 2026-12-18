import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireAdmin } from '../backend/auth.js';
import { buildObjectUrl, getS3Client, validateObjectKey } from '../backend/s3.js';

const VERSION_PATTERN = /^\d+\.\d+\.\d+\.\d+$/;
const ALLOWED_EXTENSIONS = new Set(['zip', '7z', 'exe', 'msi', 'dmg', 'tar', 'gz', 'appimage', 'deb']);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: '只允许 POST 请求' });
  }

  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const {
      version,
      beta = false,
      extension = 'zip',
      key: requestedKey,
      contentType = 'application/octet-stream',
    } = req.body || {};

    if (requestedKey !== undefined && (!validateObjectKey(requestedKey) || !requestedKey.includes('/'))) {
      return res.status(400).json({ success: false, message: '对象路径无效' });
    }
    if (!requestedKey && !VERSION_PATTERN.test(String(version || ''))) {
      return res.status(400).json({ success: false, message: '版本号格式无效' });
    }
    if (typeof beta !== 'boolean') {
      return res.status(400).json({ success: false, message: '发布通道无效' });
    }

    const normalizedExt = String(extension).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(normalizedExt)) {
      return res.status(400).json({ success: false, message: `不支持的文件类型: .${normalizedExt}` });
    }

    const { client, config } = getS3Client();
    const key = requestedKey || `releases/${beta ? 'beta' : 'stable'}/${version}/app.${normalizedExt}`;
    const command = new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      ContentType: String(contentType || 'application/octet-stream'),
    });

    const expiresIn = 900;
    const uploadUrl = await getSignedUrl(client, command, { expiresIn });

    return res.status(200).json({
      success: true,
      data: {
        uploadUrl,
        method: 'PUT',
        key,
        publicUrl: buildObjectUrl(key, config.publicDomain),
        expiresIn,
      },
    });
  } catch (error) {
    console.error('生成 S3 预签名上传链接失败:', error);
    return res.status(500).json({ success: false, message: '生成上传凭证失败' });
  }
}
