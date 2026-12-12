import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PublicReport, Report, Role, User } from './types.js';

export const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
export const DB_FILE = path.join(DATA_DIR, 'db.json');

export interface Db {
  reports: Report[];
}

/** Known users. Only u_res and u_gov can log in; u_v* exist only as seeded voters. */
export const USERS: Record<string, { id: string; role: Exclude<Role, 'guest'>; name: string }> = {
  u_res: { id: 'u_res', role: 'resident', name: 'Maria G.' },
  u_gov: { id: 'u_gov', role: 'gov', name: 'Streets & Sanitation' },
};
export const SEED_VOTER_IDS = Array.from({ length: 70 }, (_, i) => `u_v${String(i + 1).padStart(2, '0')}`);
for (const id of SEED_VOTER_IDS) USERS[id] = { id, role: 'resident', name: 'Neighbor' };

export const GUEST: User = { id: null, role: 'guest', name: 'Anonymous' };

export function getUser(id: string | undefined | null): User | null {
  if (!id) return null;
  return Object.hasOwn(USERS, id) ? USERS[id]! : null;
}

const reports = new Map<string, Report>();

export function loadDb(): boolean {
  if (!existsSync(DB_FILE)) return false;
  const db = JSON.parse(readFileSync(DB_FILE, 'utf8')) as Db;
  reports.clear();
  for (const r of db.reports) reports.set(r.id, { ...r, downvotes: r.downvotes ?? 0, downvoterIds: r.downvoterIds ?? [] });
  return true;
}

export function writeDbSync(db: Db): void {
  mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, DB_FILE);
}

export function replaceAll(list: Report[]): void {
  reports.clear();
  for (const r of list) reports.set(r.id, r);
}

let saveTimer: NodeJS.Timeout | null = null;
export function scheduleSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      flushNow();
    } catch (err) {
      console.error('Could not save db.json:', (err as Error).message);
    }
  }, 250);
}
export function flushNow(): void {
  writeDbSync({ reports: [...reports.values()] });
}

export const allReports = (): Report[] => [...reports.values()];
export const getReport = (id: string): Report | undefined => reports.get(id);
export function putReport(r: Report): void {
  reports.set(r.id, r);
  scheduleSave();
}

export function toPublic(r: Report, userId: string | null): PublicReport {
  const { voterIds, downvoterIds, ...rest } = r;
  const myVote = !userId ? null : voterIds.includes(userId) ? 'up' : (downvoterIds ?? []).includes(userId) ? 'down' : null;
  return { ...rest, downvotes: r.downvotes ?? 0, hasVoted: myVote === 'up', myVote };
}
