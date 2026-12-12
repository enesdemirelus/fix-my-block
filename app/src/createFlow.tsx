import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { Category, CheckResponse, LatLng } from './types';

/** In-progress report draft shared by the /create/* screens. Never put base64 in route params. */
export interface Draft {
  photoUri?: string;
  photoBase64?: string; // jpeg, no data: prefix
  /** The reporter chose "Report without a photo". A description is then required. */
  noPhoto?: boolean;
  location?: LatLng;
  address?: string;
  category?: Category;
  description?: string;
  check?: CheckResponse;
}

interface CreateFlowValue {
  draft: Draft;
  update: (p: Partial<Draft>) => void;
  reset: () => void;
}

const CreateFlowContext = createContext<CreateFlowValue | null>(null);

export function CreateFlowProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<Draft>({});
  const update = useCallback((p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p })), []);
  const reset = useCallback(() => setDraft({}), []);
  const value = useMemo(() => ({ draft, update, reset }), [draft, update, reset]);
  return <CreateFlowContext.Provider value={value}>{children}</CreateFlowContext.Provider>;
}

/** True once the photo step is done: a photo was picked, or the reporter chose no photo. */
export function photoStepDone(d: Draft): boolean {
  return d.noPhoto === true || !!d.photoBase64;
}

export function useCreateFlow(): CreateFlowValue {
  const ctx = useContext(CreateFlowContext);
  if (!ctx) throw new Error('useCreateFlow must be used inside CreateFlowProvider');
  return ctx;
}
