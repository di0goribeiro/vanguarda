import { z } from "zod";
import { idMongo } from "../utils/listagem.js";

// POST /api/visitas: o ponto que o visitante marcou como visto
export const visitaSchema = z.object({
  ponto: idMongo("O ponto é inválido."),
});