import { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LogoUploader } from '@/components/empresa/LogoUploader';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/sonner';
import type { EmpresaConfig, Profile, UserRole } from '@/types/types';
import {
  Building2,
  Save,
  Loader2,
  Printer,
  Users,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  SlidersHorizontal,
  ExternalLink,
  Palette,
} from 'lucide-react';
import { CadastrarUsuarioDialog } from '@/components/admin/CadastrarUsuarioDialog';
import { PermissoesUsuarioDialog } from '@/components/admin/PermissoesUsuarioDialog';
import { ThermalReceiptModal, ThermalReceiptData, ThermalRollWidth } from '@/components/pdv/ThermalReceiptModal';
import { ThemeCustomizer } from '@/components/theme/ThemeCustomizer';
import { Link } from 'react-router-dom';

const roleLabels: Record<string, string> = {
  admin: 'Administrador Geral',
  gerente: 'Gerente Operacional',
  caixa: 'Operador de Caixa / PDV',
  garcom: 'Garçom / Atendente',
  cozinha: 'Cozinha / KDS',
  lavajato: 'Operador Lava-Jato',
  user: 'Usuário Básico',
};

const roleColors: Record<string, string> = {
  admin: 'bg-primary text-primary-foreground',
  gerente: 'bg-purple-600/20 text-purple-400 border-purple-500/30',
  caixa: 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30',
  garcom: 'bg-amber-600/20 text-amber-400 border-amber-500/30',
  cozinha: 'bg-blue-600/20 text-blue-400 border-blue-500/30',
  lavajato: 'bg-cyan-600/20 text-cyan-400 border-cyan-500/30',
  user: 'bg-muted text-muted-foreground',
};

export default function ConfigPage() {
  const [config, setConfig] = useState<EmpresaConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);

  // Empresa
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [razaoSocial, setRazaoSocial] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [endereco, setEndereco] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('');
  const [cep, setCep] = useState('');

  // Impressão Térmica
  const [larguraBobina, setLarguraBobina] = useState<ThermalRollWidth>('80mm');
  const [mensagemRodape, setMensagemRodape] = useState('Obrigado pela preferência! Volte sempre.');
  const [imprimirAutomatico, setImprimirAutomatico] = useState(false);
  const [showTestReceipt, setShowTestReceipt] = useState(false);

  // Usuários
  const [usuarios, setUsuarios] = useState<Profile[]>([]);
  const [loadingUsuarios, setLoadingUsuarios] = useState(false);
  const [showCadastrarUsuario, setShowCadastrarUsuario] = useState(false);
  const [userForTelas, setUserForTelas] = useState<Profile | null>(null);
  const [showPermissoesTelas, setShowPermissoesTelas] = useState(false);

  const carregar = async () => {
    setLoading(true);
    const { data } = await supabase.from('empresa_config').select('*').maybeSingle();
    if (data) {
      const c = data as EmpresaConfig & { imprimir_automatico?: boolean };
      setConfig(c);
      setNomeFantasia(c.nome_fantasia ?? '');
      setRazaoSocial(c.razao_social ?? '');
      setCnpj(c.cnpj ?? '');
      setTelefone(c.telefone ?? '');
      setEmail(c.email ?? '');
      setEndereco(c.endereco ?? '');
      setCidade(c.cidade ?? '');
      setEstado(c.estado ?? '');
      setCep(c.cep ?? '');
      if (c.largura_bobina_padrao === '58mm' || c.largura_bobina_padrao === '80mm') {
        setLarguraBobina(c.largura_bobina_padrao);
        localStorage.setItem('thermal_printer_width', c.largura_bobina_padrao);
      }
      if (c.mensagem_rodape) setMensagemRodape(c.mensagem_rodape);
      if (c.imprimir_automatico !== undefined) setImprimirAutomatico(!!c.imprimir_automatico);
    }
    setLoading(false);
  };

  const carregarUsuarios = async () => {
    setLoadingUsuarios(true);
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (data) setUsuarios(data as Profile[]);
    setLoadingUsuarios(false);
  };

  useEffect(() => {
    carregar();
    carregarUsuarios();
  }, []);

  const salvar = async () => {
    setSalvando(true);
    const payload = {
      nome_fantasia: nomeFantasia.trim() || null,
      razao_social: razaoSocial.trim() || null,
      cnpj: cnpj.trim() || null,
      telefone: telefone.trim() || null,
      email: email.trim() || null,
      endereco: endereco.trim() || null,
      cidade: cidade.trim() || null,
      estado: estado.trim() || null,
      cep: cep.trim() || null,
      largura_bobina_padrao: larguraBobina,
      mensagem_rodape: mensagemRodape.trim() || null,
      imprimir_automatico: imprimirAutomatico,
      updated_at: new Date().toISOString(),
    };

    localStorage.setItem('thermal_printer_width', larguraBobina);

    const { error } = config?.id
      ? await supabase.from('empresa_config').update(payload).eq('id', config.id)
      : await supabase.from('empresa_config').insert(payload);

    if (error) {
      toast.error('Erro ao salvar configurações');
    } else {
      toast.success('Configurações salvas com sucesso!');
      carregar();
    }
    setSalvando(false);
  };

  const testReceiptData: ThermalReceiptData = {
    tipo: 'teste',
    titulo: 'CUPOM DE TESTE DE IMPRESSÃO',
    codigoIdentificador: 'TST-001',
    dataHora: new Date().toLocaleString('pt-BR'),
    operadorNome: 'Administrador',
    clienteNome: 'Cliente Teste Balcão',
    itens: [
      { nome: 'X-Tudo Especial Duplo', quantidade: 2, precoUnitario: 24.5, subtotal: 49.0 },
      { nome: 'Refrigerante Lata 350ml', quantidade: 2, precoUnitario: 6.0, subtotal: 12.0 },
      { nome: 'Lavagem Simples + Cera', quantidade: 1, precoUnitario: 45.0, subtotal: 45.0 },
    ],
    subtotal: 106.0,
    desconto: 6.0,
    total: 100.0,
    formaPagamento: 'PIX',
    valorRecebido: 100.0,
    troco: 0.0,
    observacoes: 'Teste de layout e corte para bobina térmica.',
  };

  return (
    <MainLayout>
      <div className="space-y-5 max-w-4xl pb-10">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            Configurações do Sistema
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Gerencie dados cadastrais, aparência do sistema, layout de bobina térmica (80mm e 58mm) e contas de operadores
          </p>
        </div>

        <Tabs defaultValue="impressao" className="space-y-4">
          <TabsList className="grid grid-cols-2 md:grid-cols-4 w-full max-w-xl h-auto md:h-9">
            <TabsTrigger value="impressao" className="text-xs gap-1.5">
              <Printer className="w-3.5 h-3.5" />
              Impressão Térmica
            </TabsTrigger>
            <TabsTrigger value="empresa" className="text-xs gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              Empresa
            </TabsTrigger>
            <TabsTrigger value="usuarios" className="text-xs gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Usuários
            </TabsTrigger>
            <TabsTrigger value="aparencia" className="text-xs gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              Aparência
            </TabsTrigger>
          </TabsList>

          {/* ── ABA 1: IMPRESSÃO TÉRMICA (80mm & 58mm) ────────────────────────── */}
          <TabsContent value="impressao" className="space-y-4">
            <Card className="shadow-card border-border/80">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Printer className="w-4 h-4 text-primary" />
                    Padrão de Cupons e Recibos Térmicos
                  </span>
                  <Badge variant="outline" className="text-xs font-mono">
                    Bobina: {larguraBobina}
                  </Badge>
                </CardTitle>
                <CardDescription className="text-xs">
                  Ajuste o layout e as larguras dos cupons para impressoras térmicas ESC/POS de 80mm ou 58mm.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Seleção do Tipo de Bobina */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Largura Padrão da Bobina Térmica</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div
                      onClick={() => setLarguraBobina('80mm')}
                      className={`p-3.5 rounded-lg border-2 cursor-pointer transition-all ${
                        larguraBobina === '80mm'
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-border hover:border-muted-foreground/30'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                          Bobina 80mm
                          {larguraBobina === '80mm' && (
                            <CheckCircle2 className="w-4 h-4 text-primary" />
                          )}
                        </span>
                        <Badge variant="secondary" className="text-[10px]">
                          Padrão de Balcão
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Largura de impressão de ~72mm (~48 colunas). Formatação em tabela completa com
                        quantidade, descrição, preço unitário e total por item alinhados.
                      </p>
                    </div>

                    <div
                      onClick={() => setLarguraBobina('58mm')}
                      className={`p-3.5 rounded-lg border-2 cursor-pointer transition-all ${
                        larguraBobina === '58mm'
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-border hover:border-muted-foreground/30'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                          Bobina 58mm
                          {larguraBobina === '58mm' && (
                            <CheckCircle2 className="w-4 h-4 text-primary" />
                          )}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          Compacto / Portátil
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Largura de impressão de ~48mm (~32 colunas). Formatação condensada otimizada para
                        mini-impressoras e terminais compactos sem quebra de texto.
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Mensagem de Rodapé */}
                <div className="space-y-1.5">
                  <Label className="text-xs">Mensagem de Rodapé do Cupom</Label>
                  <Input
                    value={mensagemRodape}
                    onChange={(e) => setMensagemRodape(e.target.value)}
                    placeholder="Ex: Obrigado pela preferência! Volte sempre."
                    className="h-9 text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Texto impresso ao final do cupom, antes da linha de corte.
                  </p>
                </div>

                {/* Imprimir automaticamente */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div className="space-y-0.5">
                    <Label className="text-xs font-semibold cursor-pointer">
                      Exibir Comprovante Automaticamente no PDV
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Abre a janela de impressão térmica imediatamente após a conclusão da venda no caixa.
                    </p>
                  </div>
                  <Switch
                    checked={imprimirAutomatico}
                    onCheckedChange={setImprimirAutomatico}
                  />
                </div>

                {/* Ações */}
                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-2 text-xs"
                    onClick={() => setShowTestReceipt(true)}
                  >
                    <Printer className="w-4 h-4 text-primary" />
                    Testar Impressão ({larguraBobina})
                  </Button>

                  <Button
                    onClick={salvar}
                    disabled={salvando}
                    className="gap-2 text-xs sm:ml-auto"
                  >
                    {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {salvando ? 'Salvando...' : 'Salvar Preferências de Impressão'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── ABA 2: DADOS DA EMPRESA ───────────────────────────────────────── */}
          <TabsContent value="empresa" className="space-y-4">
            <Card className="shadow-card border-border/80">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Informações Cadastrais da Empresa</CardTitle>
                <CardDescription className="text-xs">
                  Estes dados são impressos no cabeçalho dos cupons térmicos e relatórios gerenciais.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {loading ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">Carregando...</div>
                ) : (
                  <>
                    <LogoUploader
                      logoUrl={config?.logo_url ?? null}
                      configId={config?.id ?? null}
                      nomeFantasia={nomeFantasia}
                      onUpdated={(url) => setConfig((prev) => (prev ? { ...prev, logo_url: url } : prev))}
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Nome Fantasia (Cabeçalho do Cupom)</Label>
                        <Input
                          value={nomeFantasia}
                          onChange={(e) => setNomeFantasia(e.target.value)}
                          placeholder="Ex: Lanchonete & Lava-Jato Central"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Razão Social</Label>
                        <Input
                          value={razaoSocial}
                          onChange={(e) => setRazaoSocial(e.target.value)}
                          placeholder="Nome empresarial completo"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">CNPJ</Label>
                        <Input
                          value={cnpj}
                          onChange={(e) => setCnpj(e.target.value)}
                          placeholder="00.000.000/0000-00"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Telefone / WhatsApp</Label>
                        <Input
                          value={telefone}
                          onChange={(e) => setTelefone(e.target.value)}
                          placeholder="(00) 00000-0000"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Email</Label>
                        <Input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="contato@empresa.com"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">CEP</Label>
                        <Input
                          value={cep}
                          onChange={(e) => setCep(e.target.value)}
                          placeholder="00000-000"
                          className="h-9 text-xs"
                        />
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-1.5">
                      <Label className="text-xs">Endereço Completo</Label>
                      <Input
                        value={endereco}
                        onChange={(e) => setEndereco(e.target.value)}
                        placeholder="Rua, número, bairro"
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Cidade</Label>
                        <Input
                          value={cidade}
                          onChange={(e) => setCidade(e.target.value)}
                          placeholder="Cidade"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Estado</Label>
                        <Input
                          value={estado}
                          onChange={(e) => setEstado(e.target.value)}
                          placeholder="UF"
                          className="h-9 text-xs"
                          maxLength={2}
                        />
                      </div>
                    </div>

                    <Button onClick={salvar} disabled={salvando} className="w-full gap-2 text-xs">
                      {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      {salvando ? 'Salvando...' : 'Salvar Dados da Empresa'}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── ABA 3: USUÁRIOS E OPERADORES ─────────────────────────────────── */}
          <TabsContent value="usuarios" className="space-y-4">
            <Card className="shadow-card border-border/80">
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary" />
                      Gestão de Usuários & Operadores
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      Cadastre novos funcionários e controle os níveis de acesso ao sistema corporativo.
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      className="gap-1.5 text-xs font-semibold"
                      onClick={() => setShowCadastrarUsuario(true)}
                    >
                      <UserPlus className="w-4 h-4" />
                      Novo Usuário
                    </Button>

                    <Button size="sm" variant="outline" asChild className="gap-1.5 text-xs">
                      <Link to="/admin/usuarios">
                        <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                        Matriz de Permissões
                        <ExternalLink className="w-3 h-3 ml-0.5 text-muted-foreground" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-2.5 rounded-lg bg-muted/40 border text-xs text-muted-foreground flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-foreground">Acesso Controlado:</span> O cadastro público
                    na tela de entrada foi desativado por segurança. Somente administradores cadastram novos operadores
                    aqui nas Configurações.
                  </div>
                </div>

                {loadingUsuarios ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">Carregando usuários...</div>
                ) : (
                  <div className="border rounded-lg overflow-x-auto">
                    <table className="w-full text-xs [&>div]:max-w-full">
                      <thead className="bg-muted/50 border-b">
                        <tr>
                          <th className="py-2.5 px-3 text-left font-semibold text-muted-foreground whitespace-nowrap">
                            Usuário
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold text-muted-foreground whitespace-nowrap">
                            Cargo / Função
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold text-muted-foreground whitespace-nowrap">
                            E-mail
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold text-muted-foreground whitespace-nowrap">
                            Cadastrado Em
                          </th>
                          <th className="py-2.5 px-3 text-right font-semibold text-muted-foreground whitespace-nowrap">
                            Ação
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {usuarios.map((u) => (
                          <tr key={u.id} className="hover:bg-muted/30">
                            <td className="py-2.5 px-3 font-semibold font-mono text-foreground">
                              {u.username || 'Sem usuário'}
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-medium border ${roleColors[u.role] || ''}`}
                              >
                                {roleLabels[u.role] || u.role}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground font-mono">
                              {u.email || '-'}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground font-mono">
                              {u.created_at ? new Date(u.created_at).toLocaleDateString('pt-BR') : '—'}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs px-2.5 border-primary/40 text-primary hover:bg-primary/10 gap-1"
                                  onClick={() => {
                                    setUserForTelas(u);
                                    setShowPermissoesTelas(true);
                                  }}
                                >
                                  <ShieldCheck className="w-3 h-3" />
                                  Permissões de Telas
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── ABA 4: APARÊNCIA E TEMA ─────────────────────────────────────── */}
          <TabsContent value="aparencia" className="space-y-4">
            <Card className="shadow-card border-border/80">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Palette className="w-4 h-4 text-primary" />
                  Tema e Cores do Sistema
                </CardTitle>
                <CardDescription className="text-xs">
                  Personalize o modo de exibição (claro/escuro) e a paleta de cores de destaque. A preferência fica salva neste dispositivo.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ThemeCustomizer />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Modal de Cadastro de Novo Usuário */}
        <CadastrarUsuarioDialog
          open={showCadastrarUsuario}
          onOpenChange={setShowCadastrarUsuario}
          onSuccess={carregarUsuarios}
        />

        {/* Modal de Permissões Individuais de Telas */}
        <PermissoesUsuarioDialog
          open={showPermissoesTelas}
          onOpenChange={setShowPermissoesTelas}
          usuario={userForTelas}
          onSuccess={carregarUsuarios}
        />

        {/* Modal de Teste de Impressão Térmica */}
        <ThermalReceiptModal
          open={showTestReceipt}
          onOpenChange={setShowTestReceipt}
          data={testReceiptData}
          empresaConfig={{
            id: config?.id || 'cfg',
            nome_fantasia: nomeFantasia,
            razao_social: razaoSocial,
            cnpj: cnpj,
            telefone: telefone,
            email: email,
            endereco: endereco,
            cidade: cidade,
            estado: estado,
            cep: cep,
            largura_bobina_padrao: larguraBobina,
            mensagem_rodape: mensagemRodape,
          }}
          defaultWidth={larguraBobina}
        />
      </div>
    </MainLayout>
  );
}
