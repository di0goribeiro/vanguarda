import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";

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