export type Agrupar = "dia" | "semana" | "mes";

// Uma barra do gráfico. O período é o primeiro dia, ex.: "2026-12-14"
export interface PontoGrafico {
  periodo: string;
  visitas: number;
  percursosConcluidos: number;
}

// Os dois valores que o gráfico pode mostrar
export type ValorGrafico = "visitas" | "percursosConcluidos";

// Resposta da API: GET /api/dashboard (só Gestor e Administrador)
export interface DadosDashboard {
  totais: {
    visitas: number;
    percursosConcluidos: number;
    respostasSatisfacao: number;
    encomendas: number;
  };
  mediaSatisfacao: number | null; // null = sem respostas
  grafico: PontoGrafico[];
}

// Texto curto para o eixo do gráfico: "14/12" ou, por mês, "12/2026"
export function textoPeriodo(periodo: string, agrupar: Agrupar): string {
  const [ano, mes, dia] = periodo.split("-");
  return agrupar === "mes" ? `${mes}/${ano}` : `${dia}/${mes}`;
}

// Texto completo: "14/12/2026", "Semana de 14/12/2026" ou "12/2026"
export function textoPeriodoCompleto(periodo: string, agrupar: Agrupar): string {
  const [ano, mes, dia] = periodo.split("-");
  if (agrupar === "mes") return `${mes}/${ano}`;
  if (agrupar === "semana") return `Semana de ${dia}/${mes}/${ano}`;
  return `${dia}/${mes}/${ano}`;
}