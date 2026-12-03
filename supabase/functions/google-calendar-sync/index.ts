import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' };
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: jsonHeaders });

const actions = {
  find_event: {
    url: 'https://app-bp8lmqiqtnup-api-connect-google-calendar-find-event.gateway.appmedo.com/',
    callers: 'authenticated',
  },
  list_calendars: {
    url: 'https://app-bp8lmqiqtnup-api-connect-google-calendar-list-calendars.gateway.appmedo.com/',
    callers: 'public',
  },
  list_events: {
    url: 'https://app-bp8lmqiqtnup-api-connect-google-calendar-list-events.gateway.appmedo.com/',
    callers: 'authenticated',
  },
  create_event: {
    url: 'https://app-bp8lmqiqtnup-api-connect-google-calendar-create-event.gateway.appmedo.com/',
    callers: 'authenticated',
  },
  update_event: {
    url: 'https://app-bp8lmqiqtnup-api-connect-google-calendar-update-event.gateway.appmedo.com/',
    callers: 'authenticated',
  },
  delete_event: {
    url: 'https://app-bp8lmqiqtnup-api-connect-google-calendar-delete-event.gateway.appmedo.com/',
    callers: 'authenticated',
  },
} as const;

type ActionName = keyof typeof actions;

const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_WINDOW_MS = 31 * 24 * 60 * 60 * 1000;

const isText = (value: unknown, max = 500): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

const validWindow = (min: unknown, max: unknown): boolean => {
  if (!isText(min, 40) || !isText(max, 40)) return false;
  const start = Date.parse(min);
  const end = Date.parse(max);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return false;
  return end - start <= MAX_WINDOW_MS;
};

function validateArguments(action: ActionName, args: Record<string, unknown>): string | null {
  switch (action) {
    case 'list_calendars':
      return null;
    case 'list_events':
      if (!validWindow(args.timeMin, args.timeMax)) return 'Janela de datas inválida (máximo de 31 dias).';
      if (args.calendarIds !== undefined) {
        if (
          !Array.isArray(args.calendarIds) ||
          args.calendarIds.length > 20 ||
          args.calendarIds.some((id) => !isText(id, 200))
        ) {
          return 'Lista de calendários inválida.';
        }
      }
      return null;
    case 'find_event':
      if (!isText(args.query, 200)) return 'Consulta inválida.';
      if (args.timeMin !== undefined || args.timeMax !== undefined) {
        if (!validWindow(args.timeMin, args.timeMax)) return 'Janela de datas inválida.';
      }
      return null;
    case 'create_event':
      if (!isText(args.summary, 500)) return 'Título obrigatório.';
      if (!isText(args.startDateTime, 40) || !isText(args.endDateTime, 40) || !isText(args.timezone, 80)) {
        return 'Datas e fuso horário obrigatórios.';
      }
      if (Date.parse(args.startDateTime) >= Date.parse(args.endDateTime)) return 'O fim deve ser após o início.';
      if (args.description !== undefined && !isText(args.description, 2000)) return 'Descrição inválida.';
      if (args.location !== undefined && !isText(args.location, 500)) return 'Local inválido.';
      if (args.attendees !== undefined && (!Array.isArray(args.attendees) || args.attendees.length > 50)) {
        return 'Convidados inválidos.';
      }
      return null;
    case 'update_event':
      if (!isText(args.eventId, 300)) return 'eventId obrigatório.';
      if ((args.startDateTime === undefined) !== (args.endDateTime === undefined)) {
        return 'Início e fim devem ser enviados juntos.';
      }
      if (args.startDateTime !== undefined) {
        if (!isText(args.startDateTime, 40) || !isText(args.endDateTime, 40) || !isText(args.timezone, 80)) {
          return 'Datas e fuso horário obrigatórios.';
        }
        if (Date.parse(args.startDateTime) >= Date.parse(args.endDateTime)) return 'O fim deve ser após o início.';
      }
      return null;
    case 'delete_event':
      if (!isText(args.eventId, 300)) return 'eventId obrigatório.';
      if (args.confirm !== true) return 'Confirmação obrigatória.';
      return null;
    default:
      return 'Ação inválida.';
  }
}

function projectEvent(event: any) {
  return {
    id: typeof event?.id === 'string' ? event.id : '',
    summary: typeof event?.summary === 'string' ? event.summary : '(Sem título)',
    description: typeof event?.description === 'string' ? event.description : null,
    location: typeof event?.location === 'string' ? event.location : null,
    start: event?.start?.dateTime ?? event?.start?.date ?? null,
    end: event?.end?.dateTime ?? event?.end?.date ?? null,
    timeZone: event?.start?.timeZone ?? null,
    htmlLink: typeof event?.htmlLink === 'string' ? event.htmlLink : null,
    status: typeof event?.status === 'string' ? event.status : null,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
  }

  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > MAX_REQUEST_BYTES) {
      return jsonResponse({ ok: false, error: { code: 'REQUEST_TOO_LARGE' } }, 413);
    }

    let payload: any;
    try {
      payload = JSON.parse(raw);
    } catch {
      return jsonResponse({ ok: false, error: { code: 'INVALID_JSON' } }, 400);
    }

    const action = payload?.action as ActionName;
    const requestArguments =
      payload?.arguments && typeof payload.arguments === 'object' && !Array.isArray(payload.arguments)
        ? (payload.arguments as Record<string, unknown>)
        : {};

    if (!Object.hasOwn(actions, action as string)) {
      return jsonResponse({ ok: false, error: { code: 'ACTION_NOT_ALLOWED' } }, 400);
    }
    const entry = actions[action];

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ ok: false, error: { code: 'SERVER_MISCONFIGURED' } }, 500);
    }

    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const {
      data: { user },
    } = await supabase.auth.getUser(jwt);
    const signedIn = Boolean(user) && user?.is_anonymous !== true;

    if (entry.callers === 'authenticated' && !signedIn) {
      return jsonResponse({ ok: false, error: { code: 'LOGIN_REQUIRED' } }, 401);
    }

    const validationError = validateArguments(action, requestArguments);
    if (validationError) {
      return jsonResponse({ ok: false, error: { code: 'INVALID_ARGUMENTS', message: validationError } }, 400);
    }

    const gatewayJwt = Deno.env.get('INTEGRATIONS_API_KEY');
    const connection = Deno.env.get('MEDO_CONNECT_GOOGLE_CALENDAR');
    if (!gatewayJwt || !connection) {
      return jsonResponse({ ok: false, error: { code: 'CONNECTION_REQUIRED' } }, 503);
    }

    const response = await fetch(entry.url, {
      method: 'POST',
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        'X-Gateway-Authorization': `Bearer ${gatewayJwt}`,
      },
      body: JSON.stringify({ connected_account_id: connection, arguments: requestArguments }),
    });

    if (!response.ok) {
      console.error(JSON.stringify({ connectFailure: { status: response.status } }));
      return jsonResponse({ ok: false, error: { code: 'PROVIDER_ERROR' } }, response.status === 429 ? 429 : 502);
    }

    const text = await response.text();
    if (new TextEncoder().encode(text).length > MAX_RESPONSE_BYTES) {
      return jsonResponse({ ok: false, error: { code: 'PROVIDER_RESPONSE_TOO_LARGE' } }, 502);
    }

    let result: any;
    try {
      result = JSON.parse(text);
    } catch {
      return jsonResponse({ ok: false, error: { code: 'PROVIDER_INVALID_RESPONSE' } }, 502);
    }

    if (!result || typeof result !== 'object' || Array.isArray(result) || typeof result.successful !== 'boolean') {
      return jsonResponse({ ok: false, error: { code: 'PROVIDER_INVALID_RESPONSE' } }, 502);
    }

    if (!result.successful) {
      const failure = (result.error && typeof result.error === 'object' ? result.error : {}) as {
        code?: unknown;
        reason?: unknown;
        detail?: unknown;
      };
      const reason = failure.reason === 'INVALID_ARGUMENTS' ? 'INVALID_ARGUMENTS' : 'PROVIDER_ERROR';
      console.error(
        JSON.stringify({
          connectFailure: {
            code: typeof failure.code === 'string' ? failure.code : null,
            reason,
            detail: typeof failure.detail === 'string' ? failure.detail : null,
            contentTrust: 'untrusted_provider_content',
          },
        })
      );
      return jsonResponse({ ok: false, error: { code: 'PROVIDER_ERROR', reason } }, 502);
    }

    const data = result.data ?? {};
    let projected: unknown = null;

    if (action === 'list_calendars') {
      const items = Array.isArray(data.items) ? data.items : Array.isArray(data.calendars) ? data.calendars : [];
      projected = items.map((calendar: any) => ({
        id: typeof calendar?.id === 'string' ? calendar.id : '',
        summary: typeof calendar?.summary === 'string' ? calendar.summary : '(Sem nome)',
        primary: Boolean(calendar?.primary),
        timeZone: typeof calendar?.timeZone === 'string' ? calendar.timeZone : null,
        backgroundColor: typeof calendar?.backgroundColor === 'string' ? calendar.backgroundColor : null,
      }));
    } else if (action === 'list_events' || action === 'find_event') {
      const items = Array.isArray(data.items) ? data.items : Array.isArray(data.events) ? data.events : [];
      projected = items.map(projectEvent);
    } else if (action === 'create_event' || action === 'update_event') {
      projected = projectEvent(data.event ?? data);
    } else if (action === 'delete_event') {
      projected = { deleted: true };
    }

    return jsonResponse({ ok: true, data: projected });
  } catch (error) {
    console.error(
      JSON.stringify({
        connectFailure: {
          code: 'UNEXPECTED',
          detail: error instanceof Error ? error.message : 'unknown',
        },
      })
    );
    return jsonResponse({ ok: false, error: { code: 'PROVIDER_ERROR' } }, 502);
  }
});
