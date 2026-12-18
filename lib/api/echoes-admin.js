import { requireAdmin } from '../backend/auth.js';
import {
  approveEcho,
  deleteApprovedEcho,
  readApprovedEchoes,
  readPendingEchoes,
  rejectEcho,
} from '../backend/store.js';

export default async function handler(req, res) {
  const auth = await requireAdmin(req);
  if (!auth.ok) {
    return res.status(auth.status).json({ success: false, error: 'UNAUTHORIZED', message: auth.message });
  }

  if (req.method === 'GET') {
    try {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      const approved = req.query.approved === 'true';
      const echoes = approved ? await readApprovedEchoes() : await readPendingEchoes();
      return res.status(200).json({ success: true, echoes });
    } catch (error) {
      console.error('获取回声洞列表失败:', error);
      return res.status(500).json({ success: false, error: 'INTERNAL_ERROR', message: '获取数据失败' });
    }
  }

  if (req.method === 'POST' || req.method === 'DELETE') {
    try {
      const body = req.body || {};
      const id = body.id ?? req.query.id;
      const action = body.action ?? req.query.action;

      if (id === undefined || id === null || id === '') {
        return res.status(400).json({ success: false, error: 'INVALID_REQUEST', message: '请提供回声洞 ID' });
      }

      if (req.method === 'DELETE' || action === 'delete') {
        await deleteApprovedEcho(id);
        return res.status(200).json({ success: true, message: '已删除该回声洞' });
      }

      if (action === 'approve') {
        await approveEcho(id);
        return res.status(200).json({ success: true, message: '已通过该回声洞' });
      }

      await rejectEcho(id);
      return res.status(200).json({ success: true, message: '已拒绝该回声洞' });
    } catch (error) {
      console.error('审批回声洞失败:', error);
      return res.status(500).json({ success: false, error: 'INTERNAL_ERROR', message: '审批过程中发生错误' });
    }
  }

  return res.status(405).json({ success: false, error: 'METHOD_NOT_ALLOWED', message: '只允许 GET、POST 或 DELETE 请求' });
}
