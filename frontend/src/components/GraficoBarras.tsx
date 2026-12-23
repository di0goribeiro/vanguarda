import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { textoPeriodo, textoPeriodoCompleto, type Agrupar, type PontoGrafico, type ValorGrafico } from "../types/dashboard";

interface Props {
  titulo: string; // descrição para os leitores de ecrã
  nome: string; // nome do valor, ex.: "Visitas iniciadas"
  dados: PontoGrafico[];
  valor: ValorGrafico; // o campo que dá a altura às barras
  agrupar: Agrupar;
}

// Gráfico de barras do dashboard (Recharts).
// As cores são as variáveis do CSS, por isso mudam com o tema.
export default function GraficoBarras({ titulo, nome, dados, valor, agrupar }: Props) {
  return (
    <div className="grafico">
      {/* O gráfico ocupa sempre a largura e a altura da caixa .grafico */}
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} title={titulo} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="periodo"
            tickFormatter={(periodo) => textoPeriodo(String(periodo), agrupar)}
            tick={{ fill: "var(--mut)", fontSize: 12 }}
            stroke="var(--line2)"
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            width={36}
            tick={{ fill: "var(--mut)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          {/* Caixa que aparece ao passar o rato ou tocar numa barra */}
          <Tooltip
            separator=": "
            labelFormatter={(periodo) => textoPeriodoCompleto(String(periodo), agrupar)}
            cursor={{ fill: "var(--tag)", opacity: 0.5 }}
            contentStyle={{ background: "var(--card)", border: "1px solid var(--line2)", borderRadius: 10 }}
            itemStyle={{ color: "var(--fg)" }}
          />
          <Bar dataKey={valor} name={nome} fill="var(--acc)" radius={[4, 4, 0, 0]} maxBarSize={64} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}