import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import type { CookieOptions } from "express";
import type { TokenPayload } from "../middlewares/auth.js";

// Dados que aceitamos no registo
interface RegistoBody {
  nome: string;
  username: string;
  email: string;
  password: string;
}

// Erro do MongoDB quando um campo único se repete
interface ErroDuplicado {
  code: number;
  keyValue: Record<string, unknown>;
}

function eDuplicado(err: unknown): err is ErroDuplicado {
  return typeof err === "object" && err !== null && (err as ErroDuplicado).code === 11000;
}

// Opções do cookie da sessão
function opcoesCookie(): CookieOptions {
  const producao = process.env.NODE_ENV === "production";
  return {
    httpOnly: true, // o JavaScript do browser não consegue ler
    secure: producao, // só por HTTPS em produção
    sameSite: producao ? "none" : "lax",
    path: "/",
  };
}

interface LoginBody {
  username: string;
  password: string;
}

export async function login(
  req: Request<Record<string, string>, unknown, LoginBody>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { username, password } = req.body;

    // Garante que são texto (impede ataques com objetos, ex.: { "$gt": "" })
    if (typeof username !== "string" || typeof password !== "string") {
      res.status(400).json({ erro: "Username e password são obrigatórios." });
      return;
    }

    const user = await User.findOne({ username }).select("+password +tokenVersion");

    // Mesma mensagem nos dois casos, para não revelar se o username existe
    if (!user || !(await user.compararPassword(password))) {
      res.status(401).json({ erro: "Username ou password errados." });
      return;
    }

    if (user.estado === "pendente") {
      res.status(403).json({ erro: "A conta aguarda aprovação do Administrador." });
      return;
    }
    if (user.estado === "desativada") {
      res.status(403).json({ erro: "A conta está desativada." });
      return;
    }

    const payload: TokenPayload = { id: user.id, tokenVersion: user.tokenVersion };
    const token = jwt.sign(payload, config.secret, {
      algorithm: "HS256",
      expiresIn: config.sessaoSegundos,
    });

    res.cookie(config.cookieNome, token, {
      ...opcoesCookie(),
      maxAge: config.sessaoSegundos * 1000,
    });

    res.json({ mensagem: "Login feito.", user });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Invalida todos os tokens antigos deste utilizador
    await User.findByIdAndUpdate(req.user?.id, { $inc: { tokenVersion: 1 } });
    res.clearCookie(config.cookieNome, opcoesCookie());
    res.json({ mensagem: "Sessão terminada." });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await User.findById(req.user?.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function registo(
  req: Request<Record<string, string>, unknown, RegistoBody>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { nome, username, email, password } = req.body;

    // Só aceitamos estes 4 campos. Perfil e estado são sempre definidos aqui.
    const user = await User.create({
      nome,
      username,
      email,
      password,
      perfil: "utilizador",
      estado: "pendente",
    });

    res.status(201).json({
      mensagem: "Conta criada. Aguarda aprovação do Administrador.",
      user,
    });
  } catch (err) {
    // Email ou username repetido
    if (eDuplicado(err)) {
      const campo = Object.keys(err.keyValue)[0];
      res.status(409).json({ erro: `Este ${campo} já está a ser usado.` });
      return;
    }
    // Erros de validação do modelo
    if (err instanceof mongoose.Error.ValidationError) {
      const erros = Object.values(err.errors).map((e) => e.message);
      res.status(400).json({ erros });
      return;
    }
    next(err);
  }
}