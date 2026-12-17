import { z } from "zod";
import { linkImagemOpcional } from "./links.js";
import { paginacao, ordenacao, simNao } from "../utils/listagem.js";

// Texto opcional: aceita vazio ("") para limpar o campo
const textoOpcional = (max: number) =>
  z.string().trim().max(max, `Pode ter no máximo ${max} caracteres.`).optional();

// Criar e editar (o "publicado" não entra aqui: tem rota própria)
export const salaSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "O nome tem de ter pelo menos 2 letras.")
    .max(100, "O nome pode ter no máximo 100 caracteres."),
  descricao: z
    .string()
    .trim()
    .min(10, "A descrição tem de ter pelo menos 10 caracteres.")
    .max(2000, "A descrição pode ter no máximo 2000 caracteres."),
  piso: z
    .number("O piso tem de ser um número.")
    .int("O piso tem de ser um número inteiro.")
    .min(-2, "O piso mínimo é -2.")
    .max(10, "O piso máximo é 10."),
  imagem: z
    .object({
      // Link http(s) ou imagem nossa de /uploads/ ("" tira a imagem)
      url: linkImagemOpcional,
      creditos: textoOpcional(200),
    })
    // Com imagem, a fonte e a licença são obrigatórias (RNF14)
    .refine((imagem) => !imagem.url || !!imagem.creditos, {
      message: "Indica a fonte e a licença da imagem.",
      path: ["creditos"],
    })
    .optional(),
});

// Publicar ou despublicar (só Gestor+)
export const publicacaoSchema = z.object({
  publicado: z.boolean("O campo publicado tem de ser true ou false."),
});

// GET /api/salas?page=1&limit=10&q=armaduras&sort=nome&piso=1&publicado=true
export const listarSalasSchema = z.object({
  ...paginacao,
  sort: ordenacao(["nome", "piso", "createdAt", "updatedAt"]),
  piso: z.coerce
    .number("O piso tem de ser um número.")
    .int("O piso tem de ser um número inteiro.")
    .min(-2, "O piso mínimo é -2.")
    .max(10, "O piso máximo é 10.")
    .optional(),
  publicado: simNao.optional(),
});

export type ListarSalasQuery = z.infer<typeof listarSalasSchema>;