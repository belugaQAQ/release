import { requireAdmin } from '../backend/auth.js';
import { readChangelog, writeBetaChangelog, writeChangelog } from '../backend/store.js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const content = await readChangelog();
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      return res.status(200).send(content || '# 暂无更新日志');
    } catch (error) {
      console.error('读取更新日志失败:', error);
      return res.status(500).send('# 读取更新日志失败');
    }
  }

  if (req.method === 'POST') {
    try {
      const auth = await requireAdmin(req);
      if (!auth.ok) {
        return res.status(auth.status).json({ success: false, error: 'UNAUTHORIZED', message: auth.message });
      }

      const { content, beta } = req.body || {};
      if (typeof content !== 'string') {
        return res.status(400).json({ success: false, error: 'INVALID_REQUEST', message: '请提供有效的更新日志内容' });
      }

      const result = beta ? await writeBetaChangelog(content) : await writeChangelog(content);
      const mode = beta ? '测试版本' : '正式版本';
      return res.status(200).json({ success: true, message: `${mode}更新日志更新成功`, data: result });
    } catch (error) {
      console.error('更新日志更新失败:', error);
      return res.status(500).json({ success: false, error: 'INTERNAL_ERROR', message: '更新日志更新过程中发生错误' });
    }
  }

  return res.status(405).json({ success: false, error: 'METHOD_NOT_ALLOWED', message: '只允许 GET 或 POST 请求' });
}
