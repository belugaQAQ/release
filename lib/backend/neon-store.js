import { Client } from '@neondatabase/serverless';

const DEFAULT_REGISTRY = {
  keys: [],
  metadata: { totalKeys: 0, lastRotated: '', totalResets: 0 },
};

let initPromise = null;

async function withClient(fn) {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL 环境变量未设置');
  }
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function ensureTables() {
  if (!initPromise) {
    initPromise = withClient(async (client) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS key_registry (
          id SERIAL PRIMARY KEY,
          key_data JSONB NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.query(`
        CREATE TABLE IF NOT EXISTS latest_data (
          id SERIAL PRIMARY KEY,
          data JSONB NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.query(`
        CREATE TABLE IF NOT EXISTS changelog_data (
          id SERIAL PRIMARY KEY,
          content TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.query(`
        CREATE TABLE IF NOT EXISTS beta_data (
          id SERIAL PRIMARY KEY,
          data JSONB NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.query(`
        CREATE TABLE IF NOT EXISTS beta_changelog_data (
          id SERIAL PRIMARY KEY,
          content TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await client.query(`
        CREATE TABLE IF NOT EXISTS echoes (
          id SERIAL PRIMARY KEY,
          text TEXT NOT NULL,
          author VARCHAR(255) NOT NULL,
          approved BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
    }).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function readKeyRegistry() {
  await ensureTables();
  return withClient(async (client) => {
    const res = await client.query('SELECT key_data FROM key_registry ORDER BY id DESC LIMIT 1');
    return res.rows[0]?.key_data || structuredClone(DEFAULT_REGISTRY);
  });
}

export async function writeKeyRegistry(registry) {
  await ensureTables();
  return withClient(async (client) => {
    await client.query('INSERT INTO key_registry (key_data) VALUES ($1)', [JSON.stringify(registry)]);
    return registry;
  });
}

export async function readLatestData() {
  await ensureTables();
  return withClient(async (client) => {
    const res = await client.query('SELECT data FROM latest_data ORDER BY id DESC LIMIT 1');
    return res.rows[0]?.data || null;
  });
}

export async function writeLatestData(data) {
  await ensureTables();
  const fullData = { ...data, releaseDate: new Date().toISOString() };
  return withClient(async (client) => {
    await client.query('INSERT INTO latest_data (data) VALUES ($1)', [JSON.stringify(fullData)]);
    return fullData;
  });
}

export async function readBetaData() {
  await ensureTables();
  return withClient(async (client) => {
    const res = await client.query('SELECT data FROM beta_data ORDER BY id DESC LIMIT 1');
    return res.rows[0]?.data || null;
  });
}

export async function writeBetaData(data) {
  await ensureTables();
  const fullData = { ...data, releaseDate: new Date().toISOString() };
  return withClient(async (client) => {
    await client.query('INSERT INTO beta_data (data) VALUES ($1)', [JSON.stringify(fullData)]);
    return fullData;
  });
}

export async function readChangelog() {
  await ensureTables();
  return withClient(async (client) => {
    const res = await client.query('SELECT content FROM changelog_data ORDER BY id DESC LIMIT 1');
    if (res.rows[0]?.content !== undefined) return res.rows[0].content;
    const latest = await readLatestData();
    return latest?.changelog || null;
  });
}

export async function writeChangelog(content) {
  await ensureTables();
  return withClient(async (client) => {
    await client.query('INSERT INTO changelog_data (content) VALUES ($1)', [content]);
    return content;
  });
}

export async function readBetaChangelog() {
  await ensureTables();
  return withClient(async (client) => {
    const res = await client.query('SELECT content FROM beta_changelog_data ORDER BY id DESC LIMIT 1');
    if (res.rows[0]?.content !== undefined) return res.rows[0].content;
    const beta = await readBetaData();
    return beta?.changelog || null;
  });
}

export async function writeBetaChangelog(content) {
  await ensureTables();
  return withClient(async (client) => {
    await client.query('INSERT INTO beta_changelog_data (content) VALUES ($1)', [content]);
    return content;
  });
}

export async function readApprovedEchoes() {
  await ensureTables();
  return withClient(async (client) => {
    const res = await client.query(
      'SELECT id, text, author, created_at FROM echoes WHERE approved = TRUE ORDER BY created_at DESC',
    );
    return res.rows.map((row) => ({
      id: row.id,
      text: row.text,
      user: row.author,
      created_at: row.created_at,
    }));
  });
}

export async function readPendingEchoes() {
  await ensureTables();
  return withClient(async (client) => {
    const res = await client.query(
      'SELECT id, text, author, created_at FROM echoes WHERE approved = FALSE ORDER BY created_at ASC',
    );
    return res.rows.map((row) => ({
      id: row.id,
      text: row.text,
      user: row.author,
      created_at: row.created_at,
    }));
  });
}

export async function writeEcho(text, author) {
  await ensureTables();
  return withClient(async (client) => {
    const res = await client.query(
      'INSERT INTO echoes (text, author, approved) VALUES ($1, $2, FALSE) RETURNING id',
      [text, author],
    );
    return res.rows[0];
  });
}

export async function approveEcho(id) {
  await ensureTables();
  return withClient(async (client) => {
    await client.query('UPDATE echoes SET approved = TRUE WHERE id = $1', [id]);
  });
}

export async function rejectEcho(id) {
  await ensureTables();
  return withClient(async (client) => {
    await client.query('DELETE FROM echoes WHERE id = $1', [id]);
  });
}

export async function deleteApprovedEcho(id) {
  await ensureTables();
  return withClient(async (client) => {
    await client.query('DELETE FROM echoes WHERE id = $1 AND approved = TRUE', [id]);
  });
}
