import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { CATEGORY_LABELS, type Category, type LatLng, type Report } from '../types.js';
import { distanceMeters } from '../geo.js';
import { detectMediaType, readPhotoByUrl } from '../photos.js';
import { getAiClient, logAiError, MAX_AI_IMAGE_BYTES } from './client.js';

export const DUPLICATE_RADIUS_M = 150;
const MAX_CANDIDATES = 3;
const MIN_CONFIDENCE = 0.6;

/** Categories a resident might plausibly pick for the same physical problem. 'other' relates to everything. */
const RELATED: Record<Category, Category[]> = {
  pothole: ['pothole', 'flooding'], // water-filled potholes / sunken pavement
  flooding: ['flooding', 'pothole', 'tree'], // clogged drains, storm debris
  tree: ['tree', 'streetlight', 'flooding'], // branches on lights / storm damage
  streetlight: ['streetlight', 'tree'],
  trash: ['trash', 'abandoned_car'], // dumped junk vs. derelict vehicle
  abandoned_car: ['abandoned_car', 'trash'],
  other: ['pothole', 'streetlight', 'trash', 'flooding', 'tree', 'abandoned_car', 'other'],
};

export function isRelated(a: Category, b: Category): boolean {
  return a === 'other' || b === 'other' || RELATED[a].includes(b);
}

export function findCandidates(all: Report[], location: LatLng, category: Category): Report[] {
  return all
    .filter((r) => r.milestone !== 'done' && isRelated(category, r.category))
    .map((r) => ({ r, d: distanceMeters(location, r.location) }))
    .filter((x) => x.d <= DUPLICATE_RADIUS_M)
    .sort((a, b) => a.d - b.d)
    .slice(0, MAX_CANDIDATES)
    .map((x) => x.r);
}

const DuplicateSchema = z.object({
  same_issue: z.boolean(),
  confidence: z.number(),
  reason: z.string(),
});

export interface NewIssue {
  photo: Buffer;
  location: LatLng;
  address: string;
  category: Category;
  description: string | null;
}

const describe = (address: string, category: Category, description: string | null) =>
  `Address: ${address}\nCategory: ${CATEGORY_LABELS[category]}\nNote: ${description ? JSON.stringify(description) : '(none)'}`;

async function compare(existing: Report, issue: NewIssue): Promise<{ same: boolean; confidence: number; reason: string } | null> {
  const client = getAiClient();
  if (!client) return null;
  const existingPhoto = await readPhotoByUrl(existing.photoUrl);
  if (!existingPhoto || existingPhoto.length > MAX_AI_IMAGE_BYTES) return null;
  const typeA = detectMediaType(existingPhoto);
  const typeB = detectMediaType(issue.photo);
  if (!typeA || !typeB) return null;

  const distance = Math.round(distanceMeters(existing.location, issue.location));
  try {
    const res = await client.messages.parse(
      {
        model: 'claude-sonnet-5-5',
        max_tokens: 1024,
        output_config: { effort: 'low', format: zodOutputFormat(DuplicateSchema) },
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Photo A: existing report' },
              { type: 'image', source: { type: 'base64', media_type: typeA, data: existingPhoto.toString('base64') } },
              { type: 'text', text: 'Photo B: new report' },
              { type: 'image', source: { type: 'base64', media_type: typeB, data: issue.photo.toString('base64') } },
              {
                type: 'text',
                text: `You help a Chicago neighborhood issue-reporting app avoid duplicate reports.
Judge whether Photo A and Photo B show the SAME physical problem at the SAME spot (for example the same pothole, the same broken light, the same pile of trash), possibly photographed from a different angle, distance, or time of day.
Different problems of the same type nearby (a different pothole down the block) are NOT the same issue.

Existing report (Photo A):
${describe(existing.address, existing.category, existing.description)}

New report (Photo B):
${describe(issue.address, issue.category, issue.description)}

The two GPS locations are about ${distance} m apart (phone GPS can be off by 10-50 m).

Return same_issue, confidence from 0 to 1, and reason: one short plain sentence a resident would understand.`,
              },
            ],
          },
        ],
      },
      { timeout: 10_000, maxRetries: 0 },
    );
    if (res.stop_reason === 'refusal' || !res.parsed_output) return null;
    const out = res.parsed_output;
    return { same: out.same_issue, confidence: Math.max(0, Math.min(1, out.confidence)), reason: out.reason };
  } catch (err) {
    logAiError('duplicate', err);
    return null;
  }
}

/** Returns the best matching existing report, or null (no match, AI disabled, or AI failure). */
export async function findDuplicate(
  all: Report[],
  issue: NewIssue,
): Promise<{ report: Report; confidence: number; reason: string } | null> {
  if (!getAiClient() || issue.photo.length > MAX_AI_IMAGE_BYTES) return null;
  const candidates = findCandidates(all, issue.location, issue.category);
  if (candidates.length === 0) return null;

  const results = await Promise.allSettled(candidates.map((c) => compare(c, issue)));
  let best: { report: Report; confidence: number; reason: string } | null = null;
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled' || !r.value || !r.value.same || r.value.confidence < MIN_CONFIDENCE) return;
    if (!best || r.value.confidence > best.confidence) {
      best = { report: candidates[i]!, confidence: r.value.confidence, reason: r.value.reason };
    }
  });
  return best;
}
