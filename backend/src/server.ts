import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { CATEGORIES, MILESTONES, type CheckResponse, type LoginResponse, type Report, type ReportResponse, type ReportsResponse, type User, type VoteDirection, score } from './types.js';
import { allReports, flushNow, getReport, getUser, GUEST, loadDb, putReport, replaceAll, scheduleSave, toPublic, USERS } from './store.js';
import { decodePhoto, PhotoError, photoUrlForToken, savePhoto, UPLOADS_DIR } from './photos.js';
import { buildSeedReports } from './seed.js';
import { findDuplicate } from './ai/duplicate.js';
import { checkEmergency, personInDanger } from './ai/emergency.js';
import { getAiClient, withCap } from './ai/client.js';
import { escalationEnabled, maybeEscalate } from './ai/escalate.js';

const PORT = Number(process.env.PORT ?? 4000);
const AI_TOTAL_CAP_MS = 12_000;

// ---- data ----
if (!loadDb()) {
  replaceAll(buildSeedReports());
  flushNow();
  console.log('No db.json found: seeded demo reports.');
}
getAiClient(); // logs once at startup if the key is missing

// ---- app ----
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind Railway's proxy: req.ip is the visitor's IP
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use('/uploads', express.static(UPLOADS_DIR, { index: false, dotfiles: 'deny', fallthrough: false }));

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Header user; unknown ids are treated as absent. Never logged or stored for guests. */
function currentUser(req: Request): User | null {
  const id = req.header('x-user-id');
  return getUser(id);
}

const LatLngSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});
const BaseReportSchema = z.object({
  location: LatLngSchema,
  address: z.string().trim().min(1).max(200),
  category: z.enum(CATEGORIES),
  description: z
    .string()
    .trim()
    .max(120, 'Please keep the description to 120 characters.')
    .nullish()
    .transform((d) => (d ? d : null)),
});
const CheckSchema = BaseReportSchema.extend({ photoBase64: z.string().min(1).optional() });
const NO_PHOTO_NEEDS_WORDS = 'Please add a photo, or describe the problem in a few words.';
const CreateSchema = BaseReportSchema.extend({
  photoBase64: z.string().min(1).optional(),
  photoToken: z.string().min(1).optional(),
});
const LoginSchema = z.object({ role: z.enum(['resident', 'gov', 'guest']) });
const MilestoneSchema = z.object({ milestone: z.enum(MILESTONES) });

function parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const r = schema.safeParse(body);
  if (!r.success) {
    const issue = r.error.issues[0];
    const field = issue?.path.join('.') || 'request';
    const msg = issue?.message?.startsWith('Please')
      ? issue.message
      : `Something is missing or wrong in the ${field === 'request' ? 'request' : `"${field}" field`}.`;
    throw new HttpError(400, msg);
  }
  return r.data;
}

function photoOrThrow(b64: string): Buffer {
  try {
    return decodePhoto(b64);
  } catch (e) {
    if (e instanceof PhotoError) throw new HttpError(400, e.message);
    throw e;
  }
}

/** Only logged-in residents can report problems (guests can only vote up; city staff manage). */
function requireResident(req: Request): User {
  const user = currentUser(req);
  if (user?.role !== 'resident') {
    throw new HttpError(403, user?.role === 'gov' ? 'City staff cannot report problems here.' : 'Please log in as a resident to report a problem.');
  }
  return user;
}

const notFound = () => new HttpError(404, "We couldn't find that report.");
const newId = () => 'r_' + randomBytes(6).toString('hex');

// ---- routes ----
app.get('/health', (_req, res) => {
  res.json({ ok: true, ai: Boolean(process.env.ANTHROPIC_API_KEY), escalation: escalationEnabled() });
});

app.post('/login', (req, res) => {
  const { role } = parse(LoginSchema, req.body);
  const body: LoginResponse = {
    user: role === 'resident' ? USERS.u_res! : role === 'gov' ? USERS.u_gov! : GUEST,
  };
  res.json(body);
});

app.get('/reports', (req, res) => {
  const userId = currentUser(req)?.id ?? null;
  const list = allReports();
  const byNewest = (a: Report, b: Report) => b.createdAt.localeCompare(a.createdAt);
  list.sort(req.query.sort === 'votes' ? (a, b) => score(b) - score(a) || b.votes - a.votes || byNewest(a, b) : byNewest);
  const body: ReportsResponse = { reports: list.map((r) => toPublic(r, userId)) };
  res.json(body);
});

app.get('/reports/:id', (req, res) => {
  const r = getReport(req.params.id);
  if (!r) throw notFound();
  maybeEscalate(r); // reports that already had enough votes (e.g. seed data)
  const body: ReportResponse = { report: toPublic(r, currentUser(req)?.id ?? null) };
  res.json(body);
});

/** Max AI checks per IP per hour. In memory only; nothing is written to disk. */
const CHECK_LIMIT = Number(process.env.CHECK_LIMIT_PER_HOUR ?? 30);
const checkHits = new Map<string, { n: number; reset: number }>();
function rateLimitCheck(req: Request) {
  const key = req.ip ?? 'unknown';
  const now = Date.now();
  const hit = checkHits.get(key);
  if (!hit || hit.reset < now) {
    checkHits.set(key, { n: 1, reset: now + 3_600_000 });
    return;
  }
  if (++hit.n > CHECK_LIMIT) throw new HttpError(429, 'Too many reports in a short time. Please try again later.');
}

app.post('/reports/check', async (req, res) => {
  requireResident(req);
  rateLimitCheck(req);
  const input = parse(CheckSchema, req.body);
  if (!input.photoBase64 && !input.description) throw new HttpError(400, NO_PHOTO_NEEDS_WORDS);
  const photo = input.photoBase64 ? photoOrThrow(input.photoBase64) : null;
  const userId = currentUser(req)?.id ?? null;

  let photoToken: string | null = null;
  if (photo) {
    try {
      photoToken = (await savePhoto(photo)).token;
    } catch {
      console.warn('Could not save check photo');
    }
  }

  const [dup, emer] = await Promise.allSettled([
    // The duplicate check compares photos, so it is skipped for "no photo" reports.
    !photo ? Promise.resolve(null) : withCap(
      findDuplicate(allReports(), {
        photo,
        location: input.location,
        address: input.address,
        category: input.category,
        description: input.description,
      }),
      AI_TOTAL_CAP_MS,
      null,
    ),
    withCap(checkEmergency(photo, input.category, input.description), AI_TOTAL_CAP_MS, null),
  ]);

  const d = dup.status === 'fulfilled' ? dup.value : null;
  const body: CheckResponse = {
    duplicate: d ? { report: toPublic(d.report, userId), confidence: d.confidence, reason: d.reason } : null,
    emergency: emer.status === 'fulfilled' ? emer.value : null,
    photoToken,
  };
  res.json(body);
});

app.post('/reports', async (req, res) => {
  const user = requireResident(req);
  const input = parse(CreateSchema, req.body);
  // Words about a person in danger are never posted on the public map.
  if (personInDanger(input.description)) {
    throw new HttpError(422, 'This sounds like an emergency, so it was not added to the map. If anyone is in danger, call 911.');
  }

  let photoUrl: string | null = null;
  if (input.photoToken) {
    photoUrl = photoUrlForToken(input.photoToken);
    if (!photoUrl && !input.photoBase64) {
      throw new HttpError(400, 'Your photo expired. Please take it again.');
    }
  }
  if (!photoUrl && input.photoBase64) {
    photoUrl = (await savePhoto(photoOrThrow(input.photoBase64))).photoUrl;
  }
  if (!photoUrl && !input.description) throw new HttpError(400, NO_PHOTO_NEEDS_WORDS);

  const now = new Date().toISOString();
  const report: Report = {
    id: newId(),
    photoUrl,
    location: input.location,
    address: input.address,
    category: input.category,
    description: input.description,
    reporterId: user?.id ?? null,
    reporterName: user?.name ?? 'Anonymous',
    createdAt: now,
    milestone: 'reported',
    milestoneUpdatedAt: now,
    // The reporter counts as the first "Me too". Guests are counted but not recorded.
    votes: 1,
    voterIds: user?.id ? [user.id] : [],
    downvotes: 0,
    downvoterIds: [],
  };
  putReport(report);
  const body: ReportResponse = { report: toPublic(report, user?.id ?? null) };
  res.status(201).json(body);
});

const VoteSchema = z.object({
  direction: z.enum(['up', 'down']),
  previous: z.enum(['up', 'down']).nullable().optional(),
});

/**
 * One vote per person, up or down; switching is allowed.
 * Residents: tracked by user id. Guests: counted anonymously, NOTHING stored about them;
 *   the app tells us the guest's previous vote in this session so a switch doesn't double count.
 * City staff cannot vote.
 */
function applyVote(req: Request, id: string, direction: VoteDirection, previous: VoteDirection | null) {
  const user = currentUser(req);
  if (user && user.role === 'gov') throw new HttpError(403, 'City staff cannot vote. Residents and guests can.');
  if (!user?.id && direction === 'down') throw new HttpError(403, 'Guests can only vote up. Log in as a resident to vote down.');
  const r = getReport(id);
  if (!r) throw notFound();
  if (user?.id) {
    const had: VoteDirection | null = r.voterIds.includes(user.id) ? 'up' : r.downvoterIds.includes(user.id) ? 'down' : null;
    if (had === direction) throw new HttpError(409, direction === 'up' ? 'You already voted this up.' : 'You already voted this down.');
    if (had === 'up') { r.voterIds = r.voterIds.filter((v) => v !== user.id); r.votes = Math.max(0, r.votes - 1); }
    if (had === 'down') { r.downvoterIds = r.downvoterIds.filter((v) => v !== user.id); r.downvotes = Math.max(0, r.downvotes - 1); }
    (direction === 'up' ? r.voterIds : r.downvoterIds).push(user.id);
  } else {
    if (previous === direction) throw new HttpError(409, direction === 'up' ? 'You already voted this up.' : 'You already voted this down.');
    if (previous === 'up') r.votes = Math.max(0, r.votes - 1);
    if (previous === 'down') r.downvotes = Math.max(0, r.downvotes - 1);
  }
  if (direction === 'up') r.votes += 1;
  else r.downvotes += 1;
  scheduleSave();
  maybeEscalate(r); // at ESCALATION_VOTES up votes, find the official in charge and "email" them
  return toPublic(r, user?.id ?? null);
}

app.post('/reports/:id/vote', (req, res) => {
  const { direction, previous } = parse(VoteSchema, req.body ?? {});
  const body: ReportResponse = { report: applyVote(req, req.params.id, direction, previous ?? null) };
  res.json(body);
});

/** Kept for the duplicate screen: same as voting up. */
app.post('/reports/:id/upvote', (req, res) => {
  const previous = req.body?.previous === 'down' ? 'down' : null;
  const body: ReportResponse = { report: applyVote(req, req.params.id, 'up', previous) };
  res.json(body);
});

app.patch('/reports/:id/milestone', (req, res) => {
  const user = currentUser(req);
  if (user?.role !== 'gov') throw new HttpError(403, 'Only city staff can change progress.');
  const { milestone } = parse(MilestoneSchema, req.body);
  const r = getReport(req.params.id);
  if (!r) throw notFound();
  if (r.milestone !== milestone) {
    r.milestone = milestone;
    r.milestoneUpdatedAt = new Date().toISOString();
    scheduleSave();
  }
  const body: ReportResponse = { report: toPublic(r, user.id) };
  res.json(body);
});

// Hosted mode: serve the Expo web build (app/dist) from this same server, so the
// site and the API share one URL. Any non-API GET falls back to index.html (SPA).
const WEB_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'app', 'dist');
if (existsSync(path.join(WEB_DIR, 'index.html'))) {
  app.use(express.static(WEB_DIR, { index: 'index.html', dotfiles: 'deny' }));
  app.get('/{*splat}', (req, res, next) => {
    if (!req.accepts('html')) return next();
    res.sendFile(path.join(WEB_DIR, 'index.html'));
  });
  console.log('Serving the web app from app/dist');
}

app.use((_req, _res) => {
  throw new HttpError(404, "We couldn't find that page.");
});

// Error handler: always { error } in plain language. Never logs request bodies or IPs.
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const e = err as { type?: string; status?: number; statusCode?: number; name?: string };
  if (e?.type === 'entity.too.large') {
    res.status(413).json({ error: 'That photo is too big. Please try a smaller one.' });
    return;
  }
  if (e?.type === 'entity.parse.failed') {
    res.status(400).json({ error: "We couldn't read that request." });
    return;
  }
  const status = e?.status ?? e?.statusCode;
  if (status === 404 || status === 403) {
    res.status(404).json({ error: "We couldn't find that file." });
    return;
  }
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: "We couldn't read that request." });
    return;
  }
  console.error(`Unexpected error on ${req.method} ${req.path}: ${e?.name ?? 'Error'}`);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

const server = app.listen(PORT, () => {
  console.log(`Fix My Block API listening on http://localhost:${PORT}`);
});

function shutdown() {
  try {
    flushNow();
  } catch {
    /* ignore */
  }
  server.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
