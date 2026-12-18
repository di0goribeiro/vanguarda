import { z } from "zod";
import { CATEGORIAS, MODELOS, SECCOES } from "../models/Ponto.ts";
import { paginacao, ordenacao, simNao, idMongo } from "../utils/listagem.js";
import { linkImagem, linkImagemOpcional, linkPdf, linkVideo } from "./links.js";

const MSG_CREDITOS = "Indica a fonte e a licença da imagem.";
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
      url: linkImagemOpcional,
      creditos,
    })
    // Com imagem, a fonte e a licença são obrigatórias (RNF14)
    .refine((imagem) => !imagem.url || !!imagem.creditos, { message: MSG_CREDITOS, path: ["creditos"] })
    .optional(),
  galeria: z
    .array(
      z.object({
        url: linkImagem,
        // Cada imagem da galeria também precisa da fonte e da licença (RNF14)
        creditos: z.string(MSG_CREDITOS).trim().min(1, MSG_CREDITOS).max(200, "Os créditos podem ter no máximo 200 caracteres."),
      })
    )
    .max(10, "A galeria pode ter no máximo 10 imagens.")
    .optional(),
  // Vídeo: só YouTube ou Vimeo (https)
  videoUrl: linkVideo,
  documentos: z
    .array(
      z.object({
        nome: z.string().trim().min(1, "O nome do documento é obrigatório.").max(100, "O nome pode ter no máximo 100 caracteres."),
        url: linkPdf,
      })
    )
    .max(5, "Pode haver no máximo 5 documentos.")
    .optional(),
});

// Publicar ou despublicar (só Gestor+)
export const publicacaoSchema = z.object({
  publicado: z.boolean("O campo publicado tem de ser true ou false."),
});

// Layout da página do ponto. A ordem do array "seccoes" é a ordem na página.
export const layoutSchema = z.object({
  modelo: z.enum(MODELOS, `O modelo tem de ser: ${MODELOS.join(", ")}.`),
  seccoes: z
    .array(
      z.object({
        tipo: z.enum(SECCOES, `A secção tem de ser: ${SECCOES.join(", ")}.`),
        visivel: z.boolean("O campo visivel tem de ser true ou false."),
      }),
      "As secções têm de ser uma lista."
    )
    // As 4 secções, cada uma uma só vez
    .length(SECCOES.length, `Tem de haver ${SECCOES.length} secções: ${SECCOES.join(", ")}.`)
    .refine((seccoes) => new Set(seccoes.map((s) => s.tipo)).size === seccoes.length, "Cada secção só pode aparecer uma vez.")
    // A descrição é fixa: não se pode ocultar
    .refine((seccoes) => seccoes.every((s) => s.tipo !== "descricao" || s.visivel), "A descrição não pode ser ocultada."),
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