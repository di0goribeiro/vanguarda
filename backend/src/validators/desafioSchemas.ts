import { z } from "zod";
import { paginacao, ordenacao, simNao, idMongo } from "../utils/listagem.js";

// Criar e editar (o "publicado" não entra aqui: tem rota própria)
export const desafioSchema = z
  .object({
    ponto: idMongo("Escolhe um ponto de interesse."),
    pergunta: z
      .string("A pergunta é obrigatória.")
      .trim()
      .min(5, "A pergunta tem de ter pelo menos 5 caracteres.")
      .max(300, "A pergunta pode ter no máximo 300 caracteres."),
    opcoes: z
      .array(
        z
          .string("Cada opção tem de ser texto.")
          .trim()
          .min(1, "As opções não podem ficar vazias.")
          .max(150, "Cada opção pode ter no máximo 150 caracteres."),
        "As opções têm de ser uma lista.",
      )
      .min(2, "Indica pelo menos 2 opções.")
      .max(4, "Indica no máximo 4 opções.")
      // A mesma opção não pode aparecer duas vezes (sem contar maiúsculas)
      .refine(
        (opcoes) => new Set(opcoes.map((o) => o.toLowerCase())).size === opcoes.length,
        "As opções não podem ser repetidas.",
      ),
    indiceCorreto: z
      .number("Marca a opção correta.")
      .int("Marca a opção correta.")
      .min(0, "Marca a opção correta."),
    pontuacao: z
      .number("A pontuação tem de ser um número.")
      .int("A pontuação tem de ser um número inteiro.")
      .min(1, "A pontuação mínima é 1.")
      .max(100, "A pontuação máxima é 100."),
  })
  // A opção correta tem de ser uma das opções (ex.: com 3 opções, 0, 1 ou 2)
  .refine((dados) => dados.indiceCorreto < dados.opcoes.length, {
    message: "Marca a opção correta.",
    path: ["indiceCorreto"],
  });

// Publicar ou despublicar (só Gestor+)
export const publicacaoSchema = z.object({
  publicado: z.boolean("O campo publicado tem de ser true ou false."),
});

// GET /api/desafios?page=1&limit=10&q=espada&sort=pergunta&ponto=<id>&publicado=true
export const listarDesafiosSchema = z.object({
  ...paginacao,
  sort: ordenacao(["pergunta", "pontuacao", "createdAt", "updatedAt"]),
  ponto: idMongo("O ponto é inválido.").optional(),
  publicado: simNao.optional(),
});

export type ListarDesafiosQuery = z.infer<typeof listarDesafiosSchema>;