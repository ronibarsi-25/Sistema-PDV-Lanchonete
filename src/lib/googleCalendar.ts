import { supabase } from '@/db/supabase';

export type GoogleCalendarAction =
  | 'list_calendars'
  | 'list_events'
  | 'find_event'
  | 'create_event'
  | 'update_event'
  | 'delete_event';

export interface GoogleCalendarInfo {
  id: string;
  summary: string;
  primary: boolean;
  timeZone: string | null;
  backgroundColor: string | null;
}

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description: string | null;
  location: string | null;
  start: string | null;
  end: string | null;
  timeZone: string | null;
  htmlLink: string | null;
  status: string | null;
}

export class GoogleCalendarError extends Error {
  code: string;

  constructor(code: string, message?: string) {
    super(message ?? code);
    this.name = 'GoogleCalendarError';
    this.code = code;
  }
}

export const getBrowserTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
  } catch {
    return 'America/Sao_Paulo';
  }
};

export async function googleCalendarRequest<T>(
  action: GoogleCalendarAction,
  args: Record<string, unknown> = {}
): Promise<T> {
  const { data, error } = await supabase.functions.invoke('google-calendar-sync', {
    body: { action, arguments: args },
  });

  if (error) {
    let code = 'PROVIDER_ERROR';
    try {
      const context = (error as { context?: Response }).context;
      const text = await context?.text();
      if (text) {
        const parsed = JSON.parse(text);
        code = parsed?.error?.code ?? code;
      }
    } catch {
      // mantém o código genérico
    }
    throw new GoogleCalendarError(code, error.message);
  }

  if (!data?.ok) {
    throw new GoogleCalendarError(data?.error?.code ?? 'PROVIDER_ERROR', data?.error?.message);
  }

  return data.data as T;
}

export const isConnectionRequired = (error: unknown): boolean =>
  error instanceof GoogleCalendarError && error.code === 'CONNECTION_REQUIRED';

export const CONNECTION_HINT =
  'Abra a aba Skill na barra lateral do editor, localize Calendar e autorize a conta Google. Depois tente novamente.';
