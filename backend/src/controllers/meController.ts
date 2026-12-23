import type { Request, Response, NextFunction } from "express";
import User from "../models/User.js";
import QrLogin from "../models/QrLogin.js";
import config from "../config/config.js";
import { responderErroMongoose } from "../utils/errosMongoose.js";
import { desligarUser } from "../sockets/index.js";

export async function verPerfil(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await User.findById(req.user?.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

interface PerfilBody {
  nome?: string;
  email?: string;
}

export async function editarPerfil(
  req: Request<Record<string, string>, unknown, PerfilBody>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { nome, email } = req.body;

    // Só nome e email podem ser alterados aqui. Perfil e estado nunca.
    const user = await User.findByIdAndUpdate(
      req.user?.id,
      { nome, email },
      { new: true, runValidators: true }
    );
    res.json({ mensagem: "Perfil atualizado.", user });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

interface PasswordBody {
  passwordAtual: string;
  passwordNova: string;
}

export async function alterarPassword(
  req: Request<Record<string, string>, unknown, PasswordBody>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { passwordAtual, passwordNova } = req.body;

    if (typeof passwordAtual !== "string" || typeof passwordNova !== "string") {
      res.status(400).json({ erro: "Indica a password atual e a nova." });
      return;
    }

    const user = await User.findById(req.user?.id).select("+password +tokenVersion");
    if (!user || !(await user.compararPassword(passwordAtual))) {
      res.status(400).json({ erro: "A password atual está errada." });
      return;
    }

    // O save() valida o tamanho e faz o hash
    user.password = passwordNova;
    user.tokenVersion += 1; // termina todas as sessões
    await user.save();
    await QrLogin.deleteMany({ user: user.id }); // um QR por usar também deixa de servir
    desligarUser(user.id); // termina também as ligações do Socket.io

    res.clearCookie(config.cookieNome, { path: "/" });
    res.json({ mensagem: "Password alterada. Faz login novamente." });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}