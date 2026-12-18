import { z } from "zod";
import { paginacao, ordenacao, simNao, idMongo } from "../utils/listagem.js";

// Criar e editar (o "publicado" não entra aqui: tem rota própria)
export const percursoSchema = z.object({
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
  duracaoMin: z
    .number("A duração tem de ser um número.")
    .int("A duração tem de ser um número inteiro de minutos.")
    .min(5, "A duração mínima é 5 minutos.")
    .max(480, "A duração máxima é 480 minutos."),
  // Ids dos pontos, pela ordem do percurso
  pontos: z
    .array(idMongo("Há um ponto inválido."), "Os pontos têm de ser uma lista.")
    .min(1, "Escolhe pelo menos um ponto.")
    .max(20, "Um percurso pode ter no máximo 20 pontos.")
    // O mesmo ponto não pode aparecer duas vezes
    .refine((ids) => new Set(ids).size === ids.length, "O mesmo ponto não pode aparecer duas vezes."),
});

// Publicar ou despublicar (só Gestor+)
export const publicacaoSchema = z.object({
  publicado: z.boolean("O campo publicado tem de ser true ou false."),
});

// GET /api/percursos?page=1&limit=10&q=cavaleiros&sort=nome&publicado=true
export const listarPercursosSchema = z.object({
  ...paginacao,
  sort: ordenacao(["nome", "duracaoMin", "createdAt", "updatedAt"]),
  publicado: simNao.optional(),
});

export type ListarPercursosQuery = z.infer<typeof listarPercursosSchema>;
