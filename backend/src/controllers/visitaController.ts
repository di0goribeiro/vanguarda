import type { Request, Response, NextFunction } from "express";
import Visita from "../models/Visita.js";
import Ponto from "../models/Ponto.js";
import { atribuirDistincoes, progressoDosPercursos } from "../services/percursoService.js";
import { eDuplicado } from "../utils/errosMongoose.js";

// O visitante só pode marcar pontos publicados de salas publicadas
async function pontoVisivel(id: string) {
  const ponto = await Ponto.findOne({ _id: id, publicado: true }).populate("sala", "publicado");
  const sala = ponto?.sala as unknown as { publicado: boolean } | null;
  return Boolean(ponto && sala?.publicado);
}

// POST /api/visitas (visitante). Marcar duas vezes não conta a dobrar.
export async function marcar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessao = req.sessao?.id;
    const { ponto } = req.body;

    if (!(await pontoVisivel(ponto))) {
      res.status(404).json({ erro: "Ponto não encontrado." });
      return;
    }

    try {
      const visita = await Visita.create({ sessao, ponto });
      // Este ponto pode ter completado um percurso
      const distincoes = await atribuirDistincoes(sessao, ponto);
      res.status(201).json({ mensagem: "Ponto marcado como visto.", visita, distincoes });
    } catch (err) {
      // O índice único (sessao, ponto) recusou: já estava marcado
      if (!eDuplicado(err)) throw err;
      const visita = await Visita.findOne({ sessao, ponto });
      const distincoes = await atribuirDistincoes(sessao, ponto);
      res.json({ mensagem: "Este ponto já estava marcado como visto.", visita, distincoes });
    }
  } catch (err) {
    next(err);
  }
}

// GET /api/visitas (visitante): pontos vistos nesta visita, do mais recente para o mais antigo.
// O ponto vem com o título e a sala, para o resumo da visita.
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const visitas = await Visita.find({ sessao: req.sessao?.id })
      .sort("-data")
      .populate({ path: "ponto", select: "titulo publicado sala", populate: { path: "sala", select: "nome" } });
    res.json({ visitas, total: visitas.length });
  } catch (err) {
    next(err);
  }
}

// GET /api/visitas/progresso (visitante): progresso em cada percurso publicado
export async function progresso(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json({ progresso: await progressoDosPercursos(req.sessao?.id) });
  } catch (err) {
    next(err);
  }
}