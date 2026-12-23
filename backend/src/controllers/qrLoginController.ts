import type { Request, Response, NextFunction } from "express";
import QRCode from "qrcode";
import type { z } from "zod";
import config from "../config/config.js";
import QrLogin from "../models/QrLogin.js";
import User from "../models/User.js";
import { gerarToken, hashToken } from "../utils/token.js";
import type { qrLoginSchema } from "../validators/authSchemas.js";
import { iniciarSessao, motivoBloqueio } from "./authController.js";

type QrLoginBody = z.infer<typeof qrLoginSchema>;

// POST /api/auth/qr (com sessão). Gera o QR Code para entrar noutro dispositivo.
export async function gerarQrLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Só o código mais recente de cada conta é que serve
    await QrLogin.deleteMany({ user: req.user?.id });

    const token = gerarToken();
    await QrLogin.create({
      tokenHash: hashToken(token), // na BD fica só o hash
      user: req.user?.id,
      expiraEm: new Date(Date.now() + config.qrLoginSegundos * 1000),
    });

    // O token em claro só existe dentro da imagem
    const imagem = await QRCode.toDataURL(token, { width: 340, margin: 4 });
    res.status(201).json({ imagem, segundos: config.qrLoginSegundos });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/qr/login (sem sessão). Troca o token lido no QR por uma sessão.
export async function loginPorQr(
  req: Request<Record<string, string>, unknown, QrLoginBody>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Procura e marca como usado num só passo:
    // se dois dispositivos lerem o código ao mesmo tempo, só um consegue entrar
    const qrLogin = await QrLogin.findOneAndUpdate(
      { tokenHash: hashToken(req.body.token), usado: false, expiraEm: { $gt: new Date() } },
      { usado: true }
    );
    const user = qrLogin && (await User.findById(qrLogin.user).select("+tokenVersion"));

    // Mesma mensagem para inexistente, expirado e já usado
    if (!user) {
      res.status(401).json({ erro: "Código inválido, expirado ou já usado. Gera um novo no Perfil." });
      return;
    }

    // A conta pode ter sido desativada depois de gerar o código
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