import { z } from "zod";
import { idMongo } from "../utils/listagem.js";

// POST /api/respostas: o desafio e a opção escolhida (0 = primeira)
export const respostaSchema = z.object({
  desafio: idMongo("O desafio é inválido."),
  opcao: z
    .number("Escolhe uma opção.")
    .int("Escolhe uma opção.")
    .min(0, "Escolhe uma opção.")
    .max(3, "Escolhe uma opção."),
});