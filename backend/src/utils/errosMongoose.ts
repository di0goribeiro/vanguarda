import type { Response } from "express";
import mongoose from "mongoose";

// Erro de chave duplicada do MongoDB (índice único)
export function eDuplicado(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && err.code === 11000;
}

// Responde a erros de validação e duplicados. Devolve true se tratou o erro.
export function responderErroMongoose(err: unknown, res: Response): boolean {
  if (err instanceof mongoose.Error.ValidationError) {
    const erros = Object.values(err.errors).map((e) => ({
      campo: e.path,
      mensagem: e.message,
    }));
    res.status(400).json({ erro: "Dados inválidos.", erros });
    return true;
  }
  if (eDuplicado(err)) {
    res.status(409).json({ erro: "Esse email ou username já está a ser usado." });
    return true;
  }
  return false;
}