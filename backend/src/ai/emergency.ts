import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { CATEGORY_LABELS, type Category, type EmergencyResult } from '../types.js';
import { detectMediaType } from '../photos.js';
import { getAiClient, logAiError, MAX_AI_IMAGE_BYTES } from './client.js';

const EmergencySchema = z.object({
  is_emergency: z.boolean(),
  reason: z.string(),
});

/**
 * Words that mean a PERSON may be in danger right now. These always show the
 * 911 screen, whatever the AI says and even if the AI is down or refuses:
 * a false alarm costs one tap ("Not an emergency"), a miss could cost a life.
 */
const PERSON_IN_DANGER: { re: RegExp; reason: string }[] = [
  { re: /\b(rap(e|ed|es|ing|ist)|sexual(ly)? assault\w*|molest\w*)\b/i, reason: 'Your note says someone is being sexually assaulted.' },
  { re: /\b(assault\w*|attack(ed|ing)?|beat(ing)? (me|him|her|them|up)|being beaten|stab(bed|bing)?|shot|shoot(ing|er)?|gun(s|man|fire|point)?|knife|kidnap\w*|abduct\w*|domestic violence|hitting me|hurting me|chok(e|ed|ing) me)\b/i, reason: 'Your note says someone is being attacked or threatened.' },
  { re: /\b(break[- ]?in|breaking in|someone (is )?in my (house|home|apartment)|intruder|robb(ed|ery|ing)|mugg(ed|ing))\b/i, reason: 'Your note describes a crime happening now.' },
  { re: /\b(not breathing|can'?t breathe|unconscious|unresponsive|heart attack|stroke|seizure|overdos\w*|od'?ing|bleeding|drowning|collapsed)\b/i, reason: 'Your note describes a medical emergency.' },
  { re: /\b(suicid\w*|kill (my|him|her)self|end my life|want to die)\b/i, reason: 'Your note says someone may be in danger of hurting themselves.' },
  { re: /\b(help me|i('| a)?m in danger|someone help|call (the )?police|follow(ing|ed) me)\b/i, reason: 'Your note says someone needs help right now.' },
];

export function personInDanger(description: string | undefined | null): string | null {
  if (!description) return null;
  return PERSON_IN_DANGER.find((k) => k.re.test(description))?.reason ?? null;
}

const KEYWORDS: { re: RegExp; reason: string }[] = [
  { re: /\b(fire|flames?|smoke|burning)\b/i, reason: 'Your note mentions fire or smoke.' },
  { re: /\bgas\b.*\b(smell|leak)|\b(smell|leak)\w*\b.*\bgas\b/i, reason: 'Your note mentions a gas smell or leak.' },
  { re: /\b(power|electric\w*)\s*lines?\b|\bwires?\s*(down|sparking)|\b(downed|live|sparking)\s*wires?\b/i, reason: 'Your note mentions a downed or sparking power line.' },
  { re: /\b(injur\w*|hurt|bleeding|unconscious)\b/i, reason: 'Your note mentions someone hurt.' },
  { re: /\b(crash|collision)\b/i, reason: 'Your note mentions a crash.' },
  { re: /\btrapped\b/i, reason: 'Your note mentions someone trapped.' },
];

function keywordHit(description: string | undefined | null): string | null {
  if (!description) return null;
  return KEYWORDS.find((k) => k.re.test(description))?.reason ?? null;
}

const PROMPT = (category: Category, description: string | null, hint: string | null, hasPhoto: boolean) => `You are screening a ${hasPhoto ? 'photo' : 'text-only report (the reporter sent no photo)'} submitted to a Chicago neighborhood issue-reporting app (like 311).
Decide if the ${hasPhoto ? 'photo shows' : 'report describes'} an EMERGENCY: immediate danger to people right now, where the person should call 911 instead of filing a report.

Emergencies: fire or smoke, a downed or sparking power line (including wires lying on the ground, a street, a car, or a fence), a person injured, a gas smell or leak, a car crash with injuries or blocking traffic, flooding with people or cars trapped, any violence or crime happening now (assault, sexual assault, someone attacked, threatened, followed, robbed, a weapon, a break-in), a medical emergency (not breathing, unconscious, overdose, heavy bleeding), or someone at risk of hurting themselves.
The reporter's words count as much as the photo: if the note says a person is in danger right now, it IS an emergency even if the photo shows something ordinary. When unsure whether a person is in danger, say it is an emergency.
NOT emergencies: ordinary potholes, trash or dumping, a dark or broken streetlight, a fallen tree or branch that is NOT on wires, an abandoned car, ordinary standing water, graffiti.

Reporter's category: ${CATEGORY_LABELS[category]}
Reporter's note: ${description ? JSON.stringify(description) : '(none)'}${hint ? `\nNote: the reporter's text may hint at danger (${hint}). ${hasPhoto ? 'Use the photo to judge.' : 'Judge from the words; when unsure whether people are in danger right now, say it is an emergency.'}` : ''}

Return is_emergency, and reason: one short plain-language sentence a resident would understand (for example "${hasPhoto ? 'The photo shows' : 'You describe'} a power line lying across the road.").`;

export async function checkEmergency(
  photo: Buffer | null,
  category: Category,
  description: string | null,
): Promise<EmergencyResult | null> {
  // A person in danger: always the 911 screen. No AI call needed, nothing can veto it.
  const danger = personInDanger(description);
  if (danger) return { is_emergency: true, reason: danger };

  const hint = keywordHit(description);
  const keywordFallback = hint ? { is_emergency: true, reason: hint } : null;

  const client = getAiClient();
  if (!client) return keywordFallback;
  let image: { type: 'image'; source: { type: 'base64'; media_type: NonNullable<ReturnType<typeof detectMediaType>>; data: string } } | null = null;
  if (photo) {
    if (photo.length > MAX_AI_IMAGE_BYTES) return keywordFallback;
    const mediaType = detectMediaType(photo);
    if (!mediaType) return keywordFallback;
    image = { type: 'image', source: { type: 'base64', media_type: mediaType, data: photo.toString('base64') } };
  } else if (!description) {
    return null; // nothing to judge
  }

  try {
    const res = await client.messages.parse(
      {
        model: 'claude-haiku-5-5',
        max_tokens: 1024,
        output_config: { effort: 'low', format: zodOutputFormat(EmergencySchema) },
        messages: [
          {
            role: 'user',
            content: [
              ...(image ? [image] : []),
              { type: 'text' as const, text: PROMPT(category, description, hint, !!image) },
            ],
          },
        ],
      },
      { timeout: 8_000, maxRetries: 0 },
    );
    if (res.stop_reason === 'refusal' || !res.parsed_output) return keywordFallback;
    return { is_emergency: res.parsed_output.is_emergency, reason: res.parsed_output.reason };
  } catch (err) {
    logAiError('emergency', err);
    return keywordFallback;
  }
}
