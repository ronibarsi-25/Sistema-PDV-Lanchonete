import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/sonner';
import { Printer, Copy, Check, FileText, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import type { EmpresaConfig } from '@/types/types';

export type ThermalRollWidth = '80mm' | '58mm';

export interface ThermalReceiptItem {
  nome: string;
  quantidade: number;
  precoUnitario: number;
  subtotal: number;
  observacao?: string;
}

export interface ThermalReceiptData {
  tipo: 'venda' | 'comanda' | 'pre_conta' | 'fechamento_turno' | 'quitacao_convenio' | 'teste';
  titulo?: string;
  codigoIdentificador?: string;
  dataHora?: string;
  operadorNome?: string;
  clienteNome?: string;
  clienteDocumento?: string;
  mesaOuPlaca?: string;
  itens?: ThermalReceiptItem[];
  subtotal?: number;
  desconto?: number;
  acrescimo?: number;
  total: number;
  formaPagamento?: string;
  valorRecebido?: number;
  troco?: number;
  // Para fechamento de turno
  dadosTurno?: {
    saldoInicial: number;
    totalVendasDinheiro: number;
    totalVendasPix: number;
    totalVendasCartao: number;
    totalVendasOutros: number;
    totalSuprimentos: number;
    totalSangrias: number;
    saldoApurado: number;
    saldoInformado: number;
    diferenca: number;
  };
  // Para convênios
  dadosConvenio?: {
    empresaNome: string;
    cnpj?: string;
    mesReferencia?: string;
    totalLavagens?: number;
    veiculos?: Array<{ placa: string; servico: string; data: string; valor: number }>;
  };
  observacoes?: string;
}

interface ThermalReceiptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: ThermalReceiptData | null;
  empresaConfig?: EmpresaConfig | null;
  defaultWidth?: ThermalRollWidth;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  open,
  onOpenChange,
  data,
  empresaConfig,
  defaultWidth = '80mm',
}) => {
  const [rollWidth, setRollWidth] = useState<ThermalRollWidth>(() => {
    const saved = localStorage.getItem('thermal_printer_width') as ThermalRollWidth;
    return saved === '58mm' || saved === '80mm' ? saved : defaultWidth;
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (empresaConfig?.largura_bobina_padrao) {
      const w = empresaConfig.largura_bobina_padrao as ThermalRollWidth;
      if (w === '58mm' || w === '80mm') {
        const saved = localStorage.getItem('thermal_printer_width');
        if (!saved) setRollWidth(w);
      }
    }
  }, [empresaConfig]);

  if (!data) return null;

  const handleSetWidth = (w: ThermalRollWidth) => {
    setRollWidth(w);
    localStorage.setItem('thermal_printer_width', w);
    toast.success(`Formato alternado para bobina térmica de ${w}`);
  };

  const dataFormatada = data.dataHora || new Date().toLocaleString('pt-BR');
  const nomeFantasia = empresaConfig?.nome_fantasia || 'SISTEMA PDV & LAVA-JATO';
  const razaoSocial = empresaConfig?.razao_social || '';
  const cnpj = empresaConfig?.cnpj || '';
  const telefone = empresaConfig?.telefone || '';
  const endereco = [empresaConfig?.endereco, empresaConfig?.cidade, empresaConfig?.estado]
    .filter(Boolean)
    .join(' - ');
  const rodape =
    empresaConfig?.mensagem_rodape ||
    '*** Obrigado pela preferência! Volte Sempre ***';

  // Gerar texto puro para cópia ESC/POS ou WhatsApp
  const gerarTextoPuro = (): string => {
    const maxCols = rollWidth === '80mm' ? 48 : 32;
    const div = '='.repeat(maxCols);
    const tracejado = '-'.repeat(maxCols);

    const center = (str: string) => {
      const s = str.substring(0, maxCols);
      const space = Math.max(0, Math.floor((maxCols - s.length) / 2));
      return ' '.repeat(space) + s;
    };

    const padRow = (col1: string, col2: string) => {
      const len = maxCols - col1.length - col2.length;
      if (len < 1) return `${col1}\n${' '.repeat(maxCols - col2.length)}${col2}`;
      return col1 + ' '.repeat(len) + col2;
    };

    const lines: string[] = [];
    lines.push(center(nomeFantasia));
    if (razaoSocial && razaoSocial !== nomeFantasia) lines.push(center(razaoSocial));
    if (cnpj) lines.push(center(`CNPJ: ${cnpj}`));
    if (telefone) lines.push(center(`Tel: ${telefone}`));
    if (endereco) lines.push(center(endereco));
    lines.push(div);

    lines.push(center(data.titulo || 'CUPOM NÃO FISCAL'));
    if (data.codigoIdentificador) lines.push(center(`COD: ${data.codigoIdentificador}`));
    lines.push(padRow(`Data: ${dataFormatada}`, `Op: ${data.operadorNome || 'Caixa'}`));
    if (data.clienteNome) lines.push(`Cliente: ${data.clienteNome}`);
    if (data.mesaOuPlaca) lines.push(`Identificação: ${data.mesaOuPlaca}`);
    lines.push(tracejado);

    if (data.itens && data.itens.length > 0) {
      if (rollWidth === '80mm') {
        lines.push('QTD  ITEM / DESCRICAO            UNIT     TOTAL');
        lines.push(tracejado);
        data.itens.forEach((it) => {
          const qtd = it.quantidade.toString().padEnd(4);
          const nome = it.nome.substring(0, 24).padEnd(25);
          const un = it.precoUnitario.toFixed(2).padStart(8);
          const tot = it.subtotal.toFixed(2).padStart(8);
          lines.push(`${qtd} ${nome} ${un} ${tot}`);
        });
      } else {
        lines.push('QTD ITEM                  TOTAL');
        lines.push(tracejado);
        data.itens.forEach((it) => {
          lines.push(`${it.quantidade}x ${it.nome.substring(0, 18)}`);
          lines.push(padRow(`   @ R$ ${it.precoUnitario.toFixed(2)}`, `R$ ${it.subtotal.toFixed(2)}`));
        });
      }
      lines.push(tracejado);
    }

    if (data.dadosTurno) {
      const dt = data.dadosTurno;
      lines.push(padRow('Fundo Inicial:', `R$ ${dt.saldoInicial.toFixed(2)}`));
      lines.push(padRow('Vendas Dinheiro:', `R$ ${dt.totalVendasDinheiro.toFixed(2)}`));
      lines.push(padRow('Vendas PIX:', `R$ ${dt.totalVendasPix.toFixed(2)}`));
      lines.push(padRow('Vendas Cartão:', `R$ ${dt.totalVendasCartao.toFixed(2)}`));
      if (dt.totalSuprimentos > 0) lines.push(padRow('Suprimentos (+):', `R$ ${dt.totalSuprimentos.toFixed(2)}`));
      if (dt.totalSangrias > 0) lines.push(padRow('Sangrias (-):', `R$ ${dt.totalSangrias.toFixed(2)}`));
      lines.push(tracejado);
      lines.push(padRow('Saldo em Caixa Apurado:', `R$ ${dt.saldoApurado.toFixed(2)}`));
      lines.push(padRow('Saldo Informado:', `R$ ${dt.saldoInformado.toFixed(2)}`));
      lines.push(padRow('Diferença (Sobra/Falta):', `R$ ${dt.diferenca.toFixed(2)}`));
      lines.push(tracejado);
    }

    if (data.subtotal !== undefined && data.subtotal !== data.total) {
      lines.push(padRow('Subtotal:', `R$ ${data.subtotal.toFixed(2)}`));
    }
    if (data.desconto && data.desconto > 0) {
      lines.push(padRow('Desconto:', `- R$ ${data.desconto.toFixed(2)}`));
    }
    if (data.acrescimo && data.acrescimo > 0) {
      lines.push(padRow('Acréscimo:', `+ R$ ${data.acrescimo.toFixed(2)}`));
    }

    lines.push(padRow('TOTAL A PAGAR:', `R$ ${data.total.toFixed(2)}`));

    if (data.formaPagamento) {
      lines.push(padRow('Forma de Pagto:', data.formaPagamento.toUpperCase()));
    }
    if (data.valorRecebido && data.valorRecebido > 0) {
      lines.push(padRow('Valor Recebido:', `R$ ${data.valorRecebido.toFixed(2)}`));
    }
    if (data.troco !== undefined && data.troco > 0) {
      lines.push(padRow('Troco:', `R$ ${data.troco.toFixed(2)}`));
    }

    lines.push(div);
    lines.push(center(rodape));
    lines.push(center('SISTEMA DE GESTAO OPERACIONAL'));

    return lines.join('\n');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = () => {
    const text = gerarTextoPuro();
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Cupom copiado em formato texto/ESC-POS!');
    setTimeout(() => setCopied(false), 2000);
  };

  const is80 = rollWidth === '80mm';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg max-h-[92dvh] overflow-y-auto">
        <DialogHeader className="pb-2 border-b">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <DialogTitle className="text-base flex items-center gap-2">
              <Printer className="w-5 h-5 text-primary" />
              Impressão Térmica
            </DialogTitle>

            {/* Alternância de Largura 80mm vs 58mm */}
            <div className="flex items-center gap-1 bg-muted p-1 rounded-lg border self-start sm:self-auto">
              <Button
                type="button"
                variant={is80 ? 'default' : 'ghost'}
                size="sm"
                className="h-7 text-xs px-2.5 font-mono"
                onClick={() => handleSetWidth('80mm')}
              >
                80mm
              </Button>
              <Button
                type="button"
                variant={!is80 ? 'default' : 'ghost'}
                size="sm"
                className="h-7 text-xs px-2.5 font-mono"
                onClick={() => handleSetWidth('58mm')}
              >
                58mm
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Informação do Formato Selecionado */}
        <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
          <span>
            Bobina: <strong className="text-foreground">{rollWidth}</strong> (
            {is80 ? '~48 colunas / 72mm útil' : '~32 colunas / 48mm útil'})
          </span>
          <Badge variant="outline" className="text-[10px] font-mono uppercase">
            {is80 ? 'Padrão Balcão' : 'Bobina Compacta'}
          </Badge>
        </div>

        {/* CONTAINER DE PRÉ-VISUALIZAÇÃO TÉRMICA & IMPRESSÃO */}
        <div className="flex justify-center p-2 sm:p-4 bg-muted/60 rounded-xl border overflow-x-auto">
          {/* O elemento com ID 'thermal-receipt-print-area' é capturado pelo CSS de impressão */}
          <div
            id="thermal-receipt-print-area"
            className={`bg-white text-black font-mono shadow-md rounded border border-gray-300 p-3 select-text leading-tight transition-all duration-200 ${
              is80 ? 'w-[320px] text-[12px]' : 'w-[230px] text-[10.5px]'
            }`}
            style={{
              fontFamily: '"Courier New", Courier, monospace',
              color: '#000000',
              backgroundColor: '#ffffff',
            }}
          >
            {/* Cabeçalho da Empresa */}
            <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-gray-400">
              <div className="font-bold text-[13px] uppercase tracking-tight">{nomeFantasia}</div>
              {razaoSocial && razaoSocial !== nomeFantasia && (
                <div className="text-[10px] text-gray-700">{razaoSocial}</div>
              )}
              {cnpj && <div className="text-[10px] text-gray-700">CNPJ: {cnpj}</div>}
              {telefone && <div className="text-[10px] text-gray-700">Tel: {telefone}</div>}
              {endereco && <div className="text-[9.5px] text-gray-600 leading-none">{endereco}</div>}
            </div>

            {/* Identificação do Documento */}
            <div className="text-center py-1.5 border-b border-dashed border-gray-400">
              <div className="font-bold uppercase tracking-wider text-[11px]">
                {data.titulo || 'CUPOM NÃO FISCAL'}
              </div>
              {data.codigoIdentificador && (
                <div className="text-[10px] text-gray-700">CONTROLE: {data.codigoIdentificador}</div>
              )}
            </div>

            {/* Metadados da Venda */}
            <div className="py-1.5 space-y-0.5 text-[10.5px] border-b border-dashed border-gray-400">
              <div className="flex justify-between">
                <span>Data: {dataFormatada.split(' ')[0]}</span>
                <span>Hora: {dataFormatada.split(' ')[1] || ''}</span>
              </div>
              <div className="flex justify-between">
                <span>Operador:</span>
                <span className="font-semibold">{data.operadorNome || 'Caixa'}</span>
              </div>
              {data.clienteNome && (
                <div className="truncate">
                  <span>Cliente: </span>
                  <span className="font-bold">{data.clienteNome}</span>
                </div>
              )}
              {data.mesaOuPlaca && (
                <div className="font-semibold bg-gray-100 p-0.5 rounded text-center my-0.5">
                  REF: {data.mesaOuPlaca}
                </div>
              )}
            </div>

            {/* Itens */}
            {data.itens && data.itens.length > 0 && (
              <div className="py-1.5 border-b border-dashed border-gray-400">
                {is80 ? (
                  <div className="grid grid-cols-12 text-[10px] font-bold border-b border-gray-300 pb-0.5 mb-1">
                    <span className="col-span-2">QTD</span>
                    <span className="col-span-6">DESCRIÇÃO</span>
                    <span className="col-span-2 text-right">UN</span>
                    <span className="col-span-2 text-right">TOTAL</span>
                  </div>
                ) : (
                  <div className="flex justify-between text-[10px] font-bold border-b border-gray-300 pb-0.5 mb-1">
                    <span>QTD / DESCRIÇÃO</span>
                    <span>TOTAL</span>
                  </div>
                )}

                <div className="space-y-1">
                  {data.itens.map((it, idx) => (
                    <div key={idx} className="leading-tight">
                      {is80 ? (
                        <div className="grid grid-cols-12 items-baseline">
                          <span className="col-span-2">{it.quantidade}x</span>
                          <span className="col-span-6 truncate font-medium">{it.nome}</span>
                          <span className="col-span-2 text-right text-gray-700">
                            {it.precoUnitario.toFixed(2)}
                          </span>
                          <span className="col-span-2 text-right font-bold">
                            {it.subtotal.toFixed(2)}
                          </span>
                        </div>
                      ) : (
                        <div>
                          <div className="flex justify-between font-medium">
                            <span className="truncate pr-1">
                              {it.quantidade}x {it.nome}
                            </span>
                            <span className="font-bold shrink-0">
                              R$ {it.subtotal.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-[9px] text-gray-600 pl-4">
                            @ R$ {it.precoUnitario.toFixed(2)}
                          </div>
                        </div>
                      )}
                      {it.observacao && (
                        <div className="text-[9px] italic text-gray-600 pl-2">
                          * {it.observacao}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dados de Fechamento de Turno (se aplicável) */}
            {data.dadosTurno && (
              <div className="py-1.5 border-b border-dashed border-gray-400 space-y-0.5 text-[10.5px]">
                <div className="font-bold text-center uppercase pb-1 text-[11px]">
                  RESUMO FINANCEIRO DO TURNO
                </div>
                <div className="flex justify-between">
                  <span>Fundo de Troco Inicial:</span>
                  <span>R$ {data.dadosTurno.saldoInicial.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Vendas Dinheiro:</span>
                  <span>R$ {data.dadosTurno.totalVendasDinheiro.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Vendas PIX:</span>
                  <span>R$ {data.dadosTurno.totalVendasPix.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Vendas Cartão:</span>
                  <span>R$ {data.dadosTurno.totalVendasCartao.toFixed(2)}</span>
                </div>
                {data.dadosTurno.totalSuprimentos > 0 && (
                  <div className="flex justify-between text-gray-800">
                    <span>Suprimentos (+):</span>
                    <span>R$ {data.dadosTurno.totalSuprimentos.toFixed(2)}</span>
                  </div>
                )}
                {data.dadosTurno.totalSangrias > 0 && (
                  <div className="flex justify-between text-gray-800">
                    <span>Sangrias (-):</span>
                    <span>R$ {data.dadosTurno.totalSangrias.toFixed(2)}</span>
                  </div>
                )}
                <div className="border-t border-gray-300 pt-1 mt-1 font-bold flex justify-between">
                  <span>Saldo Apurado:</span>
                  <span>R$ {data.dadosTurno.saldoApurado.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Saldo Informado:</span>
                  <span>R$ {data.dadosTurno.saldoInformado.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Divergência:</span>
                  <span className={data.dadosTurno.diferenca < 0 ? 'text-red-600' : ''}>
                    R$ {data.dadosTurno.diferenca.toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {/* Totais e Pagamentos */}
            <div className="py-1.5 space-y-0.5 border-b border-dashed border-gray-400 text-[11px]">
              {data.subtotal !== undefined && data.subtotal !== data.total && (
                <div className="flex justify-between text-gray-700">
                  <span>Subtotal:</span>
                  <span>R$ {data.subtotal.toFixed(2)}</span>
                </div>
              )}
              {data.desconto && data.desconto > 0 ? (
                <div className="flex justify-between text-gray-700">
                  <span>Desconto:</span>
                  <span>- R$ {data.desconto.toFixed(2)}</span>
                </div>
              ) : null}
              {data.acrescimo && data.acrescimo > 0 ? (
                <div className="flex justify-between text-gray-700">
                  <span>Acréscimo:</span>
                  <span>+ R$ {data.acrescimo.toFixed(2)}</span>
                </div>
              ) : null}

              <div className="flex justify-between text-[13px] font-extrabold pt-1">
                <span>TOTAL:</span>
                <span>R$ {data.total.toFixed(2)}</span>
              </div>

              {data.formaPagamento && (
                <div className="flex justify-between text-[10.5px] pt-0.5">
                  <span>Forma de Pagto:</span>
                  <span className="font-semibold uppercase">{data.formaPagamento}</span>
                </div>
              )}
              {data.valorRecebido && data.valorRecebido > 0 ? (
                <div className="flex justify-between text-[10.5px] text-gray-700">
                  <span>Valor Recebido:</span>
                  <span>R$ {data.valorRecebido.toFixed(2)}</span>
                </div>
              ) : null}
              {data.troco !== undefined && data.troco > 0 ? (
                <div className="flex justify-between text-[10.5px] font-bold">
                  <span>Troco:</span>
                  <span>R$ {data.troco.toFixed(2)}</span>
                </div>
              ) : null}
            </div>

            {/* Rodapé e Mensagem */}
            <div className="pt-2 text-center text-[10px] space-y-1">
              <p className="font-medium text-gray-800 uppercase">{rodape}</p>
              <p className="text-[8.5px] text-gray-500">SISTEMA ME-DO PDV &middot; COMPROVANTE NÃO FISCAL</p>
              <div className="pt-2 border-b-2 border-dotted border-gray-400 w-3/4 mx-auto" />
              <p className="text-[8px] text-gray-400 pt-0.5">&ndash; CORTE AQUI &ndash;</p>
            </div>
          </div>
        </div>

        {/* Estilos CSS @media print injetados dinamicamente para corte e dimensões perfeitas */}
        <style dangerouslySetInnerHTML={{
          __html: `
            @media print {
              @page {
                size: ${is80 ? '80mm auto' : '58mm auto'};
                margin: 0;
              }
              body * {
                visibility: hidden !important;
              }
              #thermal-receipt-print-area, #thermal-receipt-print-area * {
                visibility: visible !important;
              }
              #thermal-receipt-print-area {
                position: fixed !important;
                left: 0 !important;
                top: 0 !important;
                width: ${is80 ? '80mm' : '58mm'} !important;
                margin: 0 !important;
                padding: ${is80 ? '3mm 4mm' : '2mm 3mm'} !important;
                box-shadow: none !important;
                border: none !important;
                background: white !important;
                color: black !important;
                font-family: "Courier New", Courier, monospace !important;
              }
            }
          `
        }} />

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-2 border-t">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={handleCopy}
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado!' : 'Copiar Texto'}
          </Button>

          <Button
            type="button"
            variant="default"
            size="sm"
            className="gap-1.5 font-semibold"
            onClick={handlePrint}
          >
            <Printer className="w-4 h-4" />
            Imprimir ({rollWidth})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
