import { z } from "zod";
import { paginacao, ordenacao } from "../utils/listagem.js";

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

// GET /api/satisfacao?page=1&limit=10&q=armaduras&sort=-data&de=2026-12-01&ate=2026-12-31&classificacao=5
export const listarSatisfacaoSchema = z
  .object({
    ...paginacao,
    sort: ordenacao(["data", "global", "clareza"]),
    de: z.iso.date("A data tem de ser válida (AAAA-MM-DD).").optional(),
    ate: z.iso.date("A data tem de ser válida (AAAA-MM-DD).").optional(),
    // Na query tudo chega como texto: o coerce passa "5" a 5
    classificacao: z.coerce
      .number("A classificação tem de ser de 1 a 5.")
      .int("A classificação tem de ser de 1 a 5.")
      .min(1, "A classificação tem de ser de 1 a 5.")
      .max(5, "A classificação tem de ser de 1 a 5.")
      .optional(),
  })
  // As datas AAAA-MM-DD podem ser comparadas como texto
  .refine((query) => !query.de || !query.ate || query.de <= query.ate, {
    message: "A data final não pode ser antes da inicial.",
    path: ["ate"],
  });

export type ListarSatisfacaoQuery = z.infer<typeof listarSatisfacaoSchema>;