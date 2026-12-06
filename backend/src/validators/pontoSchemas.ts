import { z } from "zod";
import { CATEGORIAS } from "../models/Ponto.ts";
import { paginacao, ordenacao, simNao, idMongo } from "../utils/listagem.js";

// Link para imagem ou PDF: só http(s) ou ficheiros nossos em /uploads/
const link = z
  .string()
  .trim()
  .max(500, "O link pode ter no máximo 500 caracteres.")
  .regex(/^(https?:\/\/|\/uploads\/)/, "O link tem de começar por http(s):// ou /uploads/.");

const creditos = z.string().trim().max(200, "Os créditos podem ter no máximo 200 caracteres.").optional();

// Criar e editar (o "publicado" não entra aqui: tem rota própria)
export const pontoSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(2, "O título tem de ter pelo menos 2 letras.")
    .max(120, "O título pode ter no máximo 120 caracteres."),
  descricao: z
    .string()
    .trim()
    .min(10, "A descrição tem de ter pelo menos 10 caracteres.")
    .max(5000, "A descrição pode ter no máximo 5000 caracteres."),
  categoria: z.enum(CATEGORIAS, `A categoria tem de ser: ${CATEGORIAS.join(", ")}.`),
  // Id da sala (24 caracteres hexadecimais)
  sala: z.string().regex(/^[a-f\d]{24}$/i, "A sala é inválida."),
  imagem: z
    .object({
      url: link.or(z.literal("")).optional(),
      creditos,
    })
    .optional(),
  galeria: z
    .array(z.object({ url: link, creditos }))
    .max(10, "A galeria pode ter no máximo 10 imagens.")
    .optional(),
  // Vídeo: só links https (a T22 limita a YouTube/Vimeo)
  videoUrl: z
    .string()
    .trim()
    .max(500, "O link pode ter no máximo 500 caracteres.")
    .regex(/^(https:\/\/|$)/, "O link do vídeo tem de começar por https://.")
    .optional(),
  documentos: z
    .array(
      z.object({
        nome: z.string().trim().min(1, "O nome do documento é obrigatório.").max(100, "O nome pode ter no máximo 100 caracteres."),
        url: link,
      })
    )
    .max(5, "Pode haver no máximo 5 documentos.")
    .optional(),
});

// Publicar ou despublicar (só Gestor+)
export const publicacaoSchema = z.object({
  publicado: z.boolean("O campo publicado tem de ser true ou false."),
});

// GET /api/pontos?page=1&limit=10&q=espada&sort=-titulo&sala=...&categoria=armaduras&publicado=true
export const listarPontosSchema = z.object({
  ...paginacao,
  sort: ordenacao(["titulo", "categoria", "createdAt", "updatedAt"]),
  sala: idMongo("A sala é inválida.").optional(),
  categoria: z.enum(CATEGORIAS, `A categoria tem de ser: ${CATEGORIAS.join(", ")}.`).optional(),
  publicado: simNao.optional(),
});

export type ListarPontosQuery = z.infer<typeof listarPontosSchema>;