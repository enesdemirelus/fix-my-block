import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { api } from '../api';
import type { Draft } from '../createFlow';
import type { CheckResponse, CreateReportRequest, PublicReport } from '../types';

export type DoneMode = 'created' | 'voted' | 'same';

/** Address text used when the map could not find a street name. */
export const FALLBACK_ADDRESS = 'Near Chicago';

export const LOST_DRAFT_MSG = 'Your report was lost. Please start again.';

/** Build the POST /reports body. Uses the photo token from /check if we have one (no re-upload). */
export function buildCreateRequest(draft: Draft, check?: CheckResponse | null): CreateReportRequest | null {
  const hasPhoto = !!draft.photoBase64 || !!check?.photoToken;
  if (!draft.location || !draft.category) return null;
  if (!hasPhoto && !(draft.noPhoto && draft.description?.trim())) return null;
  const req: CreateReportRequest = {
    location: draft.location,
    // Never send raw coordinates as the address text; the exact spot is in `location`.
    address: draft.address?.trim() || FALLBACK_ADDRESS,
    category: draft.category,
  };
  const description = draft.description?.trim();
  if (description) req.description = description;
  if (check?.photoToken) req.photoToken = check.photoToken;
  else if (draft.photoBase64) req.photoBase64 = draft.photoBase64;
  return req;
}

/** Create the report from the draft. Throws ApiError / Error with a plain-language message. */
export async function createFromDraft(draft: Draft, check?: CheckResponse | null): Promise<PublicReport> {
  const req = buildCreateRequest(draft, check ?? draft.check);
  if (!req) throw new Error(LOST_DRAFT_MSG);
  return api.createReport(req);
}

export function goToDone(mode: DoneMode, report?: Pick<PublicReport, 'id' | 'votes'>) {
  const params: Record<string, string> = { mode };
  if (report) {
    params.id = report.id;
    params.votes = String(report.votes);
  }
  router.replace({ pathname: '/create/done', params });
}

/**
 * The normal finish path (after the emergency screens, or when no emergency):
 * duplicate found -> duplicate screen; otherwise create the report -> done.
 * Throws on create failure (caller shows the error).
 */
export async function finishReport(draft: Draft, check?: CheckResponse | null): Promise<void> {
  const c = check ?? draft.check;
  if (c?.duplicate) {
    router.replace('/create/duplicate');
    return;
  }
  const report = await createFromDraft(draft, c);
  goToDone('created', report);
}

/** Hook wrapper around finishReport with busy/error state and a double-press guard. */
export function useFinishReport(draft: Draft) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await finishReport(draftRef.current);
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong. Please try again.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { run, busy, error };
}
