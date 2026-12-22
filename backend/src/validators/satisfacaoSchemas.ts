import { z } from "zod";

// Classificação obrigatória: número inteiro de 1 a 5
const classificacao = z
  .number("Escolhe um valor de 1 a 5.")
  .int("Escolhe um valor de 1 a 5.")
  .min(1, "Escolhe um valor de 1 a 5.")
  .max(5, "Escolhe um valor de 1 a 5.");

// POST /api/satisfacao
export const satisfacaoSchema = z.object({
  global: classificacao,
  clareza: classificacao,
  comentario: z
    .string("O comentário é inválido.")
    .trim()
    .max(1000, "O comentário pode ter no máximo 1000 caracteres.")
    .optional(),
});