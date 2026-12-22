import type { Request, Response, NextFunction } from "express";
import Distincao from "../models/Distincao.js";

// GET /api/distincoes (visitante): distinções ganhas nesta visita, da mais antiga para a mais recente
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const distincoes = await Distincao.find({ sessao: req.sessao?.id }).sort("data").populate("percurso", "nome");
    res.json({ distincoes, total: distincoes.length });
  } catch (err) {
    next(err);
  }
}