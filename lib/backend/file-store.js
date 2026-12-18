import path from 'node:path';
import { DATA_DIR, readJson, writeJsonAtomic, readText, writeTextAtomic } from './file-io.js';

const FILES = {
  registry: 'keys/key_registry.json',
  latest: 'latest.json',
  beta: 'beta.json',
  changelog: 'changelog.md',
  betaChangelog: 'betamd.md',
  echoes: 'echoes.json',
};

const DEFAULT_REGISTRY = {
  keys: [],
  metadata: { totalKeys: 0, lastRotated: '', totalResets: 0 },
};

function normalizeRegistry(value) {
  if (!value || !Array.isArray(value.keys)) return structuredClone(DEFAULT_REGISTRY);
  return {
    ...DEFAULT_REGISTRY,
    ...value,
    metadata: {
      ...DEFAULT_REGISTRY.metadata,
      ...(value.metadata || {}),
    },
  };
}

function filePath(name) {
  return path.join(DATA_DIR, FILES[name]);
}

export async function readKeyRegistry() {
  const raw = await readJson(filePath('registry'), DEFAULT_REGISTRY);
  return normalizeRegistry(raw);
}

export async function writeKeyRegistry(registry) {
  const normalized = normalizeRegistry(registry);
  await writeJsonAtomic(filePath('registry'), normalized);
  return normalized;
}

export function readLatestData() {
  return readJson(filePath('latest'), null);
}

export async function writeLatestData(data) {
  const fullData = { ...data, releaseDate: new Date().toISOString() };
  await writeJsonAtomic(filePath('latest'), fullData);
  return fullData;
}

export function readBetaData() {
  return readJson(filePath('beta'), null);
}

export async function writeBetaData(data) {
  const fullData = { ...data, releaseDate: new Date().toISOString() };
  await writeJsonAtomic(filePath('beta'), fullData);
  return fullData;
}

export async function readChangelog() {
  const content = await readText(filePath('changelog'), null);
  if (content !== null) return content;
  const latest = await readLatestData();
  return latest?.changelog || null;
}

export async function writeChangelog(content) {
  await writeTextAtomic(filePath('changelog'), content);
  return content;
}

export async function readBetaChangelog() {
  const content = await readText(filePath('betaChangelog'), null);
  if (content !== null) return content;
  const beta = await readBetaData();
  return beta?.changelog || null;
}

export async function writeBetaChangelog(content) {
  await writeTextAtomic(filePath('betaChangelog'), content);
  return content;
}

export async function readApprovedEchoes() {
  const list = await readJson(filePath('echoes'), []);
  return list
    .filter((item) => item.approved)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map(({ id, text, user, created_at }) => ({ id, text, user, created_at }));
}

export async function readPendingEchoes() {
  const list = await readJson(filePath('echoes'), []);
  return list
    .filter((item) => !item.approved)
    .map(({ id, text, user, created_at }) => ({ id, text, user, created_at }));
}

export async function writeEcho(text, user) {
  const list = await readJson(filePath('echoes'), []);
  const id = Date.now();
  list.push({
    id,
    text,
    user,
    approved: false,
    created_at: new Date().toISOString(),
  });
  await writeJsonAtomic(filePath('echoes'), list);
  return { id };
}

export async function approveEcho(id) {
  const list = await readJson(filePath('echoes'), []);
  const target = list.find((item) => String(item.id) === String(id));
  if (target) target.approved = true;
  await writeJsonAtomic(filePath('echoes'), list);
}

export async function rejectEcho(id) {
  const list = await readJson(filePath('echoes'), []);
  await writeJsonAtomic(
    filePath('echoes'),
    list.filter((item) => String(item.id) !== String(id)),
  );
}

export async function deleteApprovedEcho(id) {
  const list = await readJson(filePath('echoes'), []);
  await writeJsonAtomic(
    filePath('echoes'),
    list.filter((item) => !(String(item.id) === String(id) && item.approved)),
  );
}
