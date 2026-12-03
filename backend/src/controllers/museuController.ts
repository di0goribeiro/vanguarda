import type { Request, Response, NextFunction } from "express";
import Museu from "../models/Museu.js";
import { responderErroMongoose } from "../utils/errosMongoose.js";

// GET /api/museu (público)
export async function obter(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const museu = await Museu.findOne();
    if (!museu) {
      res.status(404).json({ erro: "Os dados do museu ainda não foram configurados." });
      return;
    }
    res.json({ museu });
  } catch (err) {
    next(err);
  }
}

// PUT /api/museu (só Administrador)
export async function atualizar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { nome, descricao, contactos, horario, imagem } = req.body;

    // Há só um museu: se ainda não existir, cria-o
    let museu = await Museu.findOne();
    if (!museu) museu = new Museu();

    museu.set({
      nome,
      descricao,
      contactos: contactos ?? {},
      horario: horario ?? "",
      imagem: imagem ?? {},
    });
    await museu.save();

    res.json({ museu });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}