// SHARED TYPES — identical copy lives in backend/src/types.ts. Edit both together.

export const MILESTONES = ['reported', 'seen', 'discussed', 'in_progress', 'done'] as const;
export type Milestone = (typeof MILESTONES)[number]; // step number = index + 1

export const MILESTONE_LABELS: Record<Milestone, string> = {
  reported: 'Reported',
  seen: 'Seen',
  discussed: 'Discussed',
  in_progress: 'In progress',
  done: 'Done',
};

export const CATEGORIES = [
  'pothole',
  'streetlight',
  'trash',
  'flooding',
  'tree',
  'abandoned_car',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  pothole: 'Pothole',
  streetlight: 'Streetlight out',
  trash: 'Trash',
  flooding: 'Flooding',
  tree: 'Tree',
  abandoned_car: 'Abandoned car',
  other: 'Other',
};

export type Role = 'resident' | 'gov' | 'guest';

/** Guest: { id: null, role: 'guest', name: 'Anonymous' } — never sent to or stored on the server. */
export interface User {
  id: string | null;
  role: Role;
  name: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Report {
  id: string;
  /** Relative path like "/uploads/abc.jpg", or null for a report sent without a photo. Client prefixes API_URL (see photoUrl() in api.ts). */
  photoUrl: string | null;
  location: LatLng;
  address: string;
  category: Category;
  description: string | null;
  reporterId: string | null;
  /** "Anonymous" for guest reports. */
  reporterName: string;
  createdAt: string; // ISO
  milestone: Milestone;
  milestoneUpdatedAt: string; // ISO
  /** Up votes ("this needs fixing"). */
  votes: number;
  /** Down votes ("not a real problem / already fixed / reported by mistake"). */
  downvotes: number;
  /** Server-only. Never sent to the client. */
  voterIds: string[];
  /** Server-only. Never sent to the client. */
  downvoterIds: string[];
  /** Set once the report reaches ESCALATION_VOTES up votes. */
  escalation?: Escalation | null;
}

/** At this many up votes, the report is sent to the official in charge. */
export const ESCALATION_VOTES = 15;

/** The public official found (via Tavily web search + Claude) to be in charge of this kind of problem. */
export interface EscalationContact {
  name: string;
  role: string;
  department: string;
  /** Public email found in the sources, or null. Never guessed. */
  email: string | null;
  /** Whether the email is the person's own or the department's general inbox. */
  emailOwner: 'person' | 'department' | null;
  /** One short sentence: why this person. */
  why: string;
  sourceUrl: string;
  sourceTitle: string;
}

export interface EscalationEmail {
  to: string;
  subject: string;
  body: string;
}

export interface Escalation {
  status: 'searching' | 'sent' | 'failed';
  startedAt: string; // ISO
  sentAt: string | null; // ISO
  contact: EscalationContact | null;
  email: EscalationEmail | null;
  /** Always true: the app never sends real email. The UI shows the message as sent for the demo. */
  simulated: true;
}

export type VoteDirection = 'up' | 'down';

export type PublicReport = Omit<Report, 'voterIds' | 'downvoterIds'> & {
  /** Kept for compatibility: true when myVote === 'up'. */
  hasVoted: boolean;
  /** The current logged-in user's vote (always null for guests: the server knows nothing about them). */
  myVote: VoteDirection | null;
};

/** Net score used for ranking: up minus down. */
export function score(r: Pick<Report, 'votes' | 'downvotes'>): number {
  return r.votes - (r.downvotes ?? 0);
}

export interface LoginRequest {
  role: Role;
}
export interface LoginResponse {
  user: User;
}

export interface NewReportInput {
  /** jpeg, no data: prefix. Optional: "no photo" reports must have a description instead. */
  photoBase64?: string;
  location: LatLng;
  address: string;
  category: Category;
  description?: string;
}

export type CheckRequest = NewReportInput;

export interface DuplicateMatch {
  report: PublicReport;
  confidence: number; // 0-1
  reason: string;
}

export interface EmergencyResult {
  is_emergency: boolean;
  reason: string;
}

export interface CheckResponse {
  /** null when no match OR when the AI call failed/timed out (never blocks reporting). */
  duplicate: DuplicateMatch | null;
  emergency: EmergencyResult | null;
  /** Check saves the photo once; pass this to POST /reports to avoid re-uploading. */
  photoToken: string | null;
}

export type CreateReportRequest = Omit<NewReportInput, 'photoBase64'> & {
  photoBase64?: string;
  photoToken?: string;
};

export interface ReportResponse {
  report: PublicReport;
}
export interface ReportsResponse {
  reports: PublicReport[];
}
export type UpvoteResponse = ReportResponse;

/**
 * POST /reports/:id/vote
 * `previous` is only read for guests (no identity on the server), so a guest can switch
 * their vote within one app session without double counting.
 */
export interface VoteRequest {
  direction: VoteDirection;
  previous?: VoteDirection | null;
}

export interface MilestoneRequest {
  milestone: Milestone;
}

export interface ApiError {
  error: string;
}
