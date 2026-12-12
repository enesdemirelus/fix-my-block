import { getCurrentUser } from './session';
import type {
  CheckRequest,
  CheckResponse,
  CreateReportRequest,
  LoginResponse,
  Milestone,
  PublicReport,
  ReportResponse,
  ReportsResponse,
  Role,
  User,
  VoteDirection,
} from './types';

/**
 * Simulator: localhost works. Physical device: set EXPO_PUBLIC_API_URL=http://<your-LAN-IP>:4000
 * Hosted web build (served by the backend itself): same origin.
 */
function defaultApiUrl(): string {
  const loc = typeof window !== 'undefined' ? window.location : undefined;
  if (loc && loc.hostname && loc.hostname !== 'localhost' && loc.hostname !== '127.0.0.1') return loc.origin;
  return 'http://localhost:4000';
}
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || defaultApiUrl()).replace(/\/$/, '');

/** Error with a plain-language message safe to show to the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const NETWORK_MSG = "We can't reach the server right now. Check your internet and try again.";

async function request<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const user = getCurrentUser();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (user?.id) headers['X-User-Id'] = user.id;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 20000);
  let res: Response;
  try {
    res = await fetch(API_URL + path, { ...init, headers, signal: controller.signal });
  } catch {
    throw new ApiError(NETWORK_MSG, 0);
  } finally {
    clearTimeout(timer);
  }
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // ignore
  }
  if (!res.ok) {
    throw new ApiError(body?.error ?? 'Something went wrong. Please try again.', res.status);
  }
  return body as T;
}

export function photoUrl(r: Pick<PublicReport, 'photoUrl'> | string | null): string {
  const p = typeof r === 'string' || r === null ? r : r.photoUrl;
  if (!p) return '';
  return p.startsWith('http') ? p : API_URL + p;
}

/** Web pickers/manipulators may return a data: URI; the server wants bare base64. */
function bareBase64<T extends { photoBase64?: string }>(input: T): T {
  if (input.photoBase64?.startsWith('data:')) {
    return { ...input, photoBase64: input.photoBase64.slice(input.photoBase64.indexOf(',') + 1) };
  }
  return input;
}

export const api = {
  /** Guest never hits the server: no data collected. */
  async login(role: Role): Promise<User> {
    if (role === 'guest') return { id: null, role: 'guest', name: 'Anonymous' };
    const r = await request<LoginResponse>('/login', { method: 'POST', body: JSON.stringify({ role }) });
    return r.user;
  },

  async listReports(sort?: 'votes'): Promise<PublicReport[]> {
    const r = await request<ReportsResponse>('/reports' + (sort ? `?sort=${sort}` : ''));
    return r.reports;
  },

  async getReport(id: string): Promise<PublicReport> {
    return (await request<ReportResponse>(`/reports/${id}`)).report;
  },

  /** Duplicate + emergency check. Never throws: on any failure returns an empty result so reporting continues. */
  async checkReport(input: CheckRequest): Promise<CheckResponse> {
    try {
      return await request<CheckResponse>('/reports/check', {
        method: 'POST',
        body: JSON.stringify(bareBase64(input)),
        timeoutMs: 25000,
      });
    } catch {
      return { duplicate: null, emergency: null, photoToken: null };
    }
  },

  async createReport(input: CreateReportRequest): Promise<PublicReport> {
    return (
      await request<ReportResponse>('/reports', { method: 'POST', body: JSON.stringify(bareBase64(input)), timeoutMs: 30000 })
    ).report;
  },

  async upvote(id: string): Promise<PublicReport> {
    return (await request<ReportResponse>(`/reports/${id}/upvote`, { method: 'POST' })).report;
  },

  /** Vote up or down. `previous` is only used for guests (server keeps no guest identity). */
  async vote(id: string, direction: VoteDirection, previous?: VoteDirection | null): Promise<PublicReport> {
    return (
      await request<ReportResponse>(`/reports/${id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ direction, previous: previous ?? null }),
      })
    ).report;
  },

  async setMilestone(id: string, milestone: Milestone): Promise<PublicReport> {
    return (
      await request<ReportResponse>(`/reports/${id}/milestone`, {
        method: 'PATCH',
        body: JSON.stringify({ milestone }),
      })
    ).report;
  },
};
