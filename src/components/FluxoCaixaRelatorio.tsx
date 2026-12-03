/**
 * FluxoCaixaRelatorio — componente "oculto" renderizado fora da tela para
 * captura com html2canvas e geração de PDF via jsPDF.
 */
import { forwardRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';
import type { FinanceiroLancamento, FinanceiroCategoria } from '@/types/types';

const fmt = (v: number) => `R$ ${v.toFixed(2)}`;
const fmtDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR');

interface Props {
  lancamentos: FinanceiroLancamento[];
  vendas: { tipo: string; total: number; created_at: string }[];
  categorias: FinanceiroCategoria[];
  inicio: string;
  fim: string;
}

const COLORS_REC = ['#10b981', '#34d399', '#6ee7b7', '#a7f3d0'];
const COLORS_DES = ['#ef4444', '#f87171', '#fca5a5', '#fecaca'];

const FluxoCaixaRelatorio = forwardRef<HTMLDivElement, Props>(
  ({ lancamentos, vendas, inicio, fim }, ref) => {

    // ── totais ────────────────────────────────────────────────────────────
    const totalVendas  = vendas.reduce((s, v) => s + v.total, 0);
    const totalReceitas = lancamentos.filter(l => l.tipo === 'receita').reduce((s, l) => s + l.valor, 0);
    const totalDespesas = lancamentos.filter(l => l.tipo === 'despesa').reduce((s, l) => s + l.valor, 0);
    const entradas = totalVendas + totalReceitas;
    const saldo = entradas - totalDespesas;

    // ── gráfico barras por dia ────────────────────────────────────────────
    const mapDia: Record<string, { dia: string; receitas: number; despesas: number }> = {};
    vendas.forEach(v => {
      const d = v.created_at.split('T')[0];
      if (!mapDia[d]) mapDia[d] = { dia: d.slice(5), receitas: 0, despesas: 0 };
      mapDia[d].receitas += v.total;
    });
    lancamentos.forEach(l => {
      const d = l.data_competencia;
      if (!mapDia[d]) mapDia[d] = { dia: d.slice(5), receitas: 0, despesas: 0 };
      if (l.tipo === 'receita') mapDia[d].receitas += l.valor;
      else mapDia[d].despesas += l.valor;
    });
    const dadosDiarios = Object.values(mapDia).sort((a, b) => a.dia.localeCompare(b.dia));

    // ── gráfico pizza receitas por categoria ─────────────────────────────
    const mapCatRec: Record<string, number> = {};
    lancamentos.filter(l => l.tipo === 'receita').forEach(l => {
      const cat = l.categoria?.nome ?? 'Outras';
      mapCatRec[cat] = (mapCatRec[cat] ?? 0) + l.valor;
    });
    if (totalVendas > 0) mapCatRec['Vendas PDV'] = (mapCatRec['Vendas PDV'] ?? 0) + totalVendas;
    const pizzaRec = Object.entries(mapCatRec).map(([name, value]) => ({ name, value }));

    // ── gráfico pizza despesas por categoria ─────────────────────────────
    const mapCatDes: Record<string, number> = {};
    lancamentos.filter(l => l.tipo === 'despesa').forEach(l => {
      const cat = l.categoria?.nome ?? 'Outras';
      mapCatDes[cat] = (mapCatDes[cat] ?? 0) + l.valor;
    });
    const pizzaDes = Object.entries(mapCatDes).map(([name, value]) => ({ name, value }));

    const hoje = new Date().toLocaleDateString('pt-BR');

    return (
      <div
        ref={ref}
        style={{
          width: 900,
          background: '#ffffff',
          color: '#1a1a1a',
          fontFamily: 'Arial, sans-serif',
          padding: '40px',
          position: 'absolute',
          top: '-9999px',
          left: '-9999px',
        }}
      >
        {/* Cabeçalho */}
        <div style={{ borderBottom: '3px solid #ff6b35', paddingBottom: 16, marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 700, color: '#ff6b35', margin: 0 }}>
                Relatório de Fluxo de Caixa
              </h1>
              <p style={{ fontSize: 13, color: '#666', marginTop: 4 }}>
                Período: {fmtDate(inicio)} a {fmtDate(fim)}
              </p>
            </div>
            <p style={{ fontSize: 12, color: '#999' }}>Gerado em {hoje}</p>
          </div>
        </div>

        {/* Cards resumo */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 32 }}>
          {[
            { label: 'Total Entradas', value: fmt(entradas), color: '#10b981' },
            { label: 'Total Saídas',   value: fmt(totalDespesas), color: '#ef4444' },
            { label: 'Saldo Líquido',  value: fmt(saldo), color: saldo >= 0 ? '#ff6b35' : '#ef4444' },
          ].map(card => (
            <div key={card.label} style={{
              background: '#f9fafb', borderRadius: 8,
              padding: '16px 20px', borderLeft: `4px solid ${card.color}`,
            }}>
              <p style={{ fontSize: 12, color: '#666', margin: '0 0 4px' }}>{card.label}</p>
              <p style={{ fontSize: 22, fontWeight: 700, color: card.color, margin: 0 }}>{card.value}</p>
            </div>
          ))}
        </div>

        {/* Gráfico barras */}
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#333' }}>
            Entradas × Saídas por Dia
          </h2>
          <div style={{ background: '#f9fafb', borderRadius: 8, padding: 16 }}>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={dadosDiarios} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="dia" tick={{ fontSize: 11, fill: '#666' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#666' }} tickLine={false} axisLine={false} tickFormatter={v => `R$${v}`} />
                <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} layout="horizontal" />
                <Bar dataKey="receitas" name="Entradas"  radius={[3,3,0,0]} fill="#10b981" />
                <Bar dataKey="despesas" name="Despesas"  radius={[3,3,0,0]} fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pizza lado a lado */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 32 }}>
          {/* Receitas por categoria */}
          <div style={{ background: '#f9fafb', borderRadius: 8, padding: 16 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#333' }}>
              Receitas por Categoria
            </h3>
            {pizzaRec.length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={pizzaRec} cx="50%" cy="50%" outerRadius={60} dataKey="value" nameKey="name"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                    style={{ fontSize: 10 }}
                  >
                    {pizzaRec.map((_, i) => <Cell key={i} fill={COLORS_REC[i % COLORS_REC.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p style={{ fontSize: 12, color: '#999', textAlign: 'center', paddingTop: 60 }}>Sem dados</p>
            )}
          </div>

          {/* Despesas por categoria */}
          <div style={{ background: '#f9fafb', borderRadius: 8, padding: 16 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#333' }}>
              Despesas por Categoria
            </h3>
            {pizzaDes.length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={pizzaDes} cx="50%" cy="50%" outerRadius={60} dataKey="value" nameKey="name"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                    style={{ fontSize: 10 }}
                  >
                    {pizzaDes.map((_, i) => <Cell key={i} fill={COLORS_DES[i % COLORS_DES.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p style={{ fontSize: 12, color: '#999', textAlign: 'center', paddingTop: 60 }}>Sem dados</p>
            )}
          </div>
        </div>

        {/* Tabela detalhada */}
        <div>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#333' }}>
            Lançamentos Detalhados
          </h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#ff6b35', color: '#fff' }}>
                {['Data', 'Tipo', 'Descrição', 'Categoria', 'Valor'].map(h => (
                  <th key={h} style={{ padding: '8px 10px', textAlign: h === 'Valor' ? 'right' : 'left', fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Vendas PDV */}
              {vendas.map((v, i) => (
                <tr key={`v-${i}`} style={{ background: i % 2 === 0 ? '#fff' : '#f9fafb' }}>
                  <td style={{ padding: '6px 10px', color: '#555' }}>{fmtDate(v.created_at.split('T')[0])}</td>
                  <td style={{ padding: '6px 10px' }}>
                    <span style={{ background: '#dcfce7', color: '#166534', padding: '2px 6px', borderRadius: 4 }}>Receita</span>
                  </td>
                  <td style={{ padding: '6px 10px' }}>Venda PDV — {v.tipo}</td>
                  <td style={{ padding: '6px 10px', color: '#888' }}>Vendas PDV</td>
                  <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600, color: '#10b981' }}>+{fmt(v.total)}</td>
                </tr>
              ))}
              {/* Lançamentos */}
              {[...lancamentos].sort((a, b) => b.data_competencia.localeCompare(a.data_competencia)).map((l, i) => (
                <tr key={l.id} style={{ background: (vendas.length + i) % 2 === 0 ? '#fff' : '#f9fafb' }}>
                  <td style={{ padding: '6px 10px', color: '#555' }}>{fmtDate(l.data_competencia)}</td>
                  <td style={{ padding: '6px 10px' }}>
                    <span style={{
                      background: l.tipo === 'receita' ? '#dcfce7' : '#fee2e2',
                      color: l.tipo === 'receita' ? '#166534' : '#991b1b',
                      padding: '2px 6px', borderRadius: 4,
                    }}>
                      {l.tipo === 'receita' ? 'Receita' : 'Despesa'}
                    </span>
                  </td>
                  <td style={{ padding: '6px 10px' }}>{l.descricao}</td>
                  <td style={{ padding: '6px 10px', color: '#888' }}>{l.categoria?.nome ?? '—'}</td>
                  <td style={{ padding: '6px 10px', textAlign: 'right', fontWeight: 600, color: l.tipo === 'receita' ? '#10b981' : '#ef4444' }}>
                    {l.tipo === 'receita' ? '+' : '-'}{fmt(l.valor)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ background: '#1a1d23', color: '#fff', fontWeight: 700 }}>
                <td colSpan={4} style={{ padding: '8px 10px' }}>Saldo do Período</td>
                <td style={{ padding: '8px 10px', textAlign: 'right', color: saldo >= 0 ? '#6ee7b7' : '#fca5a5' }}>{fmt(saldo)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Rodapé */}
        <div style={{ marginTop: 32, paddingTop: 16, borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between' }}>
          <p style={{ fontSize: 11, color: '#999' }}>Sistema PDV Lanchonete & Lava-Jato</p>
          <p style={{ fontSize: 11, color: '#999' }}>Página 1 de 1</p>
        </div>
      </div>
    );
  }
);

FluxoCaixaRelatorio.displayName = 'FluxoCaixaRelatorio';
export default FluxoCaixaRelatorio;
