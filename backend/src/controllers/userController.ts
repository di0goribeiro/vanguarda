import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import type { QueryFilter } from "mongoose";
import User from "../models/User.js";
import type { IUser } from "../models/User.js";
import { responderErroMongoose } from "../utils/errosMongoose.js";
import { paginar, escaparRegex } from "../utils/listagem.js";
import type { ListarUsersQuery } from "../validators/userSchemas.js";
import { desligarUser } from "../sockets/index.js";

type Perfil = IUser["perfil"];
const PERFIS: Perfil[] = ["utilizador", "gestor", "admin"];

// Procura a conta pelo id. Responde 400/403/404 se não puder ser alterada.
async function obterConta(req: Request, res: Response) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ erro: "Id inválido." });
    return null;
  }
  if (id === req.user?.id) {
    res.status(403).json({ erro: "Não podes alterar a tua própria conta aqui." });
    return null;
  }
  const user = await User.findById(id).select("+tokenVersion");
  if (!user) {
    res.status(404).json({ erro: "Conta não encontrada." });
    return null;
  }
  return user;
}

// GET /api/users (com paginação, pesquisa, filtros e ordenação)
export async function listar(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, q, sort, perfil, estado } = res.locals.query as ListarUsersQuery;

    const filtro: QueryFilter<IUser> = {};
    if (q) {
      // Procura parte do texto no nome, username ou email
      const texto = { $regex: escaparRegex(q), $options: "i" };
      filtro.$or = [{ nome: texto }, { username: texto }, { email: texto }];
    }
    if (perfil) filtro.perfil = perfil;
    if (estado) filtro.estado = estado;

    const { itens, ...paginas } = await paginar(User, filtro, { page, limit, sort: sort ?? "-createdAt" });
    res.json({ users: itens, ...paginas });
  } catch (err) {
    next(err);
  }
}

export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { nome, username, email, password, perfil } = req.body;
    if (!PERFIS.includes(perfil)) {
      res.status(400).json({ erro: "Perfil inválido." });
      return;
    }
    // Criada pelo Admin, já fica ativa
    const user = await User.create({ nome, username, email, password, perfil, estado: "ativa" });
    res.status(201).json({ user });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

export async function aprovar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await obterConta(req, res);
    if (!user) return;
    if (user.estado !== "pendente") {
      res.status(400).json({ erro: "Só contas pendentes podem ser aprovadas." });
      return;
    }
    user.estado = "ativa";
    await user.save();
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function rejeitar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await obterConta(req, res);
    if (!user) return;
    if (user.estado !== "pendente") {
      res.status(400).json({ erro: "Só contas pendentes podem ser rejeitadas." });
      return;
    }
    await user.deleteOne();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function mudarPerfil(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { perfil } = req.body;
    if (!PERFIS.includes(perfil)) {
      res.status(400).json({ erro: "Perfil inválido." });
      return;
    }
    const user = await obterConta(req, res);
    if (!user) return;
    if (user.perfil === perfil) {
      res.status(400).json({ erro: "A conta já tem esse perfil." });
      return;
    }
    user.perfil = perfil;
    user.tokenVersion += 1; // obriga a novo login com o perfil novo
    await user.save();
    desligarUser(user.id); // termina também as ligações do Socket.io
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function desativar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await obterConta(req, res);
    if (!user) return;
    user.estado = "desativada";
    user.tokenVersion += 1; // termina as sessões abertas
    await user.save();
    desligarUser(user.id); // termina também as ligações do Socket.io
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function reativar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await obterConta(req, res);
    if (!user) return;
    if (user.estado !== "desativada") {
      res.status(400).json({ erro: "Só contas desativadas podem ser reativadas." });
      return;
    }
    user.estado = "ativa";
    await user.save();
    res.json({ user });
  } catch (err) {
    next(err);
  }
}