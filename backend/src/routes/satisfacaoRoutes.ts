import { Router } from "express";
import { avaliar, listar, minha } from "../controllers/satisfacaoController.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { requireVisitante } from "../middlewares/visitante.js";
import { validate } from "../middlewares/validate.js";
import { listarSatisfacaoSchema, satisfacaoSchema } from "../validators/satisfacaoSchemas.js";

const router = Router();

/**
 * @swagger
 * /api/satisfacao:
 *   post:
 *     summary: Avaliar a visita
 *     description: >
 *       Classificação global e clareza dos conteúdos (1 a 5) e comentário opcional.
 *       Há um índice único (sessao): cada visita só pode ser avaliada uma vez.
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [global, clareza]
 *             properties:
 *               global: { type: integer, minimum: 1, maximum: 5, example: 5 }
 *               clareza: { type: integer, minimum: 1, maximum: 5, example: 4 }
 *               comentario: { type: string, maxLength: 1000, example: Gostei muito da sala das armaduras. }
 *     responses:
 *       201:
 *         description: Avaliação guardada
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Obrigado pela tua avaliação.
 *               satisfacao:
 *                 _id: 6763c0f1a2b3c4d5e6f70f01
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 global: 5
 *                 clareza: 4
 *                 comentario: Gostei muito da sala das armaduras.
 *                 data: 2026-12-22T11:00:00.000Z
 *       400:
 *         description: Classificação em falta ou fora de 1 a 5, ou comentário demasiado longo
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: global, mensagem: Escolhe um valor de 1 a 5. }]
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 *         content:
 *           application/json:
 *             example:
 *               erro: Visita não iniciada ou expirada. Inicia a visita.
 *       409:
 *         description: Esta visita já foi avaliada
 *         content:
 *           application/json:
 *             example:
 *               erro: Já avaliaste esta visita. Só podes responder uma vez.
 */
router.post("/", requireVisitante, validate(satisfacaoSchema), avaliar);

/**
 * @swagger
 * /api/satisfacao/minha:
 *   get:
 *     summary: Ver a avaliação desta visita
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200:
 *         description: A avaliação, ou null se ainda não avaliou
 *         content:
 *           application/json:
 *             example:
 *               satisfacao:
 *                 _id: 6763c0f1a2b3c4d5e6f70f01
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 global: 5
 *                 clareza: 4
 *                 comentario: Gostei muito da sala das armaduras.
 *                 data: 2026-12-22T11:00:00.000Z
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 */
router.get("/minha", requireVisitante, minha);

/**
 * @swagger
 * /api/satisfacao:
 *   get:
 *     summary: Consultar as respostas (Gestor+)
 *     description: >
 *       Pesquisa nos comentários e filtros por data e classificação global. Os filtros podem ser combinados.
 *       As médias contam todas as respostas filtradas, não só as da página.
 *     tags: [Visita]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *       - $ref: "#/components/parameters/q"
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [data, -data, global, -global, clareza, -clareza]
 *         description: "Ordenação (o - é decrescente). Sem sort: -data (mais recentes primeiro)"
 *       - in: query
 *         name: de
 *         schema: { type: string, format: date }
 *         description: Desde este dia (AAAA-MM-DD)
 *       - in: query
 *         name: ate
 *         schema: { type: string, format: date }
 *         description: Até ao fim deste dia (AAAA-MM-DD)
 *       - in: query
 *         name: classificacao
 *         schema: { type: integer, minimum: 1, maximum: 5 }
 *         description: Só respostas com esta classificação global
 *     responses:
 *       200:
 *         description: Uma página de respostas e as médias (null se não houver respostas)
 *         content:
 *           application/json:
 *             example:
 *               respostas:
 *                 - _id: 6763c0f1a2b3c4d5e6f70f01
 *                   global: 5
 *                   clareza: 4
 *                   comentario: Gostei muito da sala das armaduras.
 *                   data: 2026-12-22T11:00:00.000Z
 *               mediaGlobal: 5
 *               mediaClareza: 4
 *               total: 1
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400:
 *         description: Parâmetros inválidos
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: ate, mensagem: A data final não pode ser antes da inicial. }]
 *       401: { description: Sem sessão }
 *       403: { description: "Utilizador ou visitante: sem permissão" }
 */
router.get("/", requireAuth, requireRole("gestor", "admin"), validate(listarSatisfacaoSchema, "query"), listar);

export default router;