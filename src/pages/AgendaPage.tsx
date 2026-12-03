import { useCallback, useEffect, useMemo, useState } from 'react';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';
import {
  CONNECTION_HINT,
  GoogleCalendarError,
  getBrowserTimeZone,
  googleCalendarRequest,
  isConnectionRequired,
  type GoogleCalendarEvent,
  type GoogleCalendarInfo,
} from '@/lib/googleCalendar';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  WifiOff,
} from 'lucide-react';

const PERIODOS = [
  { value: '7', label: 'Próximos 7 dias' },
  { value: '15', label: 'Próximos 15 dias' },
  { value: '30', label: 'Próximos 30 dias' },
];

const emptyForm = {
  summary: '',
  date: '',
  start: '',
  end: '',
  location: '',
  description: '',
};

const isAllDay = (value: string | null) => Boolean(value && value.length === 10);

const formatDay = (value: string) => {
  const date = new Date(isAllDay(value) ? `${value}T12:00:00` : value);
  return date.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
};

const formatTime = (value: string | null) => {
  if (!value || isAllDay(value)) return 'Dia inteiro';
  return new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

const AgendaPage = () => {
  const [events, setEvents] = useState<GoogleCalendarEvent[]>([]);
  const [calendars, setCalendars] = useState<GoogleCalendarInfo[]>([]);
  const [periodo, setPeriodo] = useState('30');
  const [calendarId, setCalendarId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [connectionRequired, setConnectionRequired] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setConnectionRequired(false);
    setErrorMessage(null);
    try {
      const cals = await googleCalendarRequest<GoogleCalendarInfo[]>('list_calendars');
      const calendarList = Array.isArray(cals) ? cals : [];
      setCalendars(calendarList);

      const now = new Date();
      const end = new Date(now.getTime() + Number(periodo) * 24 * 60 * 60 * 1000);
      const args: Record<string, unknown> = {
        timeMin: now.toISOString(),
        timeMax: end.toISOString(),
      };
      if (calendarId !== 'all') {
        args.calendarIds = [calendarId];
      } else if (calendarList.length > 0) {
        args.calendarIds = calendarList.slice(0, 20).map((calendar) => calendar.id);
      }

      const evs = await googleCalendarRequest<GoogleCalendarEvent[]>('list_events', args);
      setEvents(Array.isArray(evs) ? evs : []);
    } catch (error) {
      if (isConnectionRequired(error)) {
        setConnectionRequired(true);
        setEvents([]);
      } else if (error instanceof GoogleCalendarError && error.code === 'LOGIN_REQUIRED') {
        setErrorMessage('Sessão expirada. Faça login novamente.');
      } else {
        setErrorMessage('Não foi possível carregar os eventos do Google Agenda.');
      }
    } finally {
      setLoading(false);
    }
  }, [periodo, calendarId]);

  useEffect(() => {
    load();
  }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<string, GoogleCalendarEvent[]>();
    [...events]
      .sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''))
      .forEach((event) => {
        if (!event.start) return;
        const key = event.start.slice(0, 10);
        const list = map.get(key) ?? [];
        list.push(event);
        map.set(key, list);
      });
    return Array.from(map.entries());
  }, [events]);

  const handleCreate = async () => {
    if (!form.summary.trim() || !form.date || !form.start || !form.end) {
      toast.error('Preencha título, data e horários.');
      return;
    }
    const start = new Date(`${form.date}T${form.start}:00`);
    const end = new Date(`${form.date}T${form.end}:00`);
    if (end <= start) {
      toast.error('O horário final deve ser após o inicial.');
      return;
    }

    setSaving(true);
    try {
      await googleCalendarRequest('create_event', {
        summary: form.summary.trim(),
        description: form.description.trim() || undefined,
        location: form.location.trim() || undefined,
        startDateTime: start.toISOString(),
        endDateTime: end.toISOString(),
        timezone: getBrowserTimeZone(),
      });
      toast.success('Compromisso criado no Google Agenda!');
      setDialogOpen(false);
      setForm(emptyForm);
      await load();
    } catch (error) {
      if (isConnectionRequired(error)) {
        toast.error('Google Agenda não conectado', { description: CONNECTION_HINT, duration: 9000 });
      } else {
        toast.error('Não foi possível criar o compromisso.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <MainLayout>
      <div className="space-y-4 max-w-4xl">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-primary" />
              Agenda Google
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Compromissos sincronizados com o Google Calendar · fuso {getBrowserTimeZone()}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={load} disabled={loading}>
              <RefreshCw className={loading ? 'w-3.5 h-3.5 animate-spin' : 'w-3.5 h-3.5'} />
              Atualizar
            </Button>
            <Button size="sm" className="h-8 text-xs gap-1.5" onClick={() => setDialogOpen(true)}>
              <CalendarPlus className="w-3.5 h-3.5" />
              Novo compromisso
            </Button>
          </div>
        </div>

        {connectionRequired && (
          <Card className="border-warning/40 bg-warning/5 shadow-card">
            <CardContent className="p-4 flex flex-col md:flex-row md:items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
                <WifiOff className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">Conecte o Google Agenda</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{CONNECTION_HINT}</p>
              </div>
              <Button variant="outline" size="sm" className="h-8 text-xs shrink-0" onClick={load}>
                Já conectei, tentar novamente
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col md:flex-row gap-2">
          <select
            value={periodo}
            onChange={(event) => setPeriodo(event.target.value)}
            className="h-9 w-full md:w-48 text-xs rounded-md border border-input bg-background px-3"
          >
            {PERIODOS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={calendarId}
            onChange={(event) => setCalendarId(event.target.value)}
            className="h-9 w-full md:w-64 text-xs rounded-md border border-input bg-background px-3"
          >
            <option value="all">Todos os calendários</option>
            {calendars.map((calendar) => (
              <option key={calendar.id} value={calendar.id}>
                {calendar.summary}
                {calendar.primary ? ' (principal)' : ''}
              </option>
            ))}
          </select>
        </div>

        {errorMessage && (
          <Card className="border-destructive/40 bg-destructive/5 shadow-card">
            <CardContent className="p-4 text-sm text-destructive">{errorMessage}</CardContent>
          </Card>
        )}

        <Card className="shadow-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="py-12 flex flex-col items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin" />
                Carregando agenda...
              </div>
            ) : grouped.length === 0 ? (
              <div className="py-12 text-center">
                <CalendarDays className="w-8 h-8 mx-auto text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground mt-2">Nenhum compromisso no período selecionado</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Sincronize reservas e agendamentos ou crie um novo compromisso.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {grouped.map(([day, dayEvents]) => (
                  <div key={day}>
                    <div className="px-4 py-2 bg-muted/40">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {formatDay(day)}
                      </p>
                    </div>
                    <div className="divide-y divide-border/60">
                      {dayEvents.map((event) => (
                        <div key={event.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                          <div className="w-16 shrink-0 pt-0.5">
                            <p className="text-xs font-semibold text-foreground">{formatTime(event.start)}</p>
                            <p className="text-[10px] text-muted-foreground">{formatTime(event.end)}</p>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-foreground truncate">{event.summary}</p>
                              {event.status === 'cancelled' && (
                                <Badge variant="outline" className="text-[10px] border-destructive/40 text-destructive shrink-0">
                                  Cancelado
                                </Badge>
                              )}
                            </div>
                            {event.location && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">{event.location}</span>
                              </p>
                            )}
                            {event.description && (
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{event.description}</p>
                            )}
                          </div>
                          {event.htmlLink && (
                            <a
                              href={event.htmlLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 text-muted-foreground hover:text-primary p-1"
                              title="Abrir no Google Agenda"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-primary" />
              Novo compromisso
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Título *</Label>
              <Input
                value={form.summary}
                onChange={(event) => setForm((current) => ({ ...current, summary: event.target.value }))}
                placeholder="Ex: Reunião com fornecedor"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Data *</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                className="h-9 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Início *</Label>
                <Input
                  type="time"
                  value={form.start}
                  onChange={(event) => setForm((current) => ({ ...current, start: event.target.value }))}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Fim *</Label>
                <Input
                  type="time"
                  value={form.end}
                  onChange={(event) => setForm((current) => ({ ...current, end: event.target.value }))}
                  className="h-9 text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Local</Label>
              <Input
                value={form.location}
                onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                placeholder="Endereço ou sala"
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Descrição</Label>
              <Input
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                placeholder="Detalhes do compromisso"
                className="h-9 text-xs"
              />
            </div>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Fuso horário: {getBrowserTimeZone()}
            </p>
            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button className="flex-1" disabled={saving} onClick={handleCreate}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <CalendarPlus className="w-4 h-4 mr-1" />}
                Criar evento
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default AgendaPage;
