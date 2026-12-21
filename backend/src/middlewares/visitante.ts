import type { Request, Response, NextFunction } from "express";
import config from "../config/config.js";
import Sessao from "../models/Sessao.js";
import { hashToken } from "../utils/token.js";

// Procura a sessão de visitante do cookie. Devolve null se não houver ou se já expirou.
export async function sessaoDoCookie(req: Request) {
  const token: unknown = req.cookies?.[config.cookieVisitante];
  if (typeof token !== "string" || token === "") return null;

  return Sessao.findOne({ tokenHash: hashToken(token), expiraEm: { $gt: new Date() } });
}

// Rotas do visitante (marcar visitas, responder a desafios, ...): exige a visita iniciada
export async function requireVisitante(req: Request, res: Response, next: NextFunction): Promise<void> {
  const sessao = await sessaoDoCookie(req);
  if (!sessao) {
    res.status(401).json({ erro: "Visita não iniciada ou expirada. Inicia a visita." });
    return;
  }

  req.sessao = { id: sessao.id };
  next();
}