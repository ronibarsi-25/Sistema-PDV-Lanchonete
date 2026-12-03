import * as XLSX from 'xlsx';
import type { EmpresaConveniada, LavagemFrota, EmpresaConfig } from '@/types/types';

export interface PrestadoraInfo {
  nome: string;
  cnpj: string;
  endereco: string;
  cidadeEstadoCep: string;
}

export const PRESTADORA_PADRAO: PrestadoraInfo = {
  nome: 'AUTO TRUK R.O LTDA',
  cnpj: '42.443.905/00001-86',
  endereco: 'Rua da ponte, 27',
  cidadeEstadoCep: 'Siderurgica - Sabará/MG  CEP:34515-190',
};

export function obterDadosPrestadora(config?: EmpresaConfig | null): PrestadoraInfo {
  if (!config) return PRESTADORA_PADRAO;
  return {
    nome: config.razao_social || config.nome_fantasia || PRESTADORA_PADRAO.nome,
    cnpj: config.cnpj || PRESTADORA_PADRAO.cnpj,
    endereco: config.endereco || PRESTADORA_PADRAO.endereco,
    cidadeEstadoCep: `${config.cidade || 'Sabará'}/${config.estado || 'MG'}  CEP:${config.cep || '34515-190'}`,
  };
}

/**
 * Converte data para string DD/MM/YYYY
 */
export function formatarDataBR(dataStr?: string | Date | null): string {
  if (!dataStr) return '';
  try {
    if (dataStr instanceof Date) {
      const d = String(dataStr.getDate()).padStart(2, '0');
      const m = String(dataStr.getMonth() + 1).padStart(2, '0');
      const y = dataStr.getFullYear();
      return `${d}/${m}/${y}`;
    }
    const partes = String(dataStr).split('T')[0].split('-');
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return String(dataStr);
  } catch {
    return String(dataStr || '');
  }
}

/**
 * Converte string DD/MM/YYYY ou serial Excel para YYYY-MM-DD
 */
export function converterParaDataISO(valor: any): string {
  if (!valor) return new Date().toISOString().split('T')[0];
  
  if (typeof valor === 'number') {
    // Serial do Excel (dias desde 1900-01-01)
    const dataJs = new Date(Math.round((valor - 25569) * 86400 * 1000));
    return dataJs.toISOString().split('T')[0];
  }

  const str = String(valor).trim();
  // Se for DD/MM/YYYY
  const regexBR = /^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/;
  const matchBR = str.match(regexBR);
  if (matchBR) {
    const dia = matchBR[1].padStart(2, '0');
    const mes = matchBR[2].padStart(2, '0');
    let ano = matchBR[3];
    if (ano.length === 2) ano = `20${ano}`;
    return `${ano}-${mes}-${dia}`;
  }

  // Se já for YYYY-MM-DD
  const regexISO = /^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/;
  const matchISO = str.match(regexISO);
  if (matchISO) {
    return `${matchISO[1]}-${matchISO[2].padStart(2, '0')}-${matchISO[3].padStart(2, '0')}`;
  }

  return new Date().toISOString().split('T')[0];
}

/**
 * Exporta a planilha exatamente no modelo das frotas da Auto Truk / Lava Jato
 */
export function exportarPlanilhaModeloConvenio({
  empresa,
  lavagens,
  prestadoraConfig,
  mesReferencia,
}: {
  empresa: EmpresaConveniada;
  lavagens: LavagemFrota[];
  prestadoraConfig?: EmpresaConfig | null;
  mesReferencia?: string;
}) {
  const prestadora = obterDadosPrestadora(prestadoraConfig);
  const wb = XLSX.utils.book_new();

  // Construir matriz de linhas seguindo o modelo exato
  const sheetData: any[][] = [
    [prestadora.nome],                                     // Row 1
    [prestadora.cnpj],                                     // Row 2
    [prestadora.endereco],                                 // Row 3
    [prestadora.cidadeEstadoCep],                          // Row 4
    ['  CONTROLE DE LAVAGEM DE VEICULOS' + (mesReferencia ? ` - REF: ${mesReferencia}` : '')], // Row 5
    [empresa.nome.toUpperCase()],                          // Row 6
    [empresa.cnpj ? `CNPJ: ${empresa.cnpj}` : 'CNPJ: -'],  // Row 7
    ['PLACA', 'VEÍCULO', 'KM', 'DATA', 'VALOR', 'SERVIÇO', 'ASSINATURA'], // Row 8
  ];

  let totalValor = 0;

  // Linhas de dados (Row 9 em diante)
  if (lavagens.length === 0) {
    // Linha vazia de exemplo para servir de modelo caso não haja lavagens
    sheetData.push(['', '', '', '', '', '', '']);
  } else {
    lavagens.forEach((lav) => {
      const valorNum = Number(lav.valor) || 0;
      totalValor += valorNum;
      sheetData.push([
        lav.placa.toUpperCase(),
        lav.veiculo.toUpperCase(),
        lav.km || '',
        formatarDataBR(lav.data_lavagem),
        valorNum,
        lav.servico,
        lav.motorista_assinatura || '',
      ]);
    });
  }

  // Linha TOTAL
  sheetData.push(['', '', '', 'TOTAL', totalValor, '', '']);

  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  // Configuração de largura das colunas
  ws['!cols'] = [
    { wch: 14 }, // PLACA
    { wch: 28 }, // VEÍCULO
    { wch: 12 }, // KM
    { wch: 14 }, // DATA
    { wch: 14 }, // VALOR
    { wch: 32 }, // SERVIÇO
    { wch: 24 }, // ASSINATURA
  ];

  const sheetName = 'Controle de Lavagem';
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const cleanName = empresa.nome.replace(/[\/\\?%*:|"<>]/g, '_').trim();
  const sufixoMes = mesReferencia ? `_${mesReferencia}` : '';
  const filename = `${cleanName} - CONTROLE DE LAVAGEM LAVA JATO${sufixoMes}.xlsx`;

  XLSX.writeFile(wb, filename);
}

/**
 * Resultado da importação de uma planilha
 */
export interface ResultadoImportacaoPlanilha {
  sucesso: boolean;
  mensagem: string;
  empresaDetectadaNome?: string;
  empresaDetectadaCnpj?: string;
  registros: {
    placa: string;
    veiculo: string;
    km: number | null;
    data_lavagem: string;
    valor: number;
    servico: string;
    motorista_assinatura: string | null;
  }[];
  linhasIgnoradas: number;
}

/**
 * Importa e analisa uma planilha Excel (.xlsx, .xls ou .csv)
 */
export async function processarArquivoPlanilha(
  file: File
): Promise<ResultadoImportacaoPlanilha> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // Converte para matriz de linhas (array de arrays)
        const rows: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

        if (!rows || rows.length === 0) {
          resolve({
            sucesso: false,
            mensagem: 'A planilha está vazia.',
            registros: [],
            linhasIgnoradas: 0,
          });
          return;
        }

        let empresaDetectadaNome: string | undefined;
        let empresaDetectadaCnpj: string | undefined;

        // Procura a linha de cabeçalho das colunas (que contém "PLACA")
        let headerRowIdx = -1;
        let colPlaca = -1;
        let colVeiculo = -1;
        let colKm = -1;
        let colData = -1;
        let colValor = -1;
        let colServico = -1;
        let colAssinatura = -1;

        for (let r = 0; r < Math.min(rows.length, 15); r++) {
          const row = rows[r];
          // Tenta detectar nome de empresa nas primeiras linhas (modelo padrão linha 6 e 7)
          if (r < 7) {
            const firstCell = String(row[0] || '').trim();
            if (firstCell.toUpperCase().includes('CNPJ:')) {
              empresaDetectadaCnpj = firstCell.replace(/CNPJ:?/i, '').trim();
            } else if (
              firstCell.length > 3 &&
              !firstCell.toUpperCase().includes('AUTO TRUK') &&
              !firstCell.toUpperCase().includes('CONTROLE DE LAVAGEM') &&
              !firstCell.toUpperCase().includes('RUA') &&
              !firstCell.toUpperCase().includes('SIDERURGICA')
            ) {
              empresaDetectadaNome = firstCell;
            }
          }

          // Identificar cabeçalho
          for (let c = 0; c < row.length; c++) {
            const val = String(row[c] || '').toUpperCase().trim();
            if (val === 'PLACA' || val.includes('PLACA')) {
              headerRowIdx = r;
              break;
            }
          }

          if (headerRowIdx !== -1) {
            // Mapear colunas baseado no cabeçalho encontrado
            const headerRow = rows[headerRowIdx];
            for (let c = 0; c < headerRow.length; c++) {
              const colName = String(headerRow[c] || '').toUpperCase().trim();
              if (colName.includes('PLACA')) colPlaca = c;
              else if (colName.includes('VEÍC') || colName.includes('VEIC') || colName.includes('MODELO')) colVeiculo = c;
              else if (colName.includes('KM') || colName.includes('QUILOM')) colKm = c;
              else if (colName.includes('DATA')) colData = c;
              else if (colName.includes('VALOR') || colName.includes('PREÇO') || colName.includes('PRECO')) colValor = c;
              else if (colName.includes('SERVIÇ') || colName.includes('SERVIC')) colServico = c;
              else if (colName.includes('ASSINA') || colName.includes('MOTOR') || colName.includes('CONDUTOR')) colAssinatura = c;
            }
            break;
          }
        }

        // Se não achou "PLACA", assume modelo padrão direto:
        // Se r >= 8 e tem colunas clássicas: 0: PLACA, 1: VEICULO, 2: KM, 3: DATA, 4: VALOR, 5: SERVICO, 6: ASSINATURA
        if (headerRowIdx === -1) {
          headerRowIdx = 7; // Linha 8 (índice 7) no modelo original
          colPlaca = 0;
          colVeiculo = 1;
          colKm = 2;
          colData = 3;
          colValor = 4;
          colServico = 5;
          colAssinatura = 6;
        }

        // Fallbacks se alguma coluna não foi encontrada por nome
        if (colPlaca === -1) colPlaca = 0;
        if (colVeiculo === -1) colVeiculo = 1;
        if (colKm === -1) colKm = 2;
        if (colData === -1) colData = 3;
        if (colValor === -1) colValor = 4;
        if (colServico === -1) colServico = 5;
        if (colAssinatura === -1) colAssinatura = 6;

        const registros: ResultadoImportacaoPlanilha['registros'] = [];
        let linhasIgnoradas = 0;

        for (let r = headerRowIdx + 1; r < rows.length; r++) {
          const row = rows[r];
          if (!row || row.length === 0) continue;

          const placa = String(row[colPlaca] || '').trim().toUpperCase();
          const veiculo = String(row[colVeiculo] || '').trim();
          const kmBruto = row[colKm];
          const dataBruta = row[colData];
          const valorBruto = row[colValor];
          const servico = String(row[colServico] || '').trim();
          const assinatura = String(row[colAssinatura] || '').trim();

          // Ignorar linha de TOTAL ou linhas vazias
          const rowStr = row.map((v) => String(v || '').toUpperCase()).join(' ');
          if (rowStr.includes('TOTAL') || (!placa && !veiculo && !valorBruto)) {
            linhasIgnoradas++;
            continue;
          }

          // Se não tem placa nem veículo, ignora
          if (!placa && !veiculo) {
            linhasIgnoradas++;
            continue;
          }

          // Converter KM
          let km: number | null = null;
          if (kmBruto !== null && kmBruto !== undefined && String(kmBruto).trim() !== '') {
            const parsedKm = parseInt(String(kmBruto).replace(/\D/g, ''), 10);
            if (!isNaN(parsedKm)) km = parsedKm;
          }

          // Converter Data
          const dataIso = converterParaDataISO(dataBruta);

          // Converter Valor
          let valorNum = 0;
          if (typeof valorBruto === 'number') {
            valorNum = valorBruto;
          } else if (valorBruto) {
            const valorLimpo = String(valorBruto)
              .replace(/R\$/gi, '')
              .replace(/\s/g, '')
              .replace(/\./g, '')
              .replace(',', '.');
            const parsed = parseFloat(valorLimpo);
            if (!isNaN(parsed)) valorNum = parsed;
          }

          registros.push({
            placa: placa || 'S/PLACA',
            veiculo: veiculo || 'Veículo Frota',
            km,
            data_lavagem: dataIso,
            valor: valorNum,
            servico: servico || 'Lavagem Geral',
            motorista_assinatura: assinatura || null,
          });
        }

        resolve({
          sucesso: true,
          mensagem: `Identificados ${registros.length} registros válidos na planilha.`,
          empresaDetectadaNome,
          empresaDetectadaCnpj,
          registros,
          linhasIgnoradas,
        });
      } catch (err: any) {
        reject(err);
      }
    };

    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Gera dados de exemplo preenchidos para demonstração rápida
 */
export function obterLavagensExemplo(empresaNome = 'ATLAS ENGENHARIA') {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, '0');

  return [
    {
      placa: 'OWZ-8841',
      veiculo: 'CAMINHÃO VW 24.280',
      km: 142300,
      data_lavagem: `${ano}-${mes}-03`,
      valor: 180.00,
      servico: 'LAVAGEM COMPLETA + CHASSI',
      motorista_assinatura: 'MARCOS VINICIUS',
    },
    {
      placa: 'PXX-3210',
      veiculo: 'FIAT STRADA HD WORKING',
      km: 68450,
      data_lavagem: `${ano}-${mes}-05`,
      valor: 80.00,
      servico: 'LAVAGEM GERAL + CERA',
      motorista_assinatura: 'RICARDO SOUZA',
    },
    {
      placa: 'RMD-4J22',
      veiculo: 'TOYOTA HILUX CD 4X4',
      km: 51200,
      data_lavagem: `${ano}-${mes}-08`,
      valor: 110.00,
      servico: 'LAVAGEM COMPLETA + MOTOR',
      motorista_assinatura: 'ALEXANDRE SILVA',
    },
    {
      placa: 'HMG-1904',
      veiculo: 'CAMINHÃO MERCEDES BENZ ATEGO',
      km: 215400,
      data_lavagem: `${ano}-${mes}-12`,
      valor: 190.00,
      servico: 'LAVAGEM PESADA + PULVERIZAÇÃO',
      motorista_assinatura: 'CLAUDIO PEREIRA',
    },
    {
      placa: 'QNO-7715',
      veiculo: 'RENAULT MASTER FURGÃO',
      km: 98120,
      data_lavagem: `${ano}-${mes}-16`,
      valor: 130.00,
      servico: 'LAVAGEM COMPLETA',
      motorista_assinatura: 'GABRIEL SANTOS',
    },
    {
      placa: 'PUA-4562',
      veiculo: 'CHEVROLET S10 CABINE DUPLA',
      km: 84300,
      data_lavagem: `${ano}-${mes}-20`,
      valor: 100.00,
      servico: 'LAVAGEM GERAL',
      motorista_assinatura: 'DENIS FERREIRA',
    },
    {
      placa: 'RFB-9A33',
      veiculo: 'CAMINHÃO FORD CARGO 2428',
      km: 178900,
      data_lavagem: `${ano}-${mes}-24`,
      valor: 180.00,
      servico: 'LAVAGEM COMPLETA + CHASSI',
      motorista_assinatura: 'TIAGO RAMOS',
    },
    {
      placa: 'QPV-6209',
      veiculo: 'FIAT TORO FREEDOM',
      km: 43210,
      data_lavagem: `${ano}-${mes}-27`,
      valor: 90.00,
      servico: 'LAVAGEM GERAL + CERA',
      motorista_assinatura: 'FERNANDO DIAS',
    },
  ];
}

/**
 * Exporta uma planilha de exemplo já preenchida pronta para testar o upload
 */
export function exportarPlanilhaExemploPreenchida({
  empresa,
  prestadoraConfig,
}: {
  empresa: EmpresaConveniada;
  prestadoraConfig?: EmpresaConfig | null;
}) {
  const lavagensExemplo = obterLavagensExemplo(empresa.nome);
  const hoje = new Date();
  const mesAno = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;

  const lavsFormatadas: LavagemFrota[] = lavagensExemplo.map((item, idx) => ({
    id: `ex-${idx}`,
    empresa_id: empresa.id,
    placa: item.placa,
    veiculo: item.veiculo,
    km: item.km,
    data_lavagem: item.data_lavagem,
    valor: item.valor,
    servico: item.servico,
    motorista_assinatura: item.motorista_assinatura,
    status_faturamento: 'pendente',
    mes_referencia: mesAno,
    fatura_id: null,
    observacoes: 'Exemplo preenchido para teste de importação',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));

  exportarPlanilhaModeloConvenio({
    empresa,
    lavagens: lavsFormatadas,
    prestadoraConfig,
    mesReferencia: mesAno,
  });
}

export default {
  exportarPlanilhaModeloConvenio,
  exportarPlanilhaExemploPreenchida,
  obterLavagensExemplo,
  processarArquivoPlanilha,
  obterDadosPrestadora,
  formatarDataBR,
  converterParaDataISO,
};

