import * as fileStore from './file-store.js';
import * as neonStore from './neon-store.js';

function getStore() {
  return process.env.DATABASE_URL ? neonStore : fileStore;
}

export const readKeyRegistry = () => getStore().readKeyRegistry();
export const writeKeyRegistry = (v) => getStore().writeKeyRegistry(v);
export const readLatestData = () => getStore().readLatestData();
export const writeLatestData = (v) => getStore().writeLatestData(v);
export const readBetaData = () => getStore().readBetaData();
export const writeBetaData = (v) => getStore().writeBetaData(v);
export const readChangelog = () => getStore().readChangelog();
export const writeChangelog = (v) => getStore().writeChangelog(v);
export const readBetaChangelog = () => getStore().readBetaChangelog();
export const writeBetaChangelog = (v) => getStore().writeBetaChangelog(v);
export const readApprovedEchoes = () => getStore().readApprovedEchoes();
export const readPendingEchoes = () => getStore().readPendingEchoes();
export const writeEcho = (text, user) => getStore().writeEcho(text, user);
export const approveEcho = (id) => getStore().approveEcho(id);
export const rejectEcho = (id) => getStore().rejectEcho(id);
export const deleteApprovedEcho = (id) => getStore().deleteApprovedEcho(id);
