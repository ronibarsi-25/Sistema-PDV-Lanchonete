import { useState } from 'react';
import { CalendarCheck2, CalendarPlus, Loader2, RefreshCw, Unlink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';
import { supabase } from '@/db/supabase';
import {
  CONNECTION_HINT,
  GoogleCalendarError,
  getBrowserTimeZone,
  googleCalendarRequest,
  isConnectionRequired,
  type GoogleCalendarEvent,
} from '@/lib/googleCalendar';

type Tabela = 'reservas_mesa' | 'agendamentos_lavajato';

interface GoogleSyncButtonProps {
  tabela: Tabela;
  registroId: string;
  eventId: string | null;
  titulo: string;
  descricao?: string | null;
  local?: string | null;
  inicioISO: string;
  fimISO: string;
  onChange: (eventId: string | null) => void;
}

export function GoogleSyncButton({
  tabela,
  registroId,
  eventId,
  titulo,
  descricao,
  local,
  inicioISO,
  fimISO,
  onChange,
}: GoogleSyncButtonProps) {
  const [busy, setBusy] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  const handleError = (error: unknown) => {
    if (isConnectionRequired(error)) {
      toast.error('Google Agenda não conectado', { description: CONNECTION_HINT, duration: 9000 });
      return;
    }
    if (error instanceof GoogleCalendarError && error.code === 'LOGIN_REQUIRED') {
      toast.error('Sessão expirada. Faça login novamente.');
      return;
    }
    toast.error('Não foi possível sincronizar com o Google Agenda.');
  };

  const persistEventId = async (id: string | null) => {
    const { error } = await supabase.from(tabela).update({ google_event_id: id }).eq('id', registroId);
    if (error) throw new Error('Evento criado, mas não foi possível salvar o vínculo.');
    onChange(id);
  };

  const buildPayload = () => ({
    summary: titulo,
    description: descricao ?? undefined,
    location: local ?? undefined,
    startDateTime: inicioISO,
    endDateTime: fimISO,
    timezone: getBrowserTimeZone(),
  });

  const handleCreate = async () => {
    setBusy(true);
    try {
      const event = await googleCalendarRequest<GoogleCalendarEvent>('create_event', buildPayload());
      await persistEventId(event.id);
      toast.success('Compromisso sincronizado com o Google Agenda!');
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async () => {
    if (!eventId) return;
    setBusy(true);
    try {
      await googleCalendarRequest<GoogleCalendarEvent>('update_event', { eventId, ...buildPayload() });
      toast.success('Evento atualizado no Google Agenda!');
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  };

  const handleUnlink = async () => {
    if (!eventId) return;
    setBusy(true);
    try {
      await googleCalendarRequest('delete_event', { eventId, confirm: true });
      await persistEventId(null);
      setConfirmUnlink(false);
      toast.info('Evento removido do Google Agenda e vínculo desfeito.');
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  };

  if (!eventId) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="h-7 text-xs gap-1 text-muted-foreground hover:text-primary"
        disabled={busy}
        onClick={handleCreate}
        title="Sincronizar com Google Agenda"
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarPlus className="w-3.5 h-3.5" />}
        <span className="hidden md:inline">Agenda</span>
      </Button>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 text-primary" disabled={busy}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarCheck2 className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">Sincronizado</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel className="text-[11px] text-muted-foreground">Google Agenda</DropdownMenuLabel>
          <DropdownMenuItem onClick={handleUpdate}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Atualizar evento
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setConfirmUnlink(true)} className="text-destructive">
            <Unlink className="w-4 h-4 mr-2" />
            Desvincular
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmUnlink} onOpenChange={setConfirmUnlink}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm text-destructive">Desvincular do Google Agenda?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            O evento será removido do Google Agenda e o vínculo com este registro será desfeito. O registro no
            sistema não será alterado.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setConfirmUnlink(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" className="flex-1" disabled={busy} onClick={handleUnlink}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Unlink className="w-4 h-4 mr-1" />}
              Desvincular
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
