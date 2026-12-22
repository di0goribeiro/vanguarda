import { Router } from "express";
import { avaliar, minha } from "../controllers/satisfacaoController.js";
import { requireVisitante } from "../middlewares/visitante.js";
import { validate } from "../middlewares/validate.js";
import { satisfacaoSchema } from "../validators/satisfacaoSchemas.js";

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

export default router;