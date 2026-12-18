import { DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { requireAdmin } from '../backend/auth.js';
import { buildObjectUrl, getS3Client, validateObjectKey } from '../backend/s3.js';

export default async function handler(req, res) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }

    const { client, config } = getS3Client();

    if (req.method === 'GET') {
      const prefix = typeof req.query.prefix === 'string' ? req.query.prefix : '';
      const marker = typeof req.query.marker === 'string' ? req.query.marker : '';
      const maxKeys = Math.min(Math.max(Number(req.query.limit) || 100, 1), 1000);

      const response = await client.send(
        new ListObjectsV2Command({
          Bucket: config.bucket,
          Prefix: prefix || undefined,
          Delimiter: '/',
          ContinuationToken: marker || undefined,
          MaxKeys: maxKeys,
        }),
      );

      const directories = (response.CommonPrefixes || [])
        .map((item) => item.Prefix || '')
        .filter((key) => key && key !== prefix)
        .map((key) => {
          const trimmed = key.replace(/\/$/, '');
          return {
            type: 'directory',
            key,
            name: trimmed.slice(trimmed.lastIndexOf('/') + 1),
            size: 0,
            etag: '',
            updatedAt: '',
            url: '',
          };
        });

      const files = (response.Contents || [])
        .filter((item) => item.Key && item.Key !== prefix && !item.Key.endsWith('/'))
        .map((item) => ({
          type: 'file',
          key: item.Key,
          name: item.Key.slice(item.Key.lastIndexOf('/') + 1),
          size: Number(item.Size || 0),
          etag: (item.ETag || '').replace(/"/g, ''),
          updatedAt: item.LastModified ? item.LastModified.toISOString() : '',
          url: buildObjectUrl(item.Key, config.publicDomain),
        }));

      return res.status(200).json({
        success: true,
        data: {
          items: [...directories, ...files],
          marker: response.NextContinuationToken || '',
          hasNext: Boolean(response.IsTruncated),
        },
      });
    }

    if (req.method === 'DELETE') {
      const key = typeof req.query.key === 'string' ? req.query.key : '';
      if (!validateObjectKey(key, { allowTrailingSlash: true })) {
        return res.status(400).json({ success: false, message: '对象路径无效' });
      }

      await client.send(
        new DeleteObjectCommand({
          Bucket: config.bucket,
          Key: key,
        }),
      );

      return res.status(200).json({ success: true, message: '对象已删除' });
    }

    return res.status(405).json({ success: false, message: '只允许 GET 或 DELETE 请求' });
  } catch (error) {
    console.error('S3 对象操作失败:', error);
    return res.status(500).json({ success: false, message: 'S3 对象操作失败' });
  }
}
