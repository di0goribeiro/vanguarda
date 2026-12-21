import type { Request, Response, NextFunction } from "express";
import config from "../config/config.js";
import Sessao from "../models/Sessao.js";
import { opcoesCookie } from "./authController.js";
import { sessaoDoCookie } from "../middlewares/visitante.js";
import { gerarToken, hashToken } from "../utils/token.js";

// Inicia a visita. Se este browser já tem uma sessão válida, devolve essa (não cria outra).
export async function iniciar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const atual = await sessaoDoCookie(req);
    if (atual) {
      res.json({ mensagem: "A visita já estava iniciada.", sessao: atual });
      return;
    }

    const token = gerarToken();
    const agora = Date.now();
    const sessao = await Sessao.create({
      tokenHash: hashToken(token),
      iniciadaEm: new Date(agora),
      expiraEm: new Date(agora + config.sessaoVisitanteSegundos * 1000),
    });

    // O token só vai no cookie httpOnly: o JavaScript do browser não o lê
    res.cookie(config.cookieVisitante, token, {
      ...opcoesCookie(),
      maxAge: config.sessaoVisitanteSegundos * 1000,
    });

    res.status(201).json({ mensagem: "Visita iniciada.", sessao });
  } catch (err) {
    next(err);
  }
}

// Dados da sessão atual (usar depois do requireVisitante)
export async function atual(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessao = await Sessao.findById(req.sessao?.id);
    res.json({ sessao });
  } catch (err) {
    next(err);
  }
}