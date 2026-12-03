import { useEffect, useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { BackupHistorico, BackupConfig } from '@/types/types';
import {
  Download, History, Calendar, Settings2, CheckSquare,
  Square, RefreshCw, FileSpreadsheet, Clock, Trash2, HardDrive,
} from 'lucide-react';

// ── Módulos disponíveis ──────────────────────────────────────────────────────
const MODULOS = [
  { id: 'vendas',     label: 'Vendas / PDV',    desc: 'Comandas, lava-jato e vendas avulsas' },
  { id: 'produtos',   label: 'Produtos',         desc: 'Cardápio com preços e margens' },
  { id: 'servicos',   label: 'Serviços',         desc: 'Serviços de lava-jato' },
  { id: 'clientes',   label: 'Clientes',         desc: 'Cadastro de clientes' },
  { id: 'crediario',  label: 'Crediário',        desc: 'Vendas a prazo e parcelas' },
  { id: 'financeiro', label: 'Financeiro',       desc: 'Lançamentos de receitas e despesas' },
  { id: 'lavajato',   label: 'Fila Lava-Jato',  desc: 'Histórico de veículos atendidos' },
] as const;

type ModuloId = typeof MODULOS[number]['id'];

// ── helpers ──────────────────────────────────────────────────────────────────
const today = () => new Date().toISOString().split('T')[0];
const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};
const fmtDateTime = (s: string) =>
  new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const fmtDate = (s: string | null) =>
  s ? new Date(s + 'T00:00:00').toLocaleDateString('pt-BR') : '—';
const fmtKB = (kb: number | null) =>
  kb == null ? '—' : kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb.toFixed(0)} KB`;

// ── Buscar dados por módulo ──────────────────────────────────────────────────
async function buscarDados(
  modulo: ModuloId,
  ini: string,
  fim: string,
): Promise<Record<string, unknown>[]> {
  switch (modulo) {
    case 'vendas': {
      const { data } = await supabase
        .from('vendas')
        .select('id,tipo,total,forma_pagamento,created_at')
        .gte('created_at', ini + 'T00:00:00')
        .lte('created_at', fim + 'T23:59:59')
        .order('created_at', { ascending: false });
      return (data ?? []).map(r => ({
        ID: r.id,
        Tipo: r.tipo,
        Total: r.total,
        'Forma Pagamento': r.forma_pagamento,
        'Data/Hora': fmtDateTime(r.created_at),
      }));
    }
    case 'produtos': {
      const { data } = await supabase
        .from('produtos')
        .select('id,nome,descricao,categoria,preco_custo,preco_venda,margem_lucro,ativo')
        .order('nome');
      return (data ?? []).map(r => ({
        ID: r.id,
        Nome: r.nome,
        Descrição: r.descricao ?? '',
        Categoria: r.categoria,
        'Preço Custo': r.preco_custo,
        'Preço Venda': r.preco_venda,
        'Margem %': r.margem_lucro,
        Ativo: r.ativo ? 'Sim' : 'Não',
      }));
    }
    case 'servicos': {
      const { data } = await supabase
        .from('servicos')
        .select('id,nome,descricao,tipo,preco_custo,preco_venda,margem_lucro,ativo')
        .order('nome');
      return (data ?? []).map(r => ({
        ID: r.id,
        Nome: r.nome,
        Descrição: r.descricao ?? '',
        Tipo: r.tipo,
        'Preço Custo': r.preco_custo,
        'Preço Venda': r.preco_venda,
        'Margem %': r.margem_lucro,
        Ativo: r.ativo ? 'Sim' : 'Não',
      }));
    }
    case 'clientes': {
      const { data } = await supabase
        .from('clientes')
        .select('id,nome,telefone,email,endereco,created_at')
        .order('nome');
      return (data ?? []).map(r => ({
        ID: r.id,
        Nome: r.nome,
        Telefone: r.telefone ?? '',
        Email: r.email ?? '',
        Endereço: r.endereco ?? '',
        Cadastro: fmtDateTime(r.created_at),
      }));
    }
    case 'crediario': {
      const { data } = await supabase
        .from('crediario')
        .select('id,cliente_nome,descricao,valor_total,num_parcelas,data_venda,created_at')
        .gte('data_venda', ini)
        .lte('data_venda', fim)
        .order('data_venda', { ascending: false });
      return (data ?? []).map(r => ({
        ID: r.id,
        Cliente: r.cliente_nome,
        Descrição: r.descricao,
        'Valor Total': r.valor_total,
        Parcelas: r.num_parcelas,
        'Data Venda': fmtDate(r.data_venda),
        'Registrado em': fmtDateTime(r.created_at),
      }));
    }
    case 'financeiro': {
      const { data } = await supabase
        .from('financeiro_lancamentos')
        .select('id,tipo,descricao,valor,data_competencia,data_pagamento,pago,observacao,created_at')
        .gte('data_competencia', ini)
        .lte('data_competencia', fim)
        .order('data_competencia', { ascending: false });
      return (data ?? []).map(r => ({
        ID: r.id,
        Tipo: r.tipo,
        Descrição: r.descricao,
        Valor: r.valor,
        'Data Competência': fmtDate(r.data_competencia),
        'Data Pagamento': fmtDate(r.data_pagamento),
        Pago: r.pago ? 'Sim' : 'Não',
        Observação: r.observacao ?? '',
        'Registrado em': fmtDateTime(r.created_at),
      }));
    }
    case 'lavajato': {
      const { data } = await supabase
        .from('fila_veiculos')
        .select('id,placa,modelo,cor,cliente_nome,cliente_telefone,total,forma_pagamento,status,created_at')
        .gte('created_at', ini + 'T00:00:00')
        .lte('created_at', fim + 'T23:59:59')
        .order('created_at', { ascending: false });
      return (data ?? []).map(r => ({
        ID: r.id,
        Placa: r.placa,
        Modelo: r.modelo ?? '',
        Cor: r.cor ?? '',
        Cliente: r.cliente_nome ?? '',
        Telefone: r.cliente_telefone ?? '',
        Total: r.total,
        'Forma Pagamento': r.forma_pagamento ?? '',
        Status: r.status,
        'Data/Hora': fmtDateTime(r.created_at),
      }));
    }
  }
}

// ── Gerar e baixar Excel ─────────────────────────────────────────────────────
async function gerarExcel(
  modulos: ModuloId[],
  ini: string,
  fim: string,
  onProgress: (pct: number) => void,
): Promise<{ nomeArquivo: string; tamanhoKB: number }> {
  const wb = XLSX.utils.book_new();
  for (let i = 0; i < modulos.length; i++) {
    const mod = modulos[i];
    const rows = await buscarDados(mod, ini, fim);
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Mensagem: 'Sem dados no período' }]);
    // Largura automática nas colunas
    const cols = rows.length
      ? Object.keys(rows[0]).map(k => ({ wch: Math.max(k.length, 14) }))
      : [{ wch: 30 }];
    ws['!cols'] = cols;
    const nomeMod = MODULOS.find(m => m.id === mod)?.label ?? mod;
    XLSX.utils.book_append_sheet(wb, ws, nomeMod);
    onProgress(Math.round(((i + 1) / modulos.length) * 90));
  }

  const mesAno = ini.slice(0, 7);
  const nomeArquivo = `backup-pdv-${mesAno}.xlsx`;
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([buf], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  URL.revokeObjectURL(url);

  const tamanhoKB = parseFloat((blob.size / 1024).toFixed(1));
  onProgress(100);
  return { nomeArquivo, tamanhoKB };
}

// ── Componente ───────────────────────────────────────────────────────────────
export default function BackupPage() {
  // exportação manual
  const [ini, setIni] = useState(firstOfMonth());
  const [fim, setFim] = useState(today());
  const [modulosSel, setModulosSel] = useState<Set<ModuloId>>(
    new Set(MODULOS.map(m => m.id))
  );
  const [exportando, setExportando] = useState(false);
  const [progresso, setProgresso] = useState(0);

  // agendamento
  const [config, setConfig] = useState<BackupConfig | null>(null);
  const [configId, setConfigId] = useState<string | null>(null);
  const [agendAtivo, setAgendAtivo] = useState(false);
  const [agendFreq, setAgendFreq] = useState<'diario' | 'semanal'>('semanal');
  const [agendModulos, setAgendModulos] = useState<Set<ModuloId>>(
    new Set(MODULOS.map(m => m.id))
  );
  const [salvandoConfig, setSalvandoConfig] = useState(false);

  // histórico
  const [historico, setHistorico] = useState<BackupHistorico[]>([]);
  const [loadingHist, setLoadingHist] = useState(false);

  const carregarDados = useCallback(async () => {
    setLoadingHist(true);
    const [hist, cfg] = await Promise.all([
      supabase
        .from('backup_historico')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('backup_config')
        .select('*')
        .maybeSingle(),
    ]);
    setHistorico(Array.isArray(hist.data) ? hist.data as BackupHistorico[] : []);
    if (cfg.data) {
      const c = cfg.data as BackupConfig;
      setConfig(c);
      setConfigId(c.id);
      setAgendAtivo(c.ativo);
      setAgendFreq(c.frequencia);
      setAgendModulos(new Set(c.modulos as ModuloId[]));
    }
    setLoadingHist(false);
  }, []);

  useEffect(() => { carregarDados(); }, [carregarDados]);

  // Verifica se há backup agendado para executar agora
  useEffect(() => {
    if (!config?.ativo || !config.proximo_backup) return;
    const agora = new Date();
    const proximo = new Date(config.proximo_backup);
    if (agora >= proximo) {
      executarBackupAgendado();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const toggleModulo = (id: ModuloId, set: Set<ModuloId>, setter: (s: Set<ModuloId>) => void) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    setter(next);
  };

  const toggleTodos = (set: Set<ModuloId>, setter: (s: Set<ModuloId>) => void) => {
    if (set.size === MODULOS.length) setter(new Set());
    else setter(new Set(MODULOS.map(m => m.id)));
  };

  // ── Exportação manual ────────────────────────────────────────────────────
  const handleExportar = async () => {
    if (modulosSel.size === 0) { toast.error('Selecione ao menos um módulo'); return; }
    if (ini > fim) { toast.error('Data inicial deve ser anterior à data final'); return; }
    setExportando(true);
    setProgresso(0);
    try {
      const { nomeArquivo, tamanhoKB } = await gerarExcel(
        Array.from(modulosSel),
        ini, fim,
        setProgresso,
      );
      // Registrar no histórico
      await supabase.from('backup_historico').insert({
        modulos: Array.from(modulosSel),
        periodo_ini: ini,
        periodo_fim: fim,
        tamanho_kb: tamanhoKB,
        nome_arquivo: nomeArquivo,
      });
      toast.success(`Excel gerado: ${nomeArquivo} (${fmtKB(tamanhoKB)})`);
      carregarDados();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      toast.error('Erro ao gerar Excel: ' + msg);
    } finally {
      setTimeout(() => { setExportando(false); setProgresso(0); }, 800);
    }
  };

  // ── Salvar configuração de agendamento ───────────────────────────────────
  const handleSalvarConfig = async () => {
    if (agendAtivo && agendModulos.size === 0) {
      toast.error('Selecione ao menos um módulo para o agendamento');
      return;
    }
    setSalvandoConfig(true);
    const agora = new Date();
    let proximo: Date | null = null;
    if (agendAtivo) {
      proximo = new Date(agora);
      if (agendFreq === 'diario') proximo.setDate(proximo.getDate() + 1);
      else proximo.setDate(proximo.getDate() + 7);
    }
    const payload = {
      ativo: agendAtivo,
      frequencia: agendFreq,
      modulos: Array.from(agendModulos),
      proximo_backup: proximo ? proximo.toISOString() : null,
      updated_at: agora.toISOString(),
    };
    const { error } = configId
      ? await supabase.from('backup_config').update(payload).eq('id', configId)
      : await supabase.from('backup_config').insert(payload);
    if (error) toast.error('Erro ao salvar configuração');
    else {
      toast.success('Configuração de agendamento salva!');
      carregarDados();
    }
    setSalvandoConfig(false);
  };

  // ── Backup automático agendado ────────────────────────────────────────────
  const executarBackupAgendado = async () => {
    if (!config) return;
    try {
      const agora = new Date();
      const ini_ = config.frequencia === 'diario'
        ? new Date(agora.getTime() - 86400000).toISOString().split('T')[0]
        : new Date(agora.getTime() - 7 * 86400000).toISOString().split('T')[0];
      const fim_ = agora.toISOString().split('T')[0];
      const { nomeArquivo, tamanhoKB } = await gerarExcel(
        config.modulos as ModuloId[], ini_, fim_, () => {}
      );
      const proximo = new Date(agora);
      if (config.frequencia === 'diario') proximo.setDate(proximo.getDate() + 1);
      else proximo.setDate(proximo.getDate() + 7);
      await Promise.all([
        supabase.from('backup_historico').insert({
          modulos: config.modulos,
          periodo_ini: ini_,
          periodo_fim: fim_,
          tamanho_kb: tamanhoKB,
          nome_arquivo: nomeArquivo,
        }),
        supabase.from('backup_config').update({
          ultimo_backup: agora.toISOString(),
          proximo_backup: proximo.toISOString(),
        }).eq('id', config.id),
      ]);
      toast.success(`Backup automático concluído: ${nomeArquivo}`);
      carregarDados();
    } catch {
      toast.error('Erro no backup automático');
    }
  };

  // ── Excluir item do histórico ────────────────────────────────────────────
  const handleExcluirHistorico = async (id: string) => {
    await supabase.from('backup_historico').delete().eq('id', id);
    setHistorico(prev => prev.filter(h => h.id !== id));
    toast.info('Registro removido do histórico');
  };

  return (
    <MainLayout>
      <div className="space-y-5">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-balance flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-primary shrink-0" />
              Backup & Exportação
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Exporte os dados do PDV para Excel e configure backups automáticos
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={carregarDados} disabled={loadingHist} className="h-8 shrink-0">
            <RefreshCw className={cn('w-3.5 h-3.5', loadingHist && 'animate-spin')} />
            <span className="sr-only md:not-sr-only ml-1">Atualizar</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {/* ── Coluna esquerda ─────────────────────────────────────────── */}
          <div className="space-y-5">
            {/* Exportação manual */}
            <Card className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-success" />
                  Exportação Manual
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Período */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Período</Label>
                  <div className="flex items-center gap-2">
                    <Input type="date" value={ini} onChange={e => setIni(e.target.value)} className="flex-1 h-8 text-xs" />
                    <span className="text-xs text-muted-foreground shrink-0">até</span>
                    <Input type="date" value={fim} onChange={e => setFim(e.target.value)} className="flex-1 h-8 text-xs" />
                  </div>
                </div>

                <Separator />

                {/* Módulos */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium text-muted-foreground">Módulos</Label>
                    <button
                      onClick={() => toggleTodos(modulosSel, setModulosSel)}
                      className="text-xs text-primary hover:underline"
                    >
                      {modulosSel.size === MODULOS.length ? 'Desmarcar todos' : 'Selecionar todos'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {MODULOS.map(m => (
                      <button
                        key={m.id}
                        onClick={() => toggleModulo(m.id, modulosSel, setModulosSel)}
                        className={cn(
                          'w-full flex items-center gap-3 px-3 py-2 rounded-lg border transition-colors text-left',
                          modulosSel.has(m.id)
                            ? 'bg-primary/10 border-primary/40'
                            : 'border-border hover:bg-muted'
                        )}
                      >
                        {modulosSel.has(m.id)
                          ? <CheckSquare className="w-4 h-4 text-primary shrink-0" />
                          : <Square className="w-4 h-4 text-muted-foreground shrink-0" />
                        }
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium leading-none">{m.label}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{m.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Progresso */}
                {exportando && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Gerando arquivo...</span>
                      <span className="text-xs font-medium">{progresso}%</span>
                    </div>
                    <Progress value={progresso} className="h-1.5" />
                  </div>
                )}

                <Button
                  className="w-full gap-2"
                  onClick={handleExportar}
                  disabled={exportando || modulosSel.size === 0}
                >
                  {exportando
                    ? <RefreshCw className="w-4 h-4 animate-spin" />
                    : <Download className="w-4 h-4" />
                  }
                  {exportando ? 'Gerando Excel...' : 'Exportar para Excel'}
                </Button>
              </CardContent>
            </Card>

            {/* Agendamento */}
            <Card className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-primary" />
                  Backup Automático
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Ativar */}
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Agendamento ativo</p>
                    <p className="text-xs text-muted-foreground">
                      {agendAtivo
                        ? config?.proximo_backup
                          ? `Próximo: ${fmtDateTime(config.proximo_backup)}`
                          : 'Ativo'
                        : 'Desativado'}
                    </p>
                  </div>
                  <Switch checked={agendAtivo} onCheckedChange={setAgendAtivo} />
                </div>

                {agendAtivo && (
                  <>
                    <Separator />
                    {/* Frequência */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                        <Settings2 className="w-3.5 h-3.5" /> Frequência
                      </Label>
                      <Select value={agendFreq} onValueChange={v => setAgendFreq(v as 'diario' | 'semanal')}>
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="diario">Diário (todo dia)</SelectItem>
                          <SelectItem value="semanal">Semanal (toda semana)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Módulos do agendamento */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-medium text-muted-foreground">Módulos incluídos</Label>
                        <button
                          onClick={() => toggleTodos(agendModulos, setAgendModulos)}
                          className="text-xs text-primary hover:underline"
                        >
                          {agendModulos.size === MODULOS.length ? 'Desmarcar todos' : 'Todos'}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {MODULOS.map(m => (
                          <button
                            key={m.id}
                            onClick={() => toggleModulo(m.id, agendModulos, setAgendModulos)}
                            className={cn(
                              'flex items-center gap-2 px-2.5 py-2 rounded-lg border transition-colors text-left',
                              agendModulos.has(m.id)
                                ? 'bg-primary/10 border-primary/40'
                                : 'border-border hover:bg-muted'
                            )}
                          >
                            {agendModulos.has(m.id)
                              ? <CheckSquare className="w-3.5 h-3.5 text-primary shrink-0" />
                              : <Square className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            }
                            <span className="text-xs font-medium truncate">{m.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {config?.ultimo_backup && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Último backup: {fmtDateTime(config.ultimo_backup)}
                  </p>
                )}

                <Button
                  variant="outline"
                  className="w-full gap-2"
                  onClick={handleSalvarConfig}
                  disabled={salvandoConfig}
                >
                  {salvandoConfig
                    ? <RefreshCw className="w-4 h-4 animate-spin" />
                    : <Settings2 className="w-4 h-4" />
                  }
                  {salvandoConfig ? 'Salvando...' : 'Salvar configuração'}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* ── Coluna direita — Histórico ───────────────────────────────── */}
          <Card className="shadow-card h-full flex flex-col">
            <CardHeader className="pb-3 shrink-0">
              <CardTitle className="text-sm flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                Histórico de Backups
                {historico.length > 0 && (
                  <Badge variant="secondary" className="ml-auto text-xs">
                    {historico.length}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 min-h-0 p-0">
              {loadingHist ? (
                <div className="py-10 text-center text-sm text-muted-foreground">Carregando...</div>
              ) : historico.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <History className="w-8 h-8 mx-auto text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">Nenhum backup realizado ainda</p>
                  <p className="text-xs text-muted-foreground">
                    Faça uma exportação manual para começar
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border overflow-y-auto max-h-[600px]">
                  {historico.map(h => (
                    <div key={h.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/40 transition-colors">
                      <div className="mt-0.5 shrink-0 p-2 rounded-lg bg-success/10">
                        <FileSpreadsheet className="w-4 h-4 text-success" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-xs font-medium truncate">{h.nome_arquivo}</p>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {fmtDateTime(h.created_at)}
                          </span>
                          {h.tamanho_kb != null && (
                            <Badge variant="outline" className="text-xs h-4 px-1.5">
                              {fmtKB(h.tamanho_kb)}
                            </Badge>
                          )}
                        </div>
                        {h.periodo_ini && h.periodo_fim && (
                          <p className="text-xs text-muted-foreground">
                            {fmtDate(h.periodo_ini)} → {fmtDate(h.periodo_fim)}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1 mt-1">
                          {h.modulos.map(m => {
                            const mod = MODULOS.find(x => x.id === m);
                            return (
                              <Badge key={m} variant="secondary" className="text-xs h-4 px-1.5">
                                {mod?.label ?? m}
                              </Badge>
                            );
                          })}
                        </div>
                      </div>
                      <button
                        onClick={() => handleExcluirHistorico(h.id)}
                        className="shrink-0 mt-0.5 p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                        title="Remover do histórico"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
