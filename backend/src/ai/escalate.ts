/**
 * Escalation: when a report reaches ESCALATION_VOTES up votes, find the public
 * official in charge of that kind of problem and "email" them the report.
 *
 *   1. Tavily web search (official City of Chicago pages preferred).
 *   2. Claude picks ONE current official from those search results only.
 *   3. We check the name, email and source really appear in the results (no guesses).
 *   4. We write the email and mark it sent.
 *
 * NO EMAIL IS EVER SENT. There is no mail code here on purpose: the message is
 * stored and shown in the app as if it had been sent (demo).
 *
 * Contacts are cached per category in data/contacts.json, so the web search and
 * Claude call run about once per problem type, and later reports are instant.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import {
  CATEGORY_LABELS,
  ESCALATION_VOTES,
  MILESTONE_LABELS,
  type Category,
  type EscalationContact,
  type EscalationEmail,
  type Report,
} from '../types.js';
import { DATA_DIR, getReport, scheduleSave } from '../store.js';
import { getAiClient, logAiError } from './client.js';

const TAVILY_URL = 'https://api.tavily.com/search';
const CONTACTS_FILE = path.join(DATA_DIR, 'contacts.json');
const CACHE_MS = 7 * 24 * 60 * 60 * 1000; // a week
const RETRY_FAILED_MS = 2 * 60 * 1000;
const PUBLIC_URL = (
  process.env.PUBLIC_URL ??
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : `http://localhost:${process.env.PORT ?? 4000}`)
).replace(/\/$/, '');

/** Which part of the City usually handles each problem type (a hint for search, not the answer). */
const DEPARTMENT_HINTS: Record<Category, { dept: string; work: string }> = {
  pothole: { dept: 'Chicago Department of Transportation (CDOT)', work: 'pothole repair' },
  streetlight: { dept: 'Chicago Department of Transportation (CDOT) Division of Electrical Operations', work: 'streetlight repair' },
  trash: { dept: 'Chicago Department of Streets and Sanitation', work: 'garbage and illegal dumping cleanup' },
  flooding: { dept: 'Chicago Department of Water Management', work: 'street flooding and sewer problems' },
  tree: { dept: 'Chicago Department of Streets and Sanitation Bureau of Forestry', work: 'tree trimming and removal' },
  abandoned_car: { dept: 'Chicago Department of Streets and Sanitation', work: 'abandoned vehicle removal' },
  other: { dept: 'City of Chicago', work: 'neighborhood problems reported to 311' },
};

export const escalationEnabled = () => Boolean(process.env.TAVILY_API_KEY) && Boolean(getAiClient());

// ---------------- contact cache ----------------

type CacheEntry = { contact: EscalationContact; savedAt: number };
let cache: Record<string, CacheEntry> = {};
try {
  cache = JSON.parse(readFileSync(CONTACTS_FILE, 'utf8'));
} catch {
  cache = {};
}
function saveCache() {
  try {
    writeFileSync(CONTACTS_FILE, JSON.stringify(cache, null, 2));
  } catch {
    console.warn('[escalate] could not save contacts cache');
  }
}

// ---------------- Tavily ----------------

interface SearchResult {
  title: string;
  url: string;
  content: string;
}

async function tavily(query: string): Promise<SearchResult[]> {
  const res = await fetch(TAVILY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.TAVILY_API_KEY}` },
    body: JSON.stringify({
      query,
      search_depth: 'advanced',
      max_results: 6,
      chunks_per_source: 3,
      include_domains: ['chicago.gov', 'cityofchicago.org'],
      include_domains_mode: 'prefer',
      country: 'united states',
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`);
  const body = (await res.json()) as { results?: SearchResult[] };
  return (body.results ?? []).map((r) => ({ title: r.title ?? '', url: r.url ?? '', content: r.content ?? '' }));
}

async function searchSources(category: Category, description: string | null): Promise<SearchResult[]> {
  const { dept, work } = DEPARTMENT_HINTS[category];
  const year = new Date().getFullYear();
  const what = category === 'other' && description ? `"${description.slice(0, 80)}"` : work;
  const queries = [
    `Who is the current head of the ${dept} in charge of ${what}? ${year}`,
    `${dept} commissioner contact email ${what} Chicago`,
  ];
  const settled = await Promise.allSettled(queries.map(tavily));
  const seen = new Set<string>();
  const out: SearchResult[] = [];
  for (const s of settled) {
    if (s.status !== 'fulfilled') {
      console.warn(`[escalate] search failed: ${(s.reason as Error)?.message ?? 'unknown'}`);
      continue;
    }
    for (const r of s.value) {
      if (!r.url || seen.has(r.url)) continue;
      seen.add(r.url);
      out.push({ ...r, content: r.content.slice(0, 1800) });
    }
  }
  return out.slice(0, 10);
}

// ---------------- Claude picks the person ----------------

const PickSchema = z.object({
  found: z.boolean(),
  name: z.string(),
  role: z.string(),
  department: z.string(),
  email: z.string().nullable(),
  email_owner: z.enum(['person', 'department', 'none']),
  source_number: z.number().int(),
  why: z.string(),
});

const PICK_PROMPT = (category: Category, description: string | null, sources: SearchResult[]) => {
  const { dept, work } = DEPARTMENT_HINTS[category];
  const list = sources.map((s, i) => `[${i + 1}] ${s.title}\nURL: ${s.url}\n${s.content}`).join('\n\n---\n\n');
  return `A Chicago neighborhood app needs to send a resident report to the ONE public official who is responsible for fixing it.

Problem type: ${CATEGORY_LABELS[category]} (${work})${description ? `\nResident's note: ${JSON.stringify(description)}` : ''}
Usual department: ${dept}
Today: ${new Date().toISOString().slice(0, 10)}

Web search results:

${list}

Choose the person who CURRENTLY leads the office responsible for this work (usually the department commissioner, or the head of the specific bureau or division). Rules:
- Use only names that appear in the search results above. Never use outside knowledge to add a name.
- Sources can be old. Prefer the newest information; if a result says someone was replaced or was "acting", prefer the newer holder.
- email: copy an email address exactly as written in the results, either this person's own (email_owner "person") or the department's general inbox (email_owner "department"). If none appears, use null and email_owner "none". Never guess an address.
- source_number: the [number] of the result that best shows this person holds the role.
- why: one short plain sentence a resident would understand, for example "She leads the department that repairs potholes."
- If no suitable official appears in the results, set found to false.`;
};

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ');

async function findContact(category: Category, description: string | null): Promise<EscalationContact | null> {
  const client = getAiClient();
  if (!client || !process.env.TAVILY_API_KEY) return null;

  const sources = await searchSources(category, description);
  if (sources.length === 0) return null;

  let pick: z.infer<typeof PickSchema> | null = null;
  try {
    const res = await client.messages.parse(
      {
        model: 'claude-sonnet-5-5',
        max_tokens: 2048,
        output_config: { effort: 'low', format: zodOutputFormat(PickSchema) },
        messages: [{ role: 'user', content: PICK_PROMPT(category, description, sources) }],
      },
      { timeout: 45_000, maxRetries: 1 },
    );
    if (res.stop_reason === 'refusal') return null;
    pick = res.parsed_output ?? null;
  } catch (err) {
    logAiError('escalate', err);
    return null;
  }
  if (!pick || !pick.found || !pick.name.trim()) return null;

  // Grounding checks: the name and email must really appear in the search results.
  const all = norm(sources.map((s) => `${s.title} ${s.content}`).join(' '));
  const lastName = pick.name.trim().split(/\s+/).pop() ?? '';
  if (!all.includes(norm(pick.name.trim())) && !(lastName.length > 2 && all.includes(norm(lastName)))) {
    console.warn('[escalate] picked name not found in sources; skipping');
    return null;
  }
  let email = pick.email?.trim() || null;
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !all.includes(email.toLowerCase()))) email = null;

  let emailOwner: EscalationContact['emailOwner'] = email ? (pick.email_owner === 'none' ? 'department' : pick.email_owner) : null;
  // No personal email yet: one more search just for this person's public address.
  if (!email || emailOwner !== 'person') {
    const personal = await findPersonalEmail(pick.name.trim(), pick.department.trim());
    if (personal) {
      email = personal;
      emailOwner = 'person';
    }
  }

  const src = sources[pick.source_number - 1] ?? sources[0]!;
  return {
    name: pick.name.trim(),
    role: pick.role.trim(),
    department: pick.department.trim(),
    email,
    emailOwner,
    why: pick.why.trim(),
    sourceUrl: src.url,
    sourceTitle: src.title.replace(/^City of Chicago\s*::\s*/i, '').trim() || src.url,
  };
}

/**
 * Look for the person's own public email in web results. Only an address that
 * literally appears in the results AND contains their last name is accepted.
 */
async function findPersonalEmail(name: string, department: string): Promise<string | null> {
  const last = (name.split(/\s+/).pop() ?? '').toLowerCase().replace(/[^a-z]/g, '');
  if (last.length < 3) return null;
  try {
    const results = await tavily(`"${name}" ${department} email cityofchicago.org`);
    for (const r of results) {
      for (const m of r.content.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
        const addr = m[0].replace(/\.$/, '');
        if (addr.toLowerCase().includes(last)) return addr;
      }
    }
  } catch (err) {
    console.warn(`[escalate] email search failed: ${(err as Error)?.message ?? 'unknown'}`);
  }
  return null;
}

async function contactFor(category: Category, description: string | null): Promise<EscalationContact | null> {
  const key = category; // "other" depends on the note, so it is never cached
  const hit = cache[key];
  if (category !== 'other' && hit && Date.now() - hit.savedAt < CACHE_MS) return hit.contact;
  const contact = await findContact(category, description);
  if (contact && category !== 'other') {
    cache[key] = { contact, savedAt: Date.now() };
    saveCache();
  }
  return contact;
}

// ---------------- the email ----------------

function chicagoTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function buildEmail(r: Report, c: EscalationContact): EscalationEmail {
  const label = CATEGORY_LABELS[r.category];
  const to = c.email ? `${c.name} <${c.email}>` : `${c.name}, ${c.department}`;
  const lines = [
    `Dear ${c.name},`,
    '',
    `${r.votes} Chicago residents have voted up a ${label.toLowerCase()} report on Fix My Block. Public City information lists you as ${c.role}, so we are sending it to you.`,
    '',
    `Problem: ${label}`,
    `Where: ${r.address} (${r.location.lat.toFixed(5)}, ${r.location.lng.toFixed(5)})`,
    `Reported: ${chicagoTime(r.createdAt)} by ${r.reporterName || 'Anonymous'}`,
  ];
  if (r.description) lines.push(`Resident's note: "${r.description}"`);
  lines.push(
    `Votes: ${r.votes} up, ${r.downvotes ?? 0} down`,
    `Current step: ${MILESTONE_LABELS[r.milestone]}`,
  );
  if (r.photoUrl) lines.push(`Photo: ${PUBLIC_URL}${r.photoUrl}`);
  lines.push(
    `Report ID: ${r.id}`,
    '',
    'Could your team take a look? Residents can follow the progress in the app.',
    '',
    'Thank you,',
    'Fix My Block, on behalf of your neighbors',
  );
  return {
    to,
    subject: `${r.votes} neighbors ask for a fix: ${label} at ${r.address}`,
    body: lines.join('\n'),
  };
}

// ---------------- trigger ----------------

const running = new Set<string>();

/**
 * Start the escalation for this report if it has enough up votes and none is
 * done or running. Never throws, never blocks the request: it marks the report
 * "searching" right away and finishes in the background.
 */
export function maybeEscalate(r: Report): void {
  if (r.votes < ESCALATION_VOTES || running.has(r.id) || !escalationEnabled()) return;
  const e = r.escalation;
  if (e?.status === 'sent') return;
  // A "searching" with nothing running is left over from a restart: run it again.
  if (e?.status === 'failed' && Date.now() - Date.parse(e.startedAt) < RETRY_FAILED_MS) return;

  running.add(r.id);
  r.escalation = { status: 'searching', startedAt: new Date().toISOString(), sentAt: null, contact: null, email: null, simulated: true };
  scheduleSave();

  void (async () => {
    try {
      const contact = await contactFor(r.category, r.description);
      const current = getReport(r.id);
      if (!current) return;
      if (!contact) {
        current.escalation = { ...current.escalation!, status: 'failed' };
      } else {
        // Build the email from the report as it is now (vote count may have grown).
        current.escalation = {
          status: 'sent',
          startedAt: current.escalation?.startedAt ?? new Date().toISOString(),
          sentAt: new Date().toISOString(),
          contact,
          email: buildEmail(current, contact),
          simulated: true,
        };
        // Demo only: log that the message WOULD have been sent. Nothing leaves this machine.
        console.log(`[escalate] ${current.id}: email prepared for ${contact.name} (${contact.role}). Not actually sent (demo).`);
      }
      scheduleSave();
    } catch (err) {
      console.warn(`[escalate] failed: ${(err as Error)?.message ?? 'unknown'}`);
      const current = getReport(r.id);
      if (current?.escalation) {
        current.escalation = { ...current.escalation, status: 'failed' };
        scheduleSave();
      }
    } finally {
      running.delete(r.id);
    }
  })();
}
