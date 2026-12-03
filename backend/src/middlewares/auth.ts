import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import User from "../models/User.js";
import type { IUser } from "../models/User.js";

// O que guardamos dentro do token
export interface TokenPayload {
  id: string;
  tokenVersion: number;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token: unknown = req.cookies?.[config.cookieNome];

  if (typeof token !== "string") {
    res.status(401).json({ erro: "Sessão em falta. Faz login." });
    return;
  }

  try {
    // Verifica a assinatura e a expiração
    const dados = jwt.verify(token, config.secret, { algorithms: ["HS256"] }) as TokenPayload;

    const user = await User.findById(dados.id).select("+tokenVersion");

    // Conta apagada, não ativa, ou sessão terminada no logout
    if (!user || user.estado !== "ativa" || user.tokenVersion !== dados.tokenVersion) {
      res.status(401).json({ erro: "Sessão inválida ou expirada." });
      return;
    }

    req.user = { id: user.id, perfil: user.perfil };
    next();
  } catch {
    // Token expirado ou alterado
    res.status(401).json({ erro: "Sessão inválida ou expirada." });
  }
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

// Rotas públicas que mostram mais à equipa: se houver cookie, valida-o; se não houver, segue como visitante
export async function optionalAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (typeof req.cookies?.[config.cookieNome] !== "string") {
    next();
    return;
  }
  await requireAuth(req, res, next);
}