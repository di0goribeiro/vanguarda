import type { QueryFilter } from "mongoose";
import Percurso from "../models/Percurso.ts";
import type { IPercurso } from "../models/Percurso.ts";
import Visita from "../models/Visita.ts";
import Desafio from "../models/Desafio.ts";
import Resposta from "../models/Resposta.ts";
import Distincao from "../models/Distincao.ts";
import { eDuplicado } from "../utils/errosMongoose.ts";

// Só o que precisamos de cada ponto do percurso depois do populate
interface PontoDoPercurso {
  _id: { toString(): string };
  publicado: boolean;
  sala: { publicado: boolean } | null;
}

// Progresso da sessão nos percursos publicados: pontos vistos e desafios respondidos.
// Conta só o que o visitante vê no guia (pontos publicados de salas publicadas e desafios publicados).
export async function progressoDosPercursos(sessao: string | undefined, filtro: QueryFilter<IPercurso> = {}) {
  const percursos = await Percurso.find({ ...filtro, publicado: true })
    .sort("nome")
    .populate({ path: "pontos", select: "publicado sala", populate: { path: "sala", select: "publicado" } });

  const idsVistos = await Visita.find({ sessao }).distinct("ponto");
  const vistos = new Set(idsVistos.map((id) => id.toString()));

  const idsRespondidos = await Resposta.find({ sessao }).distinct("desafio");
  const respondidos = new Set(idsRespondidos.map((id) => id.toString()));

  const desafiosPublicados = await Desafio.find({ publicado: true }).select("ponto");

  const lista = percursos.map((percurso) => {
    const todos = percurso.pontos as unknown as PontoDoPercurso[];
    const pontos = todos.filter((p) => p.publicado && p.sala?.publicado).map((p) => p._id.toString());
    const pontosVistos = pontos.filter((id) => vistos.has(id));

    const desafios = desafiosPublicados.filter((d) => pontos.includes(d.ponto.toString()));
    const desafiosRespondidos = desafios.filter((d) => respondidos.has(d.id));

    return {
      percurso: percurso.id as string,
      nome: percurso.nome,
      total: pontos.length,
      vistos: pontosVistos.length,
      percentagem: pontos.length ? Math.round((pontosVistos.length * 100) / pontos.length) : 0,
      totalDesafios: desafios.length,
      desafiosRespondidos: desafiosRespondidos.length,
      // Concluído = todos os pontos vistos e todos os desafios respondidos (certos ou errados)
      concluido: pontosVistos.length === pontos.length && desafiosRespondidos.length === desafios.length,
      pontosVistos,
    };
  });

  // Percursos sem peças visíveis não aparecem no guia, logo também não aqui
  return lista.filter((item) => item.total > 0);
}

// Chamada depois de cada visita ou resposta. Vê se os percursos com este ponto ficaram completos
// e atribui a distinção. Devolve só as distinções novas (lista vazia se não houver).
export async function atribuirDistincoes(sessao: string | undefined, ponto: string) {
  const progresso = await progressoDosPercursos(sessao, { pontos: ponto });
  const novas = [];

  for (const { percurso } of progresso.filter((item) => item.concluido)) {
    try {
      const distincao = await Distincao.create({ sessao, percurso });
      novas.push(await distincao.populate("percurso", "nome"));
    } catch (err) {
      // O índice único (sessao, percurso) recusou: esta visita já tinha a distinção
      if (!eDuplicado(err)) throw err;
    }
  }

  return novas;
}