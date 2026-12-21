import type { Request, Response, NextFunction } from "express";
import Visita from "../models/Visita.js";
import Ponto from "../models/Ponto.js";
import Percurso from "../models/Percurso.js";

// Erro de chave duplicada do MongoDB (índice único)
function eDuplicado(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && err.code === 11000;
}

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
      res.status(201).json({ mensagem: "Ponto marcado como visto.", visita });
    } catch (err) {
      // O índice único (sessao, ponto) recusou: já estava marcado
      if (!eDuplicado(err)) throw err;
      const visita = await Visita.findOne({ sessao, ponto });
      res.json({ mensagem: "Este ponto já estava marcado como visto.", visita });
    }
  } catch (err) {
    next(err);
  }
}

// GET /api/visitas (visitante): pontos vistos nesta visita, do mais recente para o mais antigo
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const visitas = await Visita.find({ sessao: req.sessao?.id }).sort("-data");
    res.json({ visitas, total: visitas.length });
  } catch (err) {
    next(err);
  }
}

// Só o que precisamos de cada ponto do percurso depois do populate
interface PontoDoPercurso {
  _id: { toString(): string };
  publicado: boolean;
  sala: { publicado: boolean } | null;
}

// GET /api/visitas/progresso (visitante): progresso em cada percurso publicado
export async function progresso(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ids = await Visita.find({ sessao: req.sessao?.id }).distinct("ponto");
    const vistos = new Set(ids.map((id) => id.toString()));

    const percursos = await Percurso.find({ publicado: true })
      .sort("nome")
      .populate({ path: "pontos", select: "publicado sala", populate: { path: "sala", select: "publicado" } });

    const lista = percursos
      .map((percurso) => {
        // Conta só os pontos que o visitante vê no guia (como no GET /api/percursos)
        const todos = percurso.pontos as unknown as PontoDoPercurso[];
        const pontos = todos.filter((p) => p.publicado && p.sala?.publicado);
        const pontosVistos = pontos.map((p) => p._id.toString()).filter((id) => vistos.has(id));

        return {
          percurso: percurso.id,
          nome: percurso.nome,
          total: pontos.length,
          vistos: pontosVistos.length,
          percentagem: pontos.length ? Math.round((pontosVistos.length * 100) / pontos.length) : 0,
          concluido: pontos.length > 0 && pontosVistos.length === pontos.length,
          pontosVistos,
        };
      })
      // Percursos sem peças visíveis não aparecem no guia, logo também não aqui
      .filter((item) => item.total > 0);

    res.json({ progresso: lista });
  } catch (err) {
    next(err);
  }
}