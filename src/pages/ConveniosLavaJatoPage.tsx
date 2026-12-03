import React, { useEffect, useState, useMemo, useRef } from 'react';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/sonner';
import {
  FileSpreadsheet,
  Building2,
  Plus,
  Download,
  Upload,
  Search,
  Trash2,
  Edit,
  CheckCircle,
  Clock,
  Printer,
  Car,
  Truck,
  DollarSign,
  AlertCircle,
  RefreshCw,
  FileCheck,
  Check,
  Sparkles,
  CreditCard,
  Receipt,
  Eye,
  FileDown,
} from 'lucide-react';
import type {
  EmpresaConveniada,
  LavagemFrota,
  Servico,
  EmpresaConfig,
  StatusFaturamentoConvenio,
  PagamentoForma,
} from '@/types/types';
import * as ConvenioExcel from '@/utils/convenioExcel';

const {
  exportarPlanilhaModeloConvenio,
  exportarPlanilhaExemploPreenchida,
  obterLavagensExemplo,
  processarArquivoPlanilha,
  obterDadosPrestadora,
  formatarDataBR,
} = ConvenioExcel;
import { ThermalReceiptModal, ThermalReceiptData } from '@/components/pdv/ThermalReceiptModal';

const ConveniosLavaJatoPage: React.FC = () => {
  const [empresas, setEmpresas] = useState<EmpresaConveniada[]>([]);
  const [lavagens, setLavagens] = useState<LavagemFrota[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [empresaConfig, setEmpresaConfig] = useState<EmpresaConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'lavagens' | 'empresas' | 'fechamento' | 'importar'>('lavagens');

  // Filtros
  const [empresaFiltro, setEmpresaFiltro] = useState<string>('todas');
  const [statusFiltro, setStatusFiltro] = useState<string>('todos');
  const [buscaTexto, setBuscaTexto] = useState('');
  const [mesFiltro, setMesFiltro] = useState<string>(() => {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    return `${ano}-${mes}`;
  });

  // Modais
  const [dialogLavagemOpen, setDialogLavagemOpen] = useState(false);
  const [dialogEmpresaOpen, setDialogEmpresaOpen] = useState(false);
  const [dialogRelatorioOpen, setDialogRelatorioOpen] = useState(false);
  const [dialogLiquidacaoOpen, setDialogLiquidacaoOpen] = useState(false);
  const [dialogReciboOpen, setDialogReciboOpen] = useState(false);
  const [thermalData, setThermalData] = useState<ThermalReceiptData | null>(null);
  const [showThermalModal, setShowThermalModal] = useState(false);
  const [editingLavagem, setEditingLavagem] = useState<LavagemFrota | null>(null);
  const [editingEmpresa, setEditingEmpresa] = useState<EmpresaConveniada | null>(null);

  // Form Lavagem
  const [formEmpresaId, setFormEmpresaId] = useState('');
  const [formPlaca, setFormPlaca] = useState('');
  const [formVeiculo, setFormVeiculo] = useState('');
  const [formKm, setFormKm] = useState('');
  const [formDataLavagem, setFormDataLavagem] = useState(() => new Date().toISOString().split('T')[0]);
  const [formServico, setFormServico] = useState('');
  const [formValor, setFormValor] = useState('');
  const [formMotorista, setFormMotorista] = useState('');
  const [formStatus, setFormStatus] = useState<StatusFaturamentoConvenio>('pendente');
  const [formObservacao, setFormObservacao] = useState('');

  // Form Empresa
  const [formEmpresaNome, setFormEmpresaNome] = useState('');
  const [formEmpresaCnpj, setFormEmpresaCnpj] = useState('');
  const [formEmpresaTelefone, setFormEmpresaTelefone] = useState('');
  const [formEmpresaEmail, setFormEmpresaEmail] = useState('');
  const [formEmpresaResponsavel, setFormEmpresaResponsavel] = useState('');
  const [formEmpresaFrotaTipo, setFormEmpresaFrotaTipo] = useState('mista');
  const [formEmpresaObservacoes, setFormEmpresaObservacoes] = useState('');
  const [formEmpresaQtdVeiculos, setFormEmpresaQtdVeiculos] = useState('');
  const [formEmpresaDesconto, setFormEmpresaDesconto] = useState('');
  const [formEmpresaDiaFechamento, setFormEmpresaDiaFechamento] = useState('30');
  const [formEmpresaPrazoPagamento, setFormEmpresaPrazoPagamento] = useState('15');
  const [formEmpresaGestorNome, setFormEmpresaGestorNome] = useState('');
  const [formEmpresaGestorWhatsapp, setFormEmpresaGestorWhatsapp] = useState('');
  const [formEmpresaGestorEmail, setFormEmpresaGestorEmail] = useState('');
  const [formEmpresaVeiculos, setFormEmpresaVeiculos] = useState<{ placa: string; modelo: string }[]>([]);
  const [novoVeiculoPlaca, setNovoVeiculoPlaca] = useState('');
  const [novoVeiculoModelo, setNovoVeiculoModelo] = useState('');

  // Liquidação no Caixa
  const [formaLiquidacao, setFormaLiquidacao] = useState<string>('pix');
  const [observacaoLiquidacao, setObservacaoLiquidacao] = useState('');
  const [reciboAtual, setReciboAtual] = useState<{
    faturaId: string;
    empresa: EmpresaConveniada;
    mesReferencia: string;
    valorTotal: number;
    formaPagamento: string;
    dataPagamento: string;
    lavagens: LavagemFrota[];
  } | null>(null);

  // Importação de Planilha
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importando, setImportando] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewImportacao, setPreviewImportacao] = useState<{
    arquivoNome: string;
    empresaSugeridaNome?: string;
    empresaSugeridaCnpj?: string;
    empresaDestinoId: string;
    registros: any[];
    linhasIgnoradas: number;
  } | null>(null);

  // Carregamento de dados
  const carregarDados = async () => {
    setLoading(true);
    try {
      const [resEmpresas, resLavagens, resServicos, resConfig] = await Promise.all([
        supabase.from('empresas_conveniadas').select('*').order('nome'),
        supabase.from('lavagens_frota').select('*, empresa:empresas_conveniadas(*)').order('data_lavagem', { ascending: false }),
        supabase.from('servicos').select('*').order('nome'),
        supabase.from('empresa_config').select('*').maybeSingle(),
      ]);

      if (resEmpresas.data) setEmpresas(resEmpresas.data as EmpresaConveniada[]);
      if (resLavagens.data) setLavagens(resLavagens.data as LavagemFrota[]);
      if (resServicos.data) setServicos(resServicos.data as Servico[]);
      if (resConfig.data) setEmpresaConfig(resConfig.data as EmpresaConfig);
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
      toast.error('Erro ao carregar dados do módulo de convênios.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  // Lavagens filtradas
  const lavagensFiltradas = useMemo(() => {
    return lavagens.filter((lav) => {
      if (empresaFiltro !== 'todas' && lav.empresa_id !== empresaFiltro) return false;
      if (statusFiltro !== 'todos' && lav.status_faturamento !== statusFiltro) return false;
      if (mesFiltro) {
        const lavMes = lav.data_lavagem ? lav.data_lavagem.substring(0, 7) : '';
        if (lavMes !== mesFiltro) return false;
      }
      if (buscaTexto.trim()) {
        const termo = buscaTexto.toLowerCase();
        const placa = (lav.placa || '').toLowerCase();
        const veiculo = (lav.veiculo || '').toLowerCase();
        const motorista = (lav.motorista_assinatura || '').toLowerCase();
        const servico = (lav.servico || '').toLowerCase();
        const empresaNome = (lav.empresa?.nome || '').toLowerCase();

        if (
          !placa.includes(termo) &&
          !veiculo.includes(termo) &&
          !motorista.includes(termo) &&
          !servico.includes(termo) &&
          !empresaNome.includes(termo)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [lavagens, empresaFiltro, statusFiltro, mesFiltro, buscaTexto]);

  // Estatísticas do mês filtrado
  const estatisticas = useMemo(() => {
    const totalLavagensMes = lavagensFiltradas.length;
    const valorTotalMes = lavagensFiltradas.reduce((acc, cur) => acc + Number(cur.valor || 0), 0);
    const pendentes = lavagensFiltradas.filter((l) => l.status_faturamento === 'pendente');
    const faturadas = lavagensFiltradas.filter((l) => l.status_faturamento === 'faturado');
    const pagas = lavagensFiltradas.filter((l) => l.status_faturamento === 'pago');

    const totalPendente = pendentes.reduce((acc, cur) => acc + Number(cur.valor || 0), 0);
    const totalPago = pagas.reduce((acc, cur) => acc + Number(cur.valor || 0), 0);

    return {
      totalLavagensMes,
      valorTotalMes,
      totalPendente,
      totalPago,
      qtdPendentes: pendentes.length,
      qtdFaturadas: faturadas.length,
      qtdPagas: pagas.length,
      ticketMedio: totalLavagensMes > 0 ? valorTotalMes / totalLavagensMes : 0,
    };
  }, [lavagensFiltradas]);

  // Nova Lavagem
  const handleNovaLavagem = (empresaIdPre?: string) => {
    setEditingLavagem(null);
    setFormEmpresaId(empresaIdPre || (empresaFiltro !== 'todas' ? empresaFiltro : (empresas[0]?.id || '')));
    setFormPlaca('');
    setFormVeiculo('');
    setFormKm('');
    setFormDataLavagem(new Date().toISOString().split('T')[0]);
    setFormServico(servicos[0]?.nome || 'Lavagem Completa');
    setFormValor(servicos[0]?.preco_venda ? String(servicos[0].preco_venda) : '80.00');
    setFormMotorista('');
    setFormStatus('pendente');
    setFormObservacao('');
    setDialogLavagemOpen(true);
  };

  // Editar Lavagem
  const handleEditarLavagem = (lav: LavagemFrota) => {
    setEditingLavagem(lav);
    setFormEmpresaId(lav.empresa_id);
    setFormPlaca(lav.placa);
    setFormVeiculo(lav.veiculo);
    setFormKm(lav.km !== null ? String(lav.km) : '');
    setFormDataLavagem(lav.data_lavagem);
    setFormServico(lav.servico);
    setFormValor(String(lav.valor));
    setFormMotorista(lav.motorista_assinatura || '');
    setFormStatus(lav.status_faturamento);
    setFormObservacao(lav.observacoes || '');
    setDialogLavagemOpen(true);
  };

  // Salvar Lavagem
  const handleSalvarLavagem = async () => {
    if (!formEmpresaId) {
      toast.error('Selecione uma empresa conveniada.');
      return;
    }
    if (!formPlaca.trim()) {
      toast.error('Informe a placa do veículo.');
      return;
    }
    if (!formVeiculo.trim()) {
      toast.error('Informe o modelo do veículo.');
      return;
    }
    const valorNum = parseFloat(formValor.replace(',', '.'));
    if (isNaN(valorNum) || valorNum < 0) {
      toast.error('Informe um valor válido.');
      return;
    }

    const payload = {
      empresa_id: formEmpresaId,
      placa: formPlaca.trim().toUpperCase(),
      veiculo: formVeiculo.trim().toUpperCase(),
      km: formKm.trim() ? parseInt(formKm, 10) : null,
      data_lavagem: formDataLavagem,
      valor: valorNum,
      servico: formServico.trim() || 'Lavagem Completa',
      motorista_assinatura: formMotorista.trim() || null,
      status_faturamento: formStatus,
      mes_referencia: formDataLavagem.substring(0, 7),
      observacoes: formObservacao.trim() || null,
      updated_at: new Date().toISOString(),
    };

    try {
      if (editingLavagem) {
        const { error } = await supabase
          .from('lavagens_frota')
          .update(payload)
          .eq('id', editingLavagem.id);
        if (error) throw error;
        toast.success('Lavagem atualizada com sucesso!');
      } else {
        const { error } = await supabase
          .from('lavagens_frota')
          .insert(payload);
        if (error) throw error;
        toast.success('Lavagem registrada na planilha da empresa!');
      }
      setDialogLavagemOpen(false);
      carregarDados();
    } catch (err: any) {
      console.error('Erro ao salvar lavagem:', err);
      toast.error('Erro ao salvar: ' + (err.message || 'Falha na operação'));
    }
  };

  // Excluir lavagem
  const handleExcluirLavagem = async (id: string) => {
    if (!confirm('Deseja realmente excluir este registro de lavagem?')) return;
    try {
      const { error } = await supabase.from('lavagens_frota').delete().eq('id', id);
      if (error) throw error;
      toast.success('Registro de lavagem excluído.');
      carregarDados();
    } catch (err: any) {
      toast.error('Erro ao excluir: ' + err.message);
    }
  };

  // Salvar Empresa
  const handleSalvarEmpresa = async () => {
    if (!formEmpresaNome.trim()) {
      toast.error('Informe o nome da empresa.');
      return;
    }

    const payload = {
      nome: formEmpresaNome.trim().toUpperCase(),
      cnpj: formEmpresaCnpj.trim() || null,
      telefone: formEmpresaTelefone.trim() || null,
      email: formEmpresaEmail.trim() || null,
      responsavel: formEmpresaResponsavel.trim() || null,
      frota_tipo: formEmpresaFrotaTipo || 'mista',
      observacoes: formEmpresaObservacoes.trim() || null,
      quantidade_veiculos: formEmpresaQtdVeiculos ? parseInt(formEmpresaQtdVeiculos, 10) : 0,
      desconto_percentual: formEmpresaDesconto ? parseFloat(formEmpresaDesconto.replace(',', '.')) : 0,
      dia_fechamento: formEmpresaDiaFechamento ? parseInt(formEmpresaDiaFechamento, 10) : 30,
      prazo_pagamento_dias: formEmpresaPrazoPagamento ? parseInt(formEmpresaPrazoPagamento, 10) : 15,
      gestor_nome: formEmpresaGestorNome.trim() || null,
      gestor_whatsapp: formEmpresaGestorWhatsapp.trim() || null,
      gestor_email: formEmpresaGestorEmail.trim() || null,
      veiculos_autorizados: formEmpresaVeiculos,
      ativo: true,
      updated_at: new Date().toISOString(),
    };

    try {
      if (editingEmpresa) {
        const { error } = await supabase
          .from('empresas_conveniadas')
          .update(payload)
          .eq('id', editingEmpresa.id);
        if (error) throw error;
        toast.success('Empresa conveniada atualizada com sucesso!');
      } else {
        const { error } = await supabase
          .from('empresas_conveniadas')
          .insert(payload);
        if (error) throw error;
        toast.success('Nova empresa conveniada cadastrada com dados de frota!');
      }
      setDialogEmpresaOpen(false);
      carregarDados();
    } catch (err: any) {
      toast.error('Erro ao salvar empresa: ' + err.message);
    }
  };

  const handleEditarEmpresa = (emp: EmpresaConveniada) => {
    setEditingEmpresa(emp);
    setFormEmpresaNome(emp.nome);
    setFormEmpresaCnpj(emp.cnpj || '');
    setFormEmpresaTelefone(emp.telefone || '');
    setFormEmpresaEmail(emp.email || '');
    setFormEmpresaResponsavel(emp.responsavel || '');
    setFormEmpresaFrotaTipo(emp.frota_tipo || 'mista');
    setFormEmpresaObservacoes(emp.observacoes || '');
    setFormEmpresaQtdVeiculos(emp.quantidade_veiculos ? String(emp.quantidade_veiculos) : '');
    setFormEmpresaDesconto(emp.desconto_percentual ? String(emp.desconto_percentual) : '');
    setFormEmpresaDiaFechamento(emp.dia_fechamento ? String(emp.dia_fechamento) : '30');
    setFormEmpresaPrazoPagamento(emp.prazo_pagamento_dias ? String(emp.prazo_pagamento_dias) : '15');
    setFormEmpresaGestorNome(emp.gestor_nome || '');
    setFormEmpresaGestorWhatsapp(emp.gestor_whatsapp || '');
    setFormEmpresaGestorEmail(emp.gestor_email || '');
    setFormEmpresaVeiculos(Array.isArray(emp.veiculos_autorizados) ? emp.veiculos_autorizados : []);
    setNovoVeiculoPlaca('');
    setNovoVeiculoModelo('');
    setDialogEmpresaOpen(true);
  };

  const handleNovaEmpresa = () => {
    setEditingEmpresa(null);
    setFormEmpresaNome('');
    setFormEmpresaCnpj('');
    setFormEmpresaTelefone('');
    setFormEmpresaEmail('');
    setFormEmpresaResponsavel('');
    setFormEmpresaFrotaTipo('mista');
    setFormEmpresaObservacoes('');
    setFormEmpresaQtdVeiculos('');
    setFormEmpresaDesconto('');
    setFormEmpresaDiaFechamento('30');
    setFormEmpresaPrazoPagamento('15');
    setFormEmpresaGestorNome('');
    setFormEmpresaGestorWhatsapp('');
    setFormEmpresaGestorEmail('');
    setFormEmpresaVeiculos([]);
    setNovoVeiculoPlaca('');
    setNovoVeiculoModelo('');
    setDialogEmpresaOpen(true);
  };

  const handleAdicionarVeiculoAutorizado = () => {
    if (!novoVeiculoPlaca.trim()) {
      toast.warning('Informe a placa do veículo.');
      return;
    }
    const novo = {
      placa: novoVeiculoPlaca.trim().toUpperCase(),
      modelo: (novoVeiculoModelo.trim() || 'Veículo Frota').toUpperCase(),
    };
    if (formEmpresaVeiculos.some((v) => v.placa === novo.placa)) {
      toast.warning('Esta placa já está cadastrada para esta empresa.');
      return;
    }
    setFormEmpresaVeiculos([...formEmpresaVeiculos, novo]);
    setNovoVeiculoPlaca('');
    setNovoVeiculoModelo('');
  };

  const handleRemoverVeiculoAutorizado = (placa: string) => {
    setFormEmpresaVeiculos(formEmpresaVeiculos.filter((v) => v.placa !== placa));
  };

  // Exportar Planilha Excel
  const handleExportarPlanilha = (empresaIdAlvo?: string) => {
    const idParaExportar = empresaIdAlvo || empresaFiltro;
    if (idParaExportar === 'todas') {
      toast.error('Selecione uma empresa específica no filtro para exportar a planilha no modelo oficial.');
      return;
    }

    const emp = empresas.find((e) => e.id === idParaExportar);
    if (!emp) {
      toast.error('Empresa não encontrada.');
      return;
    }

    const lavsParaExportar = lavagens.filter((l) => {
      if (l.empresa_id !== emp.id) return false;
      if (mesFiltro && l.data_lavagem.substring(0, 7) !== mesFiltro) return false;
      return true;
    });

    try {
      exportarPlanilhaModeloConvenio({
        empresa: emp,
        lavagens: lavsParaExportar,
        prestadoraConfig: empresaConfig,
        mesReferencia: mesFiltro,
      });
      toast.success(`Planilha "${emp.nome}" exportada com sucesso em formato Excel (.xlsx)!`);
    } catch (err: any) {
      console.error('Erro na exportação:', err);
      toast.error('Erro ao exportar planilha: ' + err.message);
    }
  };

  // Exportar exemplo preenchido
  const handleBaixarExemploPreenchido = () => {
    const emp = empresas.find((e) => e.id === empresaFiltro) || empresas[0];
    if (!emp) {
      toast.error('Nenhuma empresa cadastrada.');
      return;
    }
    try {
      exportarPlanilhaExemploPreenchida({ empresa: emp, prestadoraConfig: empresaConfig });
      toast.success(`Planilha de exemplo preenchida da empresa "${emp.nome}" baixada!`);
    } catch (err: any) {
      toast.error('Erro ao baixar exemplo: ' + err.message);
    }
  };

  // Carregar dados de teste diretamente no navegador
  const handleCarregarDadosTeste = () => {
    const emp = empresas.find((e) => e.id === empresaFiltro) || empresas[0];
    if (!emp) {
      toast.error('Nenhuma empresa encontrada.');
      return;
    }

    const registrosExemplo = obterLavagensExemplo(emp.nome);
    setPreviewImportacao({
      arquivoNome: `Exemplo_Preenchido_${emp.nome.replace(/\s+/g, '_')}.xlsx`,
      empresaSugeridaNome: emp.nome,
      empresaSugeridaCnpj: emp.cnpj || undefined,
      empresaDestinoId: emp.id,
      registros: registrosExemplo,
      linhasIgnoradas: 0,
    });
    setActiveTab('importar');
    toast.success(`${registrosExemplo.length} registros de demonstração carregados na prévia!`);
  };

  // Processar arquivo (input ou drop)
  const processarArquivo = async (file: File) => {
    setImportando(true);
    try {
      const resultado = await processarArquivoPlanilha(file);

      if (!resultado.sucesso || resultado.registros.length === 0) {
        toast.warning(resultado.mensagem || 'Nenhum registro válido encontrado no arquivo.');
        setPreviewImportacao(null);
        return;
      }

      let empresaEncontradaId = empresaFiltro !== 'todas' ? empresaFiltro : '';

      if (!empresaEncontradaId && resultado.empresaDetectadaNome) {
        const nomeUpper = resultado.empresaDetectadaNome.toUpperCase();
        const match = empresas.find(
          (emp) =>
            emp.nome.toUpperCase().includes(nomeUpper) ||
            nomeUpper.includes(emp.nome.toUpperCase())
        );
        if (match) empresaEncontradaId = match.id;
      }

      if (!empresaEncontradaId && resultado.empresaDetectadaCnpj) {
        const cnpjLimpo = resultado.empresaDetectadaCnpj.replace(/\D/g, '');
        const match = empresas.find(
          (emp) => (emp.cnpj || '').replace(/\D/g, '') === cnpjLimpo
        );
        if (match) empresaEncontradaId = match.id;
      }

      if (!empresaEncontradaId && empresas.length > 0) {
        empresaEncontradaId = empresas[0].id;
      }

      setPreviewImportacao({
        arquivoNome: file.name,
        empresaSugeridaNome: resultado.empresaDetectadaNome,
        empresaSugeridaCnpj: resultado.empresaDetectadaCnpj,
        empresaDestinoId: empresaEncontradaId,
        registros: resultado.registros,
        linhasIgnoradas: resultado.linhasIgnoradas,
      });

      setActiveTab('importar');
      toast.success(`Planilha processada! ${resultado.registros.length} lavagens prontas para inserção.`);
    } catch (err: any) {
      console.error('Erro ao processar planilha:', err);
      toast.error('Erro ao ler planilha: ' + err.message);
    } finally {
      setImportando(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleArquivoSelecionado = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processarArquivo(file);
  };

  // Remover linha do preview
  const handleRemoverLinhaPreview = (index: number) => {
    if (!previewImportacao) return;
    const novos = [...previewImportacao.registros];
    novos.splice(index, 1);
    setPreviewImportacao({ ...previewImportacao, registros: novos });
    toast.info('Item removido da pré-visualização.');
  };

  // Confirmar importação em lote
  const handleConfirmarImportacao = async () => {
    if (!previewImportacao || !previewImportacao.empresaDestinoId) {
      toast.error('Selecione a empresa conveniada de destino.');
      return;
    }

    if (previewImportacao.registros.length === 0) {
      toast.warning('Nenhum registro para importar.');
      return;
    }

    setImportando(true);
    try {
      const recordsToInsert = previewImportacao.registros.map((reg) => ({
        empresa_id: previewImportacao.empresaDestinoId,
        placa: String(reg.placa || '').toUpperCase().trim(),
        veiculo: String(reg.veiculo || '').toUpperCase().trim(),
        km: reg.km !== null && reg.km !== undefined && !isNaN(Number(reg.km)) ? parseInt(reg.km, 10) : null,
        data_lavagem: reg.data_lavagem,
        valor: Number(reg.valor || 0),
        servico: String(reg.servico || 'LAVAGEM COMPLETA').trim(),
        motorista_assinatura: reg.motorista_assinatura ? String(reg.motorista_assinatura).trim() : null,
        status_faturamento: 'pendente',
        mes_referencia: reg.data_lavagem ? reg.data_lavagem.substring(0, 7) : mesFiltro,
      }));

      const { error } = await supabase.from('lavagens_frota').insert(recordsToInsert);
      if (error) throw error;

      toast.success(`${recordsToInsert.length} lavagens importadas com sucesso para a empresa!`);
      setPreviewImportacao(null);
      setActiveTab('lavagens');
      carregarDados();
    } catch (err: any) {
      console.error('Erro ao importar lavagens:', err);
      toast.error('Erro ao gravar registros: ' + err.message);
    } finally {
      setImportando(false);
    }
  };

  // Abrir diálogo de liquidação
  const handleAbrirLiquidacao = () => {
    if (empresaFiltro === 'todas') {
      toast.error('Selecione uma empresa específica no filtro para realizar a liquidação do fechamento.');
      return;
    }
    if (lavagensFiltradas.length === 0) {
      toast.warning('Nenhuma lavagem no período para liquidar.');
      return;
    }
    setFormaLiquidacao('pix');
    setObservacaoLiquidacao('');
    setDialogLiquidacaoOpen(true);
  };

  // Confirmar Liquidação e Gravar no Caixa & Fluxo de Caixa
  const handleConfirmarLiquidacao = async () => {
    const emp = empresas.find((e) => e.id === empresaFiltro);
    if (!emp) return;

    const idsParaAtualizar = lavagensFiltradas.map((l) => l.id);
    const valorTotal = estatisticas.valorTotalMes;
    const hoje = new Date().toISOString().split('T')[0];

    try {
      // 1. Criar registro de fatura
      const { data: faturaData, error: faturaError } = await supabase
        .from('faturas_convenio')
        .insert({
          empresa_id: emp.id,
          mes_referencia: mesFiltro,
          data_fechamento: hoje,
          data_vencimento: hoje,
          valor_total: valorTotal,
          status: 'pago',
          forma_pagamento: formaLiquidacao,
          data_pagamento: hoje,
          observacoes:
            observacaoLiquidacao.trim() ||
            `Fechamento de ${idsParaAtualizar.length} lavagens quitado via ${formaLiquidacao.toUpperCase()}.`,
        })
        .select()
        .single();

      if (faturaError) throw faturaError;

      const faturaId = faturaData.id;

      // 2. Atualizar status de todas as lavagens do período
      const { error: lavagensError } = await supabase
        .from('lavagens_frota')
        .update({
          status_faturamento: 'pago',
          fatura_id: faturaId,
          updated_at: new Date().toISOString(),
        })
        .in('id', idsParaAtualizar);

      if (lavagensError) throw lavagensError;

      // 3. Inserir no Caixa (tabela vendas)
      // Mapear forma de pagamento para PagamentoForma aceita pelo Caixa
      let formaVenda: PagamentoForma = 'outro';
      if (formaLiquidacao === 'dinheiro') formaVenda = 'dinheiro';
      else if (formaLiquidacao === 'pix') formaVenda = 'pix';
      else if (formaLiquidacao === 'cartao_debito') formaVenda = 'cartao_debito';
      else if (formaLiquidacao === 'cartao_credito') formaVenda = 'cartao_credito';

      await supabase.from('vendas').insert({
        tipo: 'lavajato',
        referencia_id: faturaId,
        total: valorTotal,
        forma_pagamento: formaVenda,
        observacao: `Fechamento Convênio Lava-Jato - ${emp.nome} (${mesFiltro}) - ${idsParaAtualizar.length} veículos`,
      });

      // 4. Inserir no Fluxo de Caixa (tabela financeiro_lancamentos)
      await supabase.from('financeiro_lancamentos').insert({
        tipo: 'receita',
        descricao: `Fechamento Convênio Lava-Jato - ${emp.nome} (${mesFiltro})`,
        valor: valorTotal,
        data_competencia: hoje,
        data_pagamento: hoje,
        pago: true,
        observacao: `Fatura #${faturaId.slice(0, 8).toUpperCase()} quitada via ${formaLiquidacao.toUpperCase()} (${idsParaAtualizar.length} lavagens).`,
      });

      // Montar dados para o Recibo de Quitação
      setReciboAtual({
        faturaId,
        empresa: emp,
        mesReferencia: mesFiltro,
        valorTotal,
        formaPagamento: formaLiquidacao,
        dataPagamento: hoje,
        lavagens: [...lavagensFiltradas],
      });

      setDialogLiquidacaoOpen(false);
      setDialogReciboOpen(true);
      toast.success(
        `Fechamento liquidado com sucesso! Receita de R$ ${valorTotal.toFixed(2)} lançada no Caixa e no Fluxo de Caixa.`
      );
      carregarDados();
    } catch (err: any) {
      console.error('Erro na liquidação:', err);
      toast.error('Erro ao liquidar fechamento: ' + err.message);
    }
  };

  const prestadoraInfo = obterDadosPrestadora(empresaConfig);
  const empresaAtualFiltro = empresas.find((e) => e.id === empresaFiltro);

  return (
    <MainLayout>
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        {/* Cabeçalho da Página */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
                <FileSpreadsheet className="h-7 w-7 text-primary" />
                Gestão de Convênios & Planilhas Lava-Jato
              </h1>
              <Badge variant="outline" className="hidden sm:inline-flex bg-primary/10 text-primary border-primary/30">
                Frotas Corporativas
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Controle de lavagens por empresas conveniadas, importação/exportação de planilhas Excel e fechamento mensal integrado ao Caixa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleArquivoSelecionado}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />

            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={importando}
              className="gap-1.5"
            >
              <Upload className="h-4 w-4" />
              <span>Importar Planilha</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExportarPlanilha()}
              disabled={loading}
              className="gap-1.5"
            >
              <Download className="h-4 w-4" />
              <span>Exportar Excel</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setDialogRelatorioOpen(true)}
              className="gap-1.5"
            >
              <Printer className="h-4 w-4" />
              <span>Relatório</span>
            </Button>

            <Button
              size="sm"
              onClick={() => handleNovaLavagem()}
              className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Lavagem</span>
            </Button>
          </div>
        </div>

        {/* Cards de Resumo & Estatísticas */}
        <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
          <Card className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-wider">Lavagens no Mês</span>
              <Car className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold">{estatisticas.totalLavagensMes}</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {empresaAtualFiltro ? empresaAtualFiltro.nome : 'Todas as Empresas'}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-wider">Total a Faturar</span>
              <DollarSign className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold text-primary">
                R$ {estatisticas.valorTotalMes.toFixed(2)}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Ticket Médio: R$ {estatisticas.ticketMedio.toFixed(2)}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-wider">Pendente de Cobrança</span>
              <Clock className="h-4 w-4 text-warning" />
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold text-warning">
                R$ {estatisticas.totalPendente.toFixed(2)}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {estatisticas.qtdPendentes} lavagens aguardando fechamento
              </p>
            </div>
          </Card>

          <Card className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium uppercase tracking-wider">Faturado / Quitado</span>
              <CheckCircle className="h-4 w-4 text-success" />
            </div>
            <div className="mt-2">
              <div className="text-2xl font-bold text-success">
                R$ {estatisticas.totalPago.toFixed(2)}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {estatisticas.qtdPagas} lavagens pagas
              </p>
            </div>
          </Card>
        </div>

        {/* Barra de Filtros Rápidos */}
        <Card className="p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs mb-1 block text-muted-foreground">Empresa Conveniada</Label>
              <Select value={empresaFiltro} onValueChange={setEmpresaFiltro}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Selecione a Empresa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as Empresas ({empresas.length})</SelectItem>
                  {empresas.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.nome} {emp.cnpj ? `(${emp.cnpj})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs mb-1 block text-muted-foreground">Mês de Referência</Label>
              <Input
                type="month"
                className="h-9"
                value={mesFiltro}
                onChange={(e) => setMesFiltro(e.target.value)}
              />
            </div>

            <div>
              <Label className="text-xs mb-1 block text-muted-foreground">Status do Faturamento</Label>
              <Select value={statusFiltro} onValueChange={setStatusFiltro}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os Status</SelectItem>
                  <SelectItem value="pendente">Pendente</SelectItem>
                  <SelectItem value="faturado">Faturado</SelectItem>
                  <SelectItem value="pago">Pago</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs mb-1 block text-muted-foreground">Buscar Placa / Veículo / Motorista</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="h-9 pl-8"
                  placeholder="Ex: ABC-1234, Caminhão..."
                  value={buscaTexto}
                  onChange={(e) => setBuscaTexto(e.target.value)}
                />
              </div>
            </div>
          </div>
        </Card>

        {/* Abas Principais */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
          <TabsList className="grid w-full grid-cols-4 max-w-2xl">
            <TabsTrigger value="lavagens" className="gap-1.5">
              <FileSpreadsheet className="h-4 w-4" />
              <span>Lavagens & Planilhas</span>
            </TabsTrigger>
            <TabsTrigger value="empresas" className="gap-1.5">
              <Building2 className="h-4 w-4" />
              <span>Empresas ({empresas.length})</span>
            </TabsTrigger>
            <TabsTrigger value="fechamento" className="gap-1.5">
              <FileCheck className="h-4 w-4" />
              <span>Fechamento Mensal</span>
            </TabsTrigger>
            <TabsTrigger value="importar" className="gap-1.5">
              <Upload className="h-4 w-4" />
              <span>Importador & Testes</span>
            </TabsTrigger>
          </TabsList>

          {/* ABA 1: TABELA DE LAVAGENS */}
          <TabsContent value="lavagens" className="space-y-4 pt-2">
            <Card>
              <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <span>Planilha de Lavagens</span>
                    {empresaAtualFiltro && (
                      <Badge variant="secondary" className="font-normal">
                        {empresaAtualFiltro.nome}
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Exibindo {lavagensFiltradas.length} registros correspondentes
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  {empresaFiltro !== 'todas' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleExportarPlanilha(empresaFiltro)}
                      className="gap-1 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar Planilha Desta Empresa (.xlsx)
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={carregarDados}
                    disabled={loading}
                    className="h-8 w-8 p-0"
                  >
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <div className="w-full max-w-full overflow-x-auto bg-card">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold border-y">
                      <tr>
                        <th className="py-2.5 px-3 whitespace-nowrap">Data</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Empresa</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Placa</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Veículo</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">KM</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Serviço</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Valor (R$)</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Motorista / Assinatura</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                        <th className="py-2.5 px-3 whitespace-nowrap text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {lavagensFiltradas.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-8 text-center text-muted-foreground">
                            Nenhuma lavagem encontrada para os filtros selecionados.
                            <div className="mt-3 flex items-center justify-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleNovaLavagem()}
                                className="gap-1"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Registrar Lavagem
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={handleCarregarDadosTeste}
                                className="gap-1.5"
                              >
                                <Sparkles className="h-3.5 w-3.5 text-primary" />
                                Carregar Exemplo de Teste
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        lavagensFiltradas.map((lav) => (
                          <tr key={lav.id} className="hover:bg-muted/40 transition-colors">
                            <td className="py-2 px-3 whitespace-nowrap font-medium">
                              {formatarDataBR(lav.data_lavagem)}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <span className="font-semibold text-foreground">
                                {lav.empresa?.nome || 'Empresa'}
                              </span>
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <span className="inline-block bg-muted px-2 py-0.5 rounded font-mono font-bold text-xs border">
                                {lav.placa}
                              </span>
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap text-muted-foreground">
                              {lav.veiculo}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap text-muted-foreground font-mono text-xs">
                              {lav.km ? `${lav.km.toLocaleString()} km` : '-'}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {lav.servico}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap font-bold text-foreground">
                              R$ {Number(lav.valor).toFixed(2)}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap text-xs text-muted-foreground">
                              {lav.motorista_assinatura || '-'}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <Badge
                                variant={
                                  lav.status_faturamento === 'pago'
                                    ? 'default'
                                    : lav.status_faturamento === 'faturado'
                                    ? 'secondary'
                                    : 'outline'
                                }
                                className={`text-xs capitalize ${
                                  lav.status_faturamento === 'pago'
                                    ? 'bg-success text-success-foreground'
                                    : lav.status_faturamento === 'faturado'
                                    ? 'bg-info text-info-foreground'
                                    : 'text-warning border-warning'
                                }`}
                              >
                                {lav.status_faturamento}
                              </Badge>
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0"
                                  title="Editar"
                                  onClick={() => handleEditarLavagem(lav)}
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                  title="Excluir"
                                  onClick={() => handleExcluirLavagem(lav.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {lavagensFiltradas.length > 0 && (
                      <tfoot className="bg-muted/80 font-bold border-t">
                        <tr>
                          <td colSpan={3} className="py-2.5 px-3">
                            TOTAL ({lavagensFiltradas.length} veículos)
                          </td>
                          <td colSpan={3} className="py-2.5 px-3 text-right">
                            SOMA DAS LAVAGENS:
                          </td>
                          <td className="py-2.5 px-3 text-primary text-base">
                            R$ {estatisticas.valorTotalMes.toFixed(2)}
                          </td>
                          <td colSpan={3} className="py-2.5 px-3"></td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ABA 2: EMPRESAS CONVENIADAS */}
          <TabsContent value="empresas" className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Clientes Corporativos & Empresas</h3>
                <p className="text-xs text-muted-foreground">
                  Frotas cadastradas com faturamento por convênio e modelo de planilha oficial
                </p>
              </div>

              <Button size="sm" onClick={handleNovaEmpresa} className="gap-1.5">
                <Plus className="h-4 w-4" />
                Cadastrar Nova Empresa
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {empresas.map((emp) => {
                const lavagensDaEmpresa = lavagens.filter((l) => l.empresa_id === emp.id);
                const valorAcumulado = lavagensDaEmpresa.reduce((acc, c) => acc + Number(c.valor || 0), 0);

                return (
                  <Card key={emp.id} className="p-4 flex flex-col justify-between hover:border-primary/50 transition-colors">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-base text-foreground leading-tight">{emp.nome}</h4>
                          <p className="text-xs text-muted-foreground font-mono mt-0.5">
                            {emp.cnpj ? `CNPJ: ${emp.cnpj}` : 'Sem CNPJ informado'}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <Badge variant="outline" className="text-xs uppercase shrink-0">
                            {emp.frota_tipo === 'caminhao' ? (
                              <Truck className="h-3 w-3 mr-1 inline" />
                            ) : (
                              <Car className="h-3 w-3 mr-1 inline" />
                            )}
                            {emp.frota_tipo}
                          </Badge>
                          {emp.desconto_percentual && Number(emp.desconto_percentual) > 0 ? (
                            <Badge variant="secondary" className="text-[10px] bg-primary/10 text-primary border-primary/20">
                              -{emp.desconto_percentual}% desc.
                            </Badge>
                          ) : null}
                        </div>
                      </div>

                      {/* Parâmetros de Frota */}
                      <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px] bg-muted/40 p-2 rounded border">
                        <div>
                          <span className="text-muted-foreground block text-[10px]">Qtd Frota:</span>
                          <span className="font-semibold text-foreground">
                            {emp.quantidade_veiculos ? `${emp.quantidade_veiculos} veículos` : 'Não informada'}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[10px]">Fechamento:</span>
                          <span className="font-semibold text-foreground">
                            Todo dia {emp.dia_fechamento || 30} ({emp.prazo_pagamento_dias || 15}d prazo)
                          </span>
                        </div>
                        {emp.gestor_nome && (
                          <div className="col-span-2 pt-1 border-t text-[11px]">
                            <span className="text-muted-foreground block text-[10px]">Gestor de Frota:</span>
                            <span className="font-medium text-foreground">
                              {emp.gestor_nome} {emp.gestor_whatsapp ? `(${emp.gestor_whatsapp})` : ''}
                            </span>
                          </div>
                        )}
                        {Array.isArray(emp.veiculos_autorizados) && emp.veiculos_autorizados.length > 0 && (
                          <div className="col-span-2 pt-1 border-t">
                            <span className="text-muted-foreground block text-[10px]">Veículos Pré-Autorizados:</span>
                            <div className="flex flex-wrap gap-1 mt-0.5">
                              {emp.veiculos_autorizados.slice(0, 3).map((v, idx) => (
                                <span key={idx} className="bg-background border px-1.5 py-0.2 rounded font-mono text-[10px]">
                                  {v.placa}
                                </span>
                              ))}
                              {emp.veiculos_autorizados.length > 3 && (
                                <span className="text-[10px] text-muted-foreground">
                                  +{emp.veiculos_autorizados.length - 3} mais
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {emp.observacoes && (
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-2 italic">
                          {emp.observacoes}
                        </p>
                      )}

                      <div className="mt-3 pt-3 border-t grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-muted-foreground block">Lavagens Registradas:</span>
                          <span className="font-bold text-foreground text-sm">{lavagensDaEmpresa.length}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">Total Histórico:</span>
                          <span className="font-bold text-primary text-sm">
                            R$ {valorAcumulado.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t flex items-center justify-between gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        onClick={() => handleEditarEmpresa(emp)}
                      >
                        <Edit className="h-3.5 w-3.5 mr-1" />
                        Editar
                      </Button>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2 text-xs"
                          onClick={() => {
                            setEmpresaFiltro(emp.id);
                            setActiveTab('lavagens');
                          }}
                        >
                          Ver Planilha
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-8 px-2 text-xs"
                          onClick={() => handleExportarPlanilha(emp.id)}
                          title="Exportar Planilha Excel"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* ABA 3: FECHAMENTO MENSAL */}
          <TabsContent value="fechamento" className="space-y-4 pt-2">
            <Card className="p-4 md:p-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b pb-4">
                <div>
                  <h3 className="text-xl font-bold flex items-center gap-2">
                    <FileCheck className="h-6 w-6 text-primary" />
                    Fechamento Mensal & Faturamento
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Consolide lavagens de frota, marque como faturado ou liquide com registro automático no Caixa e Fluxo de Caixa.
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <Button
                    variant="outline"
                    onClick={() => setDialogRelatorioOpen(true)}
                    className="gap-1.5"
                  >
                    <Printer className="h-4 w-4" />
                    Espelho de Cobrança
                  </Button>
                </div>
              </div>

              {empresaFiltro === 'todas' ? (
                <div className="py-8 text-center">
                  <Building2 className="h-10 w-10 text-muted-foreground mx-auto mb-2 opacity-50" />
                  <p className="font-semibold text-foreground">
                    Selecione uma empresa específica no filtro acima para visualizar o fechamento mensal detalhado.
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Atualmente você está visualizando o consolidado de todas as empresas conveniadas.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-6">
                  {/* Dados do Cliente e Prestadora */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/40 p-4 rounded-lg border">
                    <div>
                      <span className="text-xs uppercase font-bold text-muted-foreground block mb-1">
                        Empresa Prestadora de Serviço
                      </span>
                      <p className="font-bold text-foreground">{prestadoraInfo.nome}</p>
                      <p className="text-xs text-muted-foreground font-mono">CNPJ: {prestadoraInfo.cnpj}</p>
                      <p className="text-xs text-muted-foreground">{prestadoraInfo.endereco} - {prestadoraInfo.cidadeEstadoCep}</p>
                    </div>

                    <div>
                      <span className="text-xs uppercase font-bold text-muted-foreground block mb-1">
                        Cliente Corporativo / Conveniado
                      </span>
                      <p className="font-bold text-foreground text-lg">{empresaAtualFiltro?.nome}</p>
                      <p className="text-xs text-muted-foreground font-mono">
                        {empresaAtualFiltro?.cnpj ? `CNPJ: ${empresaAtualFiltro.cnpj}` : 'CNPJ não informado'}
                      </p>
                      <p className="text-xs text-muted-foreground">Mês de Cobrança: <span className="font-semibold">{mesFiltro}</span></p>
                    </div>
                  </div>

                  {/* Resumo do Fechamento */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-3 bg-card border rounded-lg">
                      <span className="text-xs text-muted-foreground block">Quantidade de Veículos</span>
                      <span className="text-2xl font-bold">{lavagensFiltradas.length}</span>
                    </div>

                    <div className="p-3 bg-card border rounded-lg">
                      <span className="text-xs text-muted-foreground block">Valor Total da Fatura</span>
                      <span className="text-2xl font-bold text-primary">
                        R$ {estatisticas.valorTotalMes.toFixed(2)}
                      </span>
                    </div>

                    <div className="p-3 bg-card border rounded-lg">
                      <span className="text-xs text-muted-foreground block">Lavagens Pendentes</span>
                      <span className="text-2xl font-bold text-warning">
                        {estatisticas.qtdPendentes}
                      </span>
                    </div>

                    <div className="p-3 bg-card border rounded-lg">
                      <span className="text-xs text-muted-foreground block">Lavagens Liquidadas</span>
                      <span className="text-2xl font-bold text-success">
                        {estatisticas.qtdPagas}
                      </span>
                    </div>
                  </div>

                  {/* Ações de Faturamento */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleExportarPlanilha(empresaFiltro)}
                        className="gap-1.5"
                      >
                        <Download className="h-4 w-4" />
                        Baixar Planilha Excel (.xlsx)
                      </Button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        onClick={handleAbrirLiquidacao}
                        disabled={lavagensFiltradas.length === 0}
                        className="gap-1.5 bg-success text-success-foreground hover:bg-success/90"
                      >
                        <DollarSign className="h-4 w-4" />
                        Liquidar Fechamento & Lançar no Caixa
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          </TabsContent>

          {/* ABA 4: IMPORTADOR DE PLANILHAS & TESTES */}
          <TabsContent value="importar" className="space-y-4 pt-2">
            <Card className="p-6">
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="text-center">
                  <Upload className="h-12 w-12 text-primary mx-auto mb-2 opacity-80" />
                  <h3 className="text-xl font-bold">Importador de Planilhas de Frotas em Lote</h3>
                  <p className="text-sm text-muted-foreground">
                    Faça upload de planilhas preenchidas (.xlsx, .xls, .csv) com arrastar e soltar, pré-visualização completa e gravação em lote.
                  </p>
                </div>

                {/* Opções Rápidas de Modelo e Teste */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-muted/40 rounded-lg border">
                  <div className="flex flex-col justify-between">
                    <div>
                      <p className="font-semibold text-sm flex items-center gap-1.5 text-foreground">
                        <FileDown className="h-4 w-4 text-primary" />
                        Planilha Modelo Preenchida
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Baixe um arquivo Excel (.xlsx) de exemplo com dados reais de frotas para testar o envio.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleBaixarExemploPreenchido}
                      className="mt-3 gap-1.5 text-xs w-full sm:w-auto self-start"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar Planilha de Exemplo (.xlsx)
                    </Button>
                  </div>

                  <div className="flex flex-col justify-between border-t sm:border-t-0 sm:border-l pt-3 sm:pt-0 sm:pl-4">
                    <div>
                      <p className="font-semibold text-sm flex items-center gap-1.5 text-foreground">
                        <Sparkles className="h-4 w-4 text-primary" />
                        Teste Rápido com 1 Clique
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Carregue imediatamente 8 lavagens de exemplo no navegador sem precisar selecionar arquivo.
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleCarregarDadosTeste}
                      className="mt-3 gap-1.5 text-xs w-full sm:w-auto self-start"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Carregar Dados de Demonstração
                    </Button>
                  </div>
                </div>

                {!previewImportacao ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) processarArquivo(file);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                      isDragging
                        ? 'border-primary bg-primary/10'
                        : 'border-primary/40 hover:border-primary bg-muted/20 hover:bg-muted/40'
                    }`}
                  >
                    <FileSpreadsheet className="h-10 w-10 text-primary mx-auto mb-2" />
                    <p className="font-semibold text-foreground">
                      {isDragging ? 'Solte a planilha aqui!' : 'Arraste e solte o arquivo Excel (.xlsx / .csv) aqui'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Ou clique para selecionar no seu computador (reconhece cabeçalho oficial e frotas)
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-4 gap-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                    >
                      <Upload className="h-4 w-4" />
                      Selecionar Arquivo
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4 border p-4 rounded-lg bg-card">
                    <div className="flex items-center justify-between border-b pb-3">
                      <div>
                        <span className="text-xs text-muted-foreground block">Arquivo Carregado:</span>
                        <span className="font-bold text-foreground text-sm flex items-center gap-1.5">
                          <FileSpreadsheet className="h-4 w-4 text-primary" />
                          {previewImportacao.arquivoNome}
                        </span>
                      </div>
                      <Badge variant="outline" className="bg-primary/10 text-primary">
                        {previewImportacao.registros.length} lavagens válidas
                      </Badge>
                    </div>

                    {previewImportacao.empresaSugeridaNome && (
                      <div className="p-3 bg-muted/50 rounded text-xs space-y-1">
                        <span className="font-semibold block text-foreground">Empresa identificada no cabeçalho:</span>
                        <p className="font-mono text-primary font-bold">{previewImportacao.empresaSugeridaNome}</p>
                        {previewImportacao.empresaSugeridaCnpj && (
                          <p className="text-muted-foreground">CNPJ: {previewImportacao.empresaSugeridaCnpj}</p>
                        )}
                      </div>
                    )}

                    <div>
                      <Label className="text-xs font-semibold mb-1 block">
                        Vincular estas lavagens à Empresa Conveniada:
                      </Label>
                      <Select
                        value={previewImportacao.empresaDestinoId}
                        onValueChange={(val) =>
                          setPreviewImportacao({ ...previewImportacao, empresaDestinoId: val })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione a empresa conveniada destino" />
                        </SelectTrigger>
                        <SelectContent>
                          {empresas.map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              {e.nome} {e.cnpj ? `(${e.cnpj})` : ''}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Tabela Interativa de Pré-visualização */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-muted-foreground">
                          Pré-visualização dos Registros ({previewImportacao.registros.length}):
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Total acumulado: R${' '}
                          {previewImportacao.registros
                            .reduce((acc, cur) => acc + Number(cur.valor || 0), 0)
                            .toFixed(2)}
                        </span>
                      </div>
                      <div className="border rounded overflow-hidden max-h-60 overflow-y-auto text-xs">
                        <table className="w-full text-left">
                          <thead className="bg-muted sticky top-0">
                            <tr>
                              <th className="p-2">Data</th>
                              <th className="p-2">Placa</th>
                              <th className="p-2">Veículo</th>
                              <th className="p-2">KM</th>
                              <th className="p-2">Valor</th>
                              <th className="p-2">Serviço</th>
                              <th className="p-2 text-right">Ação</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {previewImportacao.registros.map((r, i) => (
                              <tr key={i} className="hover:bg-muted/30">
                                <td className="p-2 font-mono">{formatarDataBR(r.data_lavagem)}</td>
                                <td className="p-2 font-mono font-bold text-foreground">{r.placa}</td>
                                <td className="p-2">{r.veiculo}</td>
                                <td className="p-2 font-mono">{r.km || '-'}</td>
                                <td className="p-2 font-bold text-primary">R$ {Number(r.valor).toFixed(2)}</td>
                                <td className="p-2">{r.servico}</td>
                                <td className="p-2 text-right">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                    title="Remover este item"
                                    onClick={() => handleRemoverLinhaPreview(i)}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPreviewImportacao(null)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleConfirmarImportacao}
                        disabled={importando || previewImportacao.registros.length === 0}
                        className="bg-primary text-primary-foreground gap-1.5"
                      >
                        <CheckCircle className="h-4 w-4" />
                        Gravar {previewImportacao.registros.length} Lavagens no Sistema
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </TabsContent>
        </Tabs>

        {/* DIÁLOGO: NOVA / EDITAR LAVAGEM */}
        <Dialog open={dialogLavagemOpen} onOpenChange={setDialogLavagemOpen}>
          <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Car className="h-5 w-5 text-primary" />
                {editingLavagem ? 'Editar Lavagem de Frota' : 'Registrar Lavagem de Frota'}
              </DialogTitle>
              <DialogDescription>
                Registro vinculado à planilha de controle da empresa conveniada.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-sm">
              <div>
                <Label className="text-xs font-semibold mb-1 block">Empresa Conveniada *</Label>
                <Select
                  value={formEmpresaId}
                  onValueChange={(val) => {
                    setFormEmpresaId(val);
                    const empSel = empresas.find((e) => e.id === val);
                    if (empSel && empSel.desconto_percentual && Number(empSel.desconto_percentual) > 0) {
                      toast.info(`Empresa com desconto contratual de ${empSel.desconto_percentual}%`);
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a Empresa" />
                  </SelectTrigger>
                  <SelectContent>
                    {empresas.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.nome} {e.cnpj ? `(${e.cnpj})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Se a empresa tiver veículos autorizados, exibir seleção rápida */}
              {(() => {
                const empSel = empresas.find((e) => e.id === formEmpresaId);
                const veics = Array.isArray(empSel?.veiculos_autorizados) ? empSel.veiculos_autorizados : [];
                if (veics.length === 0) return null;
                return (
                  <div className="p-2.5 bg-muted/60 border rounded text-xs space-y-1.5">
                    <span className="text-muted-foreground font-semibold block text-[11px]">
                      Veículos pré-autorizados desta frota (clique para preencher):
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {veics.map((v, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setFormPlaca(v.placa);
                            setFormVeiculo(v.modelo);
                          }}
                          className="px-2 py-1 rounded bg-background border hover:border-primary hover:text-primary transition-colors text-left flex items-center gap-1.5"
                        >
                          <Car className="h-3 w-3 text-muted-foreground" />
                          <span className="font-mono font-bold">{v.placa}</span>
                          <span className="text-muted-foreground truncate max-w-[120px]">{v.modelo}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-semibold mb-1 block">Placa do Veículo *</Label>
                  <Input
                    placeholder="Ex: ABC-1234"
                    value={formPlaca}
                    onChange={(e) => setFormPlaca(e.target.value.toUpperCase())}
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold mb-1 block">KM Atual</Label>
                  <Input
                    type="number"
                    placeholder="Ex: 45200"
                    value={formKm}
                    onChange={(e) => setFormKm(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold mb-1 block">Modelo do Veículo *</Label>
                <Input
                  placeholder="Ex: CAMINHÃO VW 24.280 ou FIAT STRADA"
                  value={formVeiculo}
                  onChange={(e) => setFormVeiculo(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-semibold mb-1 block">Data da Lavagem *</Label>
                  <Input
                    type="date"
                    value={formDataLavagem}
                    onChange={(e) => setFormDataLavagem(e.target.value)}
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold mb-1 block">Valor (R$) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={formValor}
                    onChange={(e) => setFormValor(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold mb-1 block">Serviço Executado *</Label>
                <Input
                  placeholder="Ex: LAVAGEM COMPLETA + CHASSI"
                  value={formServico}
                  onChange={(e) => setFormServico(e.target.value)}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold mb-1 block">Nome do Motorista / Assinatura</Label>
                <Input
                  placeholder="Ex: JOÃO SILVA"
                  value={formMotorista}
                  onChange={(e) => setFormMotorista(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-semibold mb-1 block">Status do Faturamento</Label>
                  <Select
                    value={formStatus}
                    onValueChange={(val) => setFormStatus(val as StatusFaturamentoConvenio)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pendente">Pendente</SelectItem>
                      <SelectItem value="faturado">Faturado</SelectItem>
                      <SelectItem value="pago">Pago</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold mb-1 block">Observações (Opcional)</Label>
                <Textarea
                  placeholder="Anotações internas..."
                  rows={2}
                  value={formObservacao}
                  onChange={(e) => setFormObservacao(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setDialogLavagemOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSalvarLavagem} className="bg-primary text-primary-foreground">
                Salvar Lavagem
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* DIÁLOGO: CADASTRAR / EDITAR EMPRESA */}
        <Dialog open={dialogEmpresaOpen} onOpenChange={setDialogEmpresaOpen}>
          <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-2xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                {editingEmpresa ? 'Editar Empresa Conveniada & Frota' : 'Cadastrar Nova Empresa Conveniada & Frota'}
              </DialogTitle>
              <DialogDescription>
                Parâmetros contratuais, dados de faturamento, contato do gestor e veículos pré-autorizados.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-sm">
              {/* Seção 1: Identificação */}
              <div className="space-y-3 p-3 bg-muted/30 rounded-lg border">
                <h4 className="text-xs uppercase font-bold text-primary tracking-wider">1. Dados da Empresa</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">Razão Social / Nome Fantasia *</Label>
                    <Input
                      placeholder="Ex: ATLAS ENGENHARIA"
                      value={formEmpresaNome}
                      onChange={(e) => setFormEmpresaNome(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">CNPJ</Label>
                    <Input
                      placeholder="00.000.000/0000-00"
                      value={formEmpresaCnpj}
                      onChange={(e) => setFormEmpresaCnpj(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">Tipo de Frota</Label>
                    <Select value={formEmpresaFrotaTipo} onValueChange={setFormEmpresaFrotaTipo}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mista">Frota Mista (Carros & Caminhões)</SelectItem>
                        <SelectItem value="caminhao">Frota Pesada / Caminhões</SelectItem>
                        <SelectItem value="carro">Frota Leve / Carros</SelectItem>
                        <SelectItem value="van">Vans e Utilitários</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">Qtd Estimada de Veículos</Label>
                    <Input
                      type="number"
                      placeholder="Ex: 25"
                      value={formEmpresaQtdVeiculos}
                      onChange={(e) => setFormEmpresaQtdVeiculos(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">Desconto Negociado (%)</Label>
                    <Input
                      type="number"
                      step="0.5"
                      placeholder="Ex: 10"
                      value={formEmpresaDesconto}
                      onChange={(e) => setFormEmpresaDesconto(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">Dia Preferencial de Fechamento</Label>
                    <Select value={formEmpresaDiaFechamento} onValueChange={setFormEmpresaDiaFechamento}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">Dia 01 de cada mês</SelectItem>
                        <SelectItem value="5">Dia 05 de cada mês</SelectItem>
                        <SelectItem value="10">Dia 10 de cada mês</SelectItem>
                        <SelectItem value="15">Dia 15 de cada mês</SelectItem>
                        <SelectItem value="20">Dia 20 de cada mês</SelectItem>
                        <SelectItem value="25">Dia 25 de cada mês</SelectItem>
                        <SelectItem value="30">Último dia do mês (30/31)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">Prazo de Pagamento (Dias)</Label>
                    <Select value={formEmpresaPrazoPagamento} onValueChange={setFormEmpresaPrazoPagamento}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">À Vista na Fatura</SelectItem>
                        <SelectItem value="7">7 dias</SelectItem>
                        <SelectItem value="15">15 dias</SelectItem>
                        <SelectItem value="20">20 dias</SelectItem>
                        <SelectItem value="28">28 dias</SelectItem>
                        <SelectItem value="30">30 dias</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Seção 2: Contatos do Gestor de Frota */}
              <div className="space-y-3 p-3 bg-muted/30 rounded-lg border">
                <h4 className="text-xs uppercase font-bold text-primary tracking-wider">2. Gestor / Contato da Frota</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">Nome do Gestor / Responsável</Label>
                    <Input
                      placeholder="Ex: Carlos Oliveira"
                      value={formEmpresaGestorNome}
                      onChange={(e) => setFormEmpresaGestorNome(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">WhatsApp / Telefone Direto</Label>
                    <Input
                      placeholder="(31) 99999-9999"
                      value={formEmpresaGestorWhatsapp}
                      onChange={(e) => setFormEmpresaGestorWhatsapp(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold mb-1 block">E-mail para Faturas</Label>
                    <Input
                      placeholder="frotas@empresa.com"
                      value={formEmpresaGestorEmail}
                      onChange={(e) => setFormEmpresaGestorEmail(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Seção 3: Veículos Pré-Autorizados */}
              <div className="space-y-3 p-3 bg-muted/30 rounded-lg border">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs uppercase font-bold text-primary tracking-wider">
                    3. Veículos Pré-Autorizados ({formEmpresaVeiculos.length})
                  </h4>
                  <span className="text-[11px] text-muted-foreground">
                    Facilita o preenchimento rápido ao registrar lavagens
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="Placa (ex: ABC-1234)"
                    className="font-mono uppercase h-8 text-xs sm:w-40"
                    value={novoVeiculoPlaca}
                    onChange={(e) => setNovoVeiculoPlaca(e.target.value.toUpperCase())}
                  />
                  <Input
                    placeholder="Modelo (ex: Caminhão VW 24.280)"
                    className="h-8 text-xs flex-1 uppercase"
                    value={novoVeiculoModelo}
                    onChange={(e) => setNovoVeiculoModelo(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 text-xs gap-1"
                    onClick={handleAdicionarVeiculoAutorizado}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar Veículo
                  </Button>
                </div>

                {formEmpresaVeiculos.length > 0 ? (
                  <div className="max-h-36 overflow-y-auto border rounded divide-y bg-background text-xs">
                    {formEmpresaVeiculos.map((v, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 hover:bg-muted/30">
                        <div className="flex items-center gap-2">
                          <Car className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="font-mono font-bold text-foreground">{v.placa}</span>
                          <span className="text-muted-foreground">- {v.modelo}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                          onClick={() => handleRemoverVeiculoAutorizado(v.placa)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic text-center py-2">
                    Nenhum veículo pré-cadastrado. Adicione veículos para agilizar os lançamentos do dia a dia.
                  </p>
                )}
              </div>

              {/* Seção 4: Observações Gerais */}
              <div>
                <Label className="text-xs font-semibold mb-1 block">Observações / Condições Especiais</Label>
                <Textarea
                  placeholder="Instruções de cobrança, autorização específica de motoristas, etc."
                  rows={2}
                  value={formEmpresaObservacoes}
                  onChange={(e) => setFormEmpresaObservacoes(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setDialogEmpresaOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSalvarEmpresa} className="bg-primary text-primary-foreground">
                Salvar Empresa & Frota
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* DIÁLOGO: CONFIRMAR LIQUIDAÇÃO NO CAIXA */}
        <Dialog open={dialogLiquidacaoOpen} onOpenChange={setDialogLiquidacaoOpen}>
          <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-success">
                <CheckCircle className="h-5 w-5" />
                Liquidar Fechamento & Registrar no Caixa
              </DialogTitle>
              <DialogDescription>
                Confirmação do pagamento da fatura de convênio com lançamento simultâneo na tela do Caixa e no Fluxo de Caixa.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-sm">
              <div className="bg-muted/60 p-3 rounded-lg border space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Empresa:</span>
                  <span className="font-bold text-foreground">{empresaAtualFiltro?.nome}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Mês de Competência:</span>
                  <span className="font-semibold text-foreground">{mesFiltro}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Quantidade de Lavagens:</span>
                  <span className="font-semibold">{lavagensFiltradas.length} veículos</span>
                </div>
                <div className="flex justify-between pt-2 border-t text-base">
                  <span className="font-bold text-foreground">Valor Total a Receber:</span>
                  <span className="font-bold text-primary">R$ {estatisticas.valorTotalMes.toFixed(2)}</span>
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold mb-1 block">Forma de Pagamento Recebida *</Label>
                <Select value={formaLiquidacao} onValueChange={setFormaLiquidacao}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pix">PIX (Chave / QR Code)</SelectItem>
                    <SelectItem value="transferencia">Transferência Bancária / TED</SelectItem>
                    <SelectItem value="boleto">Boleto Bancário Quitado</SelectItem>
                    <SelectItem value="dinheiro">Dinheiro em Espécie</SelectItem>
                    <SelectItem value="cartao_debito">Cartão de Débito</SelectItem>
                    <SelectItem value="cartao_credito">Cartão de Crédito</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold mb-1 block">Observações do Recebimento</Label>
                <Input
                  placeholder="Ex: Pago via PIX pelo gestor de frota"
                  value={observacaoLiquidacao}
                  onChange={(e) => setObservacaoLiquidacao(e.target.value)}
                />
              </div>

              <div className="p-2.5 bg-primary/10 border border-primary/20 rounded text-xs text-primary flex items-start gap-2">
                <DollarSign className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  O valor de <strong>R$ {estatisticas.valorTotalMes.toFixed(2)}</strong> será computado nas receitas do Caixa hoje e constará nos relatórios financeiros.
                </span>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => setDialogLiquidacaoOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleConfirmarLiquidacao} className="bg-success text-success-foreground hover:bg-success/90 gap-1.5">
                <Check className="h-4 w-4" />
                Confirmar Pagamento & Lançar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* DIÁLOGO: RECIBO DE QUITAÇÃO OFICIAL */}
        <Dialog open={dialogReciboOpen} onOpenChange={setDialogReciboOpen}>
          <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-2xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader className="print:hidden">
              <DialogTitle className="flex items-center gap-2 text-success">
                <Receipt className="h-5 w-5" />
                Comprovante de Quitação de Fatura
              </DialogTitle>
              <DialogDescription>
                Recibo oficial gerado após liquidação no Caixa.
              </DialogDescription>
            </DialogHeader>

            {reciboAtual && (
              <div id="recibo-quitacao" className="p-4 bg-white text-black rounded border space-y-4 text-xs font-sans">
                {/* Cabeçalho */}
                <div className="text-center border-b pb-3">
                  <h2 className="text-base font-bold uppercase">{prestadoraInfo.nome}</h2>
                  <p className="font-mono text-gray-700">CNPJ: {prestadoraInfo.cnpj}</p>
                  <p className="text-gray-600">{prestadoraInfo.endereco} - {prestadoraInfo.cidadeEstadoCep}</p>
                  <div className="mt-2 inline-block bg-green-100 text-green-800 border border-green-300 font-bold px-3 py-1 rounded text-sm">
                    RECIBO DE QUITAÇÃO - FATURA #{reciboAtual.faturaId.slice(0, 8).toUpperCase()}
                  </div>
                </div>

                {/* Dados da Quitação */}
                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded border text-xs">
                  <div>
                    <span className="text-gray-500 block uppercase font-bold text-[10px]">Cliente:</span>
                    <span className="font-bold text-gray-900 text-sm">{reciboAtual.empresa.nome}</span>
                    <p className="font-mono text-gray-600">CNPJ: {reciboAtual.empresa.cnpj || '-'}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500 block uppercase font-bold text-[10px]">Pagamento Realizado Em:</span>
                    <span className="font-bold text-gray-900">{formatarDataBR(reciboAtual.dataPagamento)}</span>
                    <p className="uppercase text-gray-600">Forma: <strong>{reciboAtual.formaPagamento.toUpperCase()}</strong></p>
                  </div>
                </div>

                {/* Tabela de Lavagens Quitadas */}
                <div>
                  <table className="w-full text-left text-[11px] border-collapse border border-gray-300">
                    <thead className="bg-gray-100 uppercase font-bold">
                      <tr>
                        <th className="border border-gray-300 p-1.5">Data</th>
                        <th className="border border-gray-300 p-1.5">Placa</th>
                        <th className="border border-gray-300 p-1.5">Veículo</th>
                        <th className="border border-gray-300 p-1.5">Serviço</th>
                        <th className="border border-gray-300 p-1.5 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reciboAtual.lavagens.map((lav) => (
                        <tr key={lav.id} className="border-b border-gray-200">
                          <td className="border border-gray-300 p-1.5 font-mono">{formatarDataBR(lav.data_lavagem)}</td>
                          <td className="border border-gray-300 p-1.5 font-mono font-bold">{lav.placa}</td>
                          <td className="border border-gray-300 p-1.5">{lav.veiculo}</td>
                          <td className="border border-gray-300 p-1.5">{lav.servico}</td>
                          <td className="border border-gray-300 p-1.5 text-right font-bold">
                            R$ {Number(lav.valor).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-100 font-bold">
                      <tr>
                        <td colSpan={4} className="border border-gray-300 p-2 text-right">
                          VALOR TOTAL PAGO:
                        </td>
                        <td className="border border-gray-300 p-2 text-right text-sm text-green-700 font-bold">
                          R$ {reciboAtual.valorTotal.toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="pt-6 grid grid-cols-2 gap-8 text-center">
                  <div className="border-t border-gray-400 pt-1">
                    <p className="font-semibold">{prestadoraInfo.nome}</p>
                    <p className="text-[10px] text-gray-500">Operador do Caixa / Lava-Jato</p>
                  </div>
                  <div className="border-t border-gray-400 pt-1">
                    <p className="font-semibold">{reciboAtual.empresa.nome}</p>
                    <p className="text-[10px] text-gray-500">Gestor da Frota</p>
                  </div>
                </div>
              </div>
            )}

            <DialogFooter className="gap-2 print:hidden">
              <Button variant="outline" onClick={() => setDialogReciboOpen(false)}>
                Fechar
              </Button>
              <Button
                variant="outline"
                className="gap-1.5 text-xs text-primary border-primary/40 font-semibold"
                onClick={() => {
                  if (reciboAtual) {
                    setThermalData({
                      tipo: 'quitacao_convenio',
                      titulo: 'RECIBO DE QUITAÇÃO DE CONVÊNIO',
                      codigoIdentificador: `FAT-${reciboAtual.faturaId.slice(0, 8).toUpperCase()}`,
                      dataHora: reciboAtual.dataPagamento ? formatarDataBR(reciboAtual.dataPagamento) : undefined,
                      clienteNome: reciboAtual.empresa.nome,
                      clienteDocumento: reciboAtual.empresa.cnpj || undefined,
                      dadosConvenio: {
                        empresaNome: reciboAtual.empresa.nome,
                        cnpj: reciboAtual.empresa.cnpj || undefined,
                        mesReferencia: reciboAtual.mesReferencia,
                        totalLavagens: reciboAtual.lavagens.length,
                        veiculos: reciboAtual.lavagens.map((l: any) => ({
                          placa: l.veiculo_placa,
                          servico: l.servico_nome,
                          data: formatarDataBR(l.data_lavagem),
                          valor: l.valor_cobrado,
                        })),
                      },
                      itens: reciboAtual.lavagens.map((l: any) => ({
                        nome: `${l.veiculo_placa} - ${l.servico_nome}`,
                        quantidade: 1,
                        precoUnitario: l.valor_cobrado,
                        subtotal: l.valor_cobrado,
                      })),
                      total: reciboAtual.valorTotal,
                      formaPagamento: reciboAtual.formaPagamento.toUpperCase(),
                    });
                    setShowThermalModal(true);
                  }
                }}
              >
                <Printer className="h-3.5 w-3.5" />
                Bobina Térmica (80mm/58mm)
              </Button>
              <Button onClick={() => window.print()} className="bg-primary text-primary-foreground gap-1.5">
                <Printer className="h-4 w-4" />
                Imprimir Recibo
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* DIÁLOGO / MODAL DE IMPRESSÃO DO RELATÓRIO DE COBRANÇA */}
        <Dialog open={dialogRelatorioOpen} onOpenChange={setDialogRelatorioOpen}>
          <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-3xl max-h-[90dvh] overflow-y-auto">
            <DialogHeader className="print:hidden">
              <DialogTitle className="flex items-center gap-2">
                <Printer className="h-5 w-5 text-primary" />
                Espelho de Cobrança / Relatório de Lavagens
              </DialogTitle>
              <DialogDescription>
                Visualização formatada para impressão ou envio ao cliente corporativo.
              </DialogDescription>
            </DialogHeader>

            <div id="relatorio-impressao" className="p-4 bg-white text-black rounded border space-y-4 text-xs font-sans">
              <div className="text-center border-b pb-3">
                <h2 className="text-base font-bold uppercase">{prestadoraInfo.nome}</h2>
                <p className="font-mono text-gray-700">CNPJ: {prestadoraInfo.cnpj}</p>
                <p className="text-gray-600">{prestadoraInfo.endereco} - {prestadoraInfo.cidadeEstadoCep}</p>
                <h3 className="text-sm font-bold uppercase mt-2 text-gray-800">
                  CONTROLE DE LAVAGEM DE VEÍCULOS {mesFiltro ? `- REF: ${mesFiltro}` : ''}
                </h3>
              </div>

              <div className="flex justify-between items-center bg-gray-50 p-2.5 rounded border">
                <div>
                  <span className="text-gray-500 block text-[10px] uppercase font-bold">Cliente Conveniado:</span>
                  <span className="text-sm font-bold text-gray-900">
                    {empresaAtualFiltro ? empresaAtualFiltro.nome : 'TODAS AS EMPRESAS'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-gray-500 block text-[10px] uppercase font-bold">CNPJ:</span>
                  <span className="font-mono font-semibold text-gray-800">
                    {empresaAtualFiltro?.cnpj || '-'}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left border-collapse border border-gray-300">
                  <thead className="bg-gray-100 uppercase font-bold">
                    <tr>
                      <th className="border border-gray-300 p-1.5">Placa</th>
                      <th className="border border-gray-300 p-1.5">Veículo</th>
                      <th className="border border-gray-300 p-1.5">KM</th>
                      <th className="border border-gray-300 p-1.5">Data</th>
                      <th className="border border-gray-300 p-1.5">Valor (R$)</th>
                      <th className="border border-gray-300 p-1.5">Serviço</th>
                      <th className="border border-gray-300 p-1.5">Assinatura / Motorista</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lavagensFiltradas.map((lav) => (
                      <tr key={lav.id} className="border-b border-gray-200">
                        <td className="border border-gray-300 p-1.5 font-mono font-bold">{lav.placa}</td>
                        <td className="border border-gray-300 p-1.5">{lav.veiculo}</td>
                        <td className="border border-gray-300 p-1.5 font-mono">{lav.km || '-'}</td>
                        <td className="border border-gray-300 p-1.5 font-mono">{formatarDataBR(lav.data_lavagem)}</td>
                        <td className="border border-gray-300 p-1.5 font-bold">R$ {Number(lav.valor).toFixed(2)}</td>
                        <td className="border border-gray-300 p-1.5">{lav.servico}</td>
                        <td className="border border-gray-300 p-1.5 text-gray-600">{lav.motorista_assinatura || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-100 font-bold">
                    <tr>
                      <td colSpan={4} className="border border-gray-300 p-2 text-right">
                        TOTAL GERAL ({lavagensFiltradas.length} lavagens):
                      </td>
                      <td className="border border-gray-300 p-2 text-sm text-gray-900 font-bold">
                        R$ {estatisticas.valorTotalMes.toFixed(2)}
                      </td>
                      <td colSpan={2} className="border border-gray-300 p-2"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-8 pt-8">
                <div className="text-center">
                  <div className="border-t border-gray-400 pt-1">
                    <p className="font-semibold">{prestadoraInfo.nome}</p>
                    <p className="text-[10px] text-gray-500">Responsável pelo Lava-Jato</p>
                  </div>
                </div>
                <div className="text-center">
                  <div className="border-t border-gray-400 pt-1">
                    <p className="font-semibold">{empresaAtualFiltro?.nome || 'Cliente Conveniado'}</p>
                    <p className="text-[10px] text-gray-500">De acordo do Gestor da Frota</p>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 print:hidden">
              <Button variant="outline" onClick={() => setDialogRelatorioOpen(false)}>
                Fechar
              </Button>
              <Button
                onClick={() => window.print()}
                className="bg-primary text-primary-foreground gap-1.5"
              >
                <Printer className="h-4 w-4" />
                Imprimir Documento
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal de Impressão Térmica 80mm / 58mm */}
        <ThermalReceiptModal
          open={showThermalModal}
          onOpenChange={setShowThermalModal}
          data={thermalData}
        />
      </div>
    </MainLayout>
  );
};

export default ConveniosLavaJatoPage;
