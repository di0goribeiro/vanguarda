import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import User from "../models/User.js";
import type { IUser } from "../models/User.js";
import { sessaoDoCookie } from "./visitante.js";

// O que guardamos dentro do token
export interface TokenPayload {
  id: string;
  tokenVersion: number;
}

// Valida o token e devolve a conta. Devolve null se o token não servir.
export async function contaDoToken(token: unknown) {
  if (typeof token !== "string") return null;

  try {
    // Verifica a assinatura e a expiração
    const dados = jwt.verify(token, config.secret, { algorithms: ["HS256"] }) as TokenPayload;

    const user = await User.findById(dados.id).select("+tokenVersion");

    // Conta apagada, não ativa, ou sessão terminada no logout
    if (!user || user.estado !== "ativa" || user.tokenVersion !== dados.tokenVersion) return null;

    return user;
  } catch {
    // Token expirado ou alterado
    return null;
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token: unknown = req.cookies?.[config.cookieNome];

  if (typeof token !== "string") {
    // Sem conta, mas com visita iniciada: sabemos quem é, só não tem permissão (RF07)
    if (await sessaoDoCookie(req)) {
      res.status(403).json({ erro: "A sessão de visitante não dá acesso ao backoffice." });
      return;
    }
    res.status(401).json({ erro: "Sessão em falta. Faz login." });
    return;
  }

  const user = await contaDoToken(token);
  if (!user) {
    res.status(401).json({ erro: "Sessão inválida ou expirada." });
    return;
  }

  req.user = { id: user.id, perfil: user.perfil };
  next();
}

type Perfil = IUser["perfil"];

// Só deixa passar os perfis indicados. Usar sempre depois do requireAuth.
export function requireRole(...perfis: Perfil[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ erro: "Sessão em falta. Faz login." });
      return;
    }
    if (!perfis.includes(req.user.perfil)) {
      res.status(403).json({ erro: "Não tens permissão para esta operação." });
      return;
    }
    next();
  };
}

// Rotas públicas que mostram mais à equipa (ex.: rascunhos).
// Sessão válida: segue com req.user. Sem cookie, ou cookie inválido/expirado: segue como visitante.
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const user = await contaDoToken(req.cookies?.[config.cookieNome]);
  if (user) req.user = { id: user.id, perfil: user.perfil };
  next();
}