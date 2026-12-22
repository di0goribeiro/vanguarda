import type { Request, Response, NextFunction } from "express";
import Satisfacao from "../models/Satisfacao.js";
import { eDuplicado } from "../utils/errosMongoose.js";

// POST /api/satisfacao (visitante). Só uma avaliação por visita.
export async function avaliar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { global, clareza, comentario } = req.body;
    // A sessão vem do cookie, nunca do body. A data é posta pelo modelo.
    const satisfacao = await Satisfacao.create({ sessao: req.sessao?.id, global, clareza, comentario });
    res.status(201).json({ mensagem: "Obrigado pela tua avaliação.", satisfacao });
  } catch (err) {
    // O índice único (sessao) recusou: esta visita já foi avaliada
    if (eDuplicado(err)) {
      res.status(409).json({ erro: "Já avaliaste esta visita. Só podes responder uma vez." });
      return;
    }
    next(err);
  }
}

// GET /api/satisfacao/minha (visitante): a avaliação desta visita, ou null se ainda não avaliou
export async function minha(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const satisfacao = await Satisfacao.findOne({ sessao: req.sessao?.id });
    res.json({ satisfacao });
  } catch (err) {
    next(err);
  }
}