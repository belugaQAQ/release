import crypto from 'node:crypto';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { requireAdmin } from '../backend/auth.js';
import { getS3Client, validateObjectKey } from '../backend/s3.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: '只允许 GET 请求' });
  }

  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const key = typeof req.query.key === 'string' ? req.query.key : '';
    if (!validateObjectKey(key)) {
      return res.status(400).json({ success: false, message: '对象路径无效' });
    }

    const { client, config } = getS3Client();
    const response = await client.send(
      new GetObjectCommand({
        Bucket: config.bucket,
        Key: key,
      }),
    );

    if (!response.Body) {
      return res.status(404).json({ success: false, message: '对象内容为空或不存在' });
    }

    const hash = crypto.createHash('sha256');
    let size = 0;

    for await (const chunk of response.Body) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      hash.update(buf);
    }

    return res.status(200).json({
      success: true,
      data: {
        size,
        sha256: hash.digest('hex'),
      },
    });
  } catch (error) {
    console.error('读取对象摘要失败:', error);
    return res.status(500).json({ success: false, message: '读取对象摘要失败' });
  }
}
