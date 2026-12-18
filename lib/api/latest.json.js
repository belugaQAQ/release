import { readLatestData } from '../backend/store.js';

function emptyRelease() {
  return {
    version: '0.0.0.0',
    url: '',
    size: 0,
    changelog: '',
    sha256: '',
    releaseDate: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'METHOD_NOT_ALLOWED', message: '只允许 GET 请求' });
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');

  try {
    const data = await readLatestData();
    const response = data
      ? {
          version: data.version,
          url: data.url,
          size: data.size,
          changelog: data.changelog,
          sha256: data.sha256,
          releaseDate: data.releaseDate,
        }
      : emptyRelease();
    return res.status(200).send(JSON.stringify(response, null, 2) + '\n');
  } catch (error) {
    console.error('读取正式版数据失败:', error);
    return res.status(500).send(JSON.stringify(emptyRelease(), null, 2) + '\n');
  }
}
