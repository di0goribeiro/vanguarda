import type { Request, Response, NextFunction } from "express";
import type { Model } from "mongoose";
import Distincao from "../models/Distincao.js";
import Encomenda from "../models/Encomenda.js";
import Satisfacao from "../models/Satisfacao.js";
import Sessao from "../models/Sessao.js";
import type { DashboardQuery } from "../validators/dashboardSchemas.js";

type Agrupar = DashboardQuery["agrupar"];

// O nome de cada agrupamento no MongoDB
const UNIDADES = { dia: "day", semana: "week", mes: "month" } as const;

// Filtro de datas para um campo: do início do dia "de" até ao fim do dia "ate".
// Sem datas devolve {}, que apanha tudo.
function filtroDatas(campo: string, de?: string, ate?: string) {
  const datas: { $gte?: Date; $lte?: Date } = {};
  if (de) datas.$gte = new Date(`${de}T00:00:00.000Z`);
  if (ate) datas.$lte = new Date(`${ate}T23:59:59.999Z`);
  return de || ate ? { [campo]: datas } : {};
}

// Conta os documentos de cada dia, semana ou mês.
// Cada período é identificado pelo seu primeiro dia. Ex.: { "2026-12-14": 5, "2026-12-21": 8 }
async function contarPorPeriodo<T>(modelo: Model<T>, campo: string, agrupar: Agrupar, de?: string, ate?: string) {
  const grupos = await modelo.aggregate<{ _id: Date; total: number }>([
    { $match: filtroDatas(campo, de, ate) },
    {
      $group: {
        // $dateTrunc recua a data até ao início do dia, da semana (segunda-feira) ou do mês
        _id: { $dateTrunc: { date: `$${campo}`, unit: UNIDADES[agrupar], startOfWeek: "monday" } },
        total: { $sum: 1 },
      },
    },
  ]);

  const contagem: Record<string, number> = {};
  for (const grupo of grupos) {
    contagem[grupo._id.toISOString().slice(0, 10)] = grupo.total;
  }
  return contagem;
}

// Junta as duas contagens numa lista por ordem de data.
// Os períodos sem nada no meio entram com 0, para o gráfico não os saltar.
function criarGrafico(visitas: Record<string, number>, percursos: Record<string, number>, agrupar: Agrupar) {
  const periodos = [...Object.keys(visitas), ...Object.keys(percursos)].sort();
  if (periodos.length === 0) return [];

  const grafico = [];
  const ultimo = periodos[periodos.length - 1];
  const data = new Date(periodos[0]);
  let periodo = periodos[0];

  while (periodo <= ultimo) {
    grafico.push({
      periodo,
      visitas: visitas[periodo] ?? 0,
      percursosConcluidos: percursos[periodo] ?? 0,
    });

    // Avança para o período seguinte
    if (agrupar === "dia") data.setUTCDate(data.getUTCDate() + 1);
    if (agrupar === "semana") data.setUTCDate(data.getUTCDate() + 7);
    if (agrupar === "mes") data.setUTCMonth(data.getUTCMonth() + 1);
    periodo = data.toISOString().slice(0, 10);
  }

  return grafico;
}

// GET /api/dashboard (Gestor+): totais, média de satisfação e dados do gráfico.
// O filtro de datas é aplicado a todos os valores.
export async function obter(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { de, ate, agrupar } = res.locals.query as DashboardQuery;

    // Consultas independentes: correm ao mesmo tempo
    const [visitas, percursosConcluidos, respostasSatisfacao, encomendas, medias, visitasPeriodo, percursosPeriodo] =
      await Promise.all([
        Sessao.countDocuments(filtroDatas("iniciadaEm", de, ate)),
        Distincao.countDocuments(filtroDatas("data", de, ate)), // uma distinção = um percurso concluído
        Satisfacao.countDocuments(filtroDatas("data", de, ate)),
        // As pendentes não contam, porque ainda não foram pagas
        Encomenda.countDocuments({ ...filtroDatas("criadaEm", de, ate), estado: { $ne: "pendente" } }),
        Satisfacao.aggregate<{ media: number }>([
          { $match: filtroDatas("data", de, ate) },
          { $group: { _id: null, media: { $avg: "$global" } } },
        ]),
        contarPorPeriodo(Sessao, "iniciadaEm", agrupar, de, ate),
        contarPorPeriodo(Distincao, "data", agrupar, de, ate),
      ]);

    res.json({
      totais: { visitas, percursosConcluidos, respostasSatisfacao, encomendas },
      mediaSatisfacao: medias[0]?.media ?? null, // null = sem respostas
      grafico: criarGrafico(visitasPeriodo, percursosPeriodo, agrupar),
    });
  } catch (err) {
    next(err);
  }
}