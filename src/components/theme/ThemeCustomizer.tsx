import type { ElementType } from 'react';
import { Check, Moon, Palette, RotateCcw, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { PALETAS, useTheme, type ThemeMode } from '@/contexts/ThemeContext';

const MODOS: { id: ThemeMode; nome: string; descricao: string; icon: ElementType }[] = [
  { id: 'light', nome: 'Claro', descricao: 'Ideal para ambientes bem iluminados', icon: Sun },
  { id: 'dark', nome: 'Escuro', descricao: 'Reduz o cansaço visual à noite', icon: Moon },
];

export function ThemeCustomizer() {
  const { mode, palette, setMode, setPalette, resetTheme } = useTheme();

  return (
    <div className="space-y-5">
      {/* Modo de exibição */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">Modo de exibição</p>
          <Badge variant="outline" className="text-[10px] font-mono shrink-0">
            {mode === 'dark' ? 'Escuro' : 'Claro'}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {MODOS.map((m) => {
            const Icon = m.icon;
            const ativo = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                aria-pressed={ativo}
                className={cn(
                  'flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors min-h-12',
                  ativo
                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                    : 'border-border bg-card hover:bg-muted/60'
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
                    ativo ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-foreground">{m.nome}</span>
                  <span className="block text-[11px] text-muted-foreground leading-snug">
                    {m.descricao}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Paleta de cores */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">Paleta de cores</p>
          <span className="text-[11px] text-muted-foreground text-right">
            Botões, menus e destaques
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {PALETAS.map((p) => {
            const ativo = palette === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPalette(p.id)}
                aria-pressed={ativo}
                className={cn(
                  'flex items-center gap-2 rounded-lg border p-2.5 text-left transition-colors min-h-12',
                  ativo
                    ? 'border-primary bg-primary/5 ring-1 ring-primary'
                    : 'border-border bg-card hover:bg-muted/60'
                )}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-black/10"
                  style={{ backgroundColor: mode === 'dark' ? p.corEscura : p.cor }}
                >
                  {ativo && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-foreground truncate">
                    {p.nome}
                  </span>
                  <span className="block text-[10px] text-muted-foreground truncate">
                    {p.descricao}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pré-visualização */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-foreground">Pré-visualização</p>
        <div className="rounded-lg border border-border bg-card p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground shrink-0">
                <Palette className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">Exemplo de cartão</p>
                <p className="text-[10px] text-muted-foreground truncate">
                  Assim ficará a interface
                </p>
              </div>
            </div>
            <Badge className="bg-primary/15 text-primary border-primary/30 text-[10px] shrink-0">
              Destaque
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">
              Botão principal
            </span>
            <span className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground">
              Secundário
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-primary" />
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 pt-1">
        <p className="text-[11px] text-muted-foreground">
          A preferência é salva neste dispositivo e aplicada em todo o sistema.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={resetTheme}
          className="h-8 text-xs gap-1.5 shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restaurar padrão
        </Button>
      </div>
    </div>
  );
}
