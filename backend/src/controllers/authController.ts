import type { Request, Response, NextFunction } from "express";
import { responderErroMongoose } from "../utils/errosMongoose.js";
import User from "../models/User.js";
import type { IUser } from "../models/User.js";
import QrLogin from "../models/QrLogin.js";
import jwt from "jsonwebtoken";
import config from "../config/config.js";
import type { CookieOptions } from "express";
import type { TokenPayload } from "../middlewares/auth.js";
import type { z } from "zod";
import type { registerSchema } from "../validators/authSchemas.js";
import { desligarUser } from "../sockets/index.js";

type RegisterBody = z.infer<typeof registerSchema>;

// Erro do MongoDB quando um campo único se repete
interface ErroDuplicado {
  code: number;
  keyValue: Record<string, unknown>;
}

function eDuplicado(err: unknown): err is ErroDuplicado {
  return typeof err === "object" && err !== null && (err as ErroDuplicado).code === 11000;
}

// Opções dos cookies de sessão (também usadas no cookie do visitante)
export function opcoesCookie(): CookieOptions {
  const producao = process.env.NODE_ENV === "production";
  return {
    httpOnly: true, // o JavaScript do browser não consegue ler
    secure: producao, // só por HTTPS em produção
    // "lax": o frontend chama a API pelo mesmo endereço (proxy da Vercel e do Vite), por isso não precisa de "none"
    sameSite: "lax",
    path: "/",
  };
}

// Diz porque é que a conta não pode entrar. Devolve null se puder.
export function motivoBloqueio(user: IUser): string | null {
  if (user.estado === "pendente") return "A conta aguarda aprovação do Administrador.";
  if (user.estado !== "ativa") return "A conta está desativada.";
  return null;
}

// Cria o JWT e guarda-o no cookie (usada no login com password e no login por QR)
export function iniciarSessao(res: Response, user: { id: string; tokenVersion: number }): void {
  const payload: TokenPayload = { id: user.id, tokenVersion: user.tokenVersion };
  const token = jwt.sign(payload, config.secret, {
    algorithm: "HS256",
    expiresIn: config.sessaoSegundos,
  });

  res.cookie(config.cookieNome, token, {
    ...opcoesCookie(),
    maxAge: config.sessaoSegundos * 1000,
  });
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

    const bloqueio = motivoBloqueio(user);
    if (bloqueio) {
      res.status(403).json({ erro: bloqueio });
      return;
    }

    iniciarSessao(res, user);
    res.json({ mensagem: "Login feito.", user });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Invalida todos os tokens antigos deste utilizador
    await User.findByIdAndUpdate(req.user?.id, { $inc: { tokenVersion: 1 } });
    await QrLogin.deleteMany({ user: req.user?.id }); // um QR por usar também deixa de servir
    if (req.user) desligarUser(req.user.id); // termina também as ligações do Socket.io
    res.clearCookie(config.cookieNome, opcoesCookie());
    res.json({ mensagem: "Sessão terminada." });
  } catch (err) {
    next(err);
  }
}

export async function register(
  req: Request<Record<string, string>, unknown, RegisterBody>,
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
    if (responderErroMongoose(err, res)) return;
    next(err);
  }
}