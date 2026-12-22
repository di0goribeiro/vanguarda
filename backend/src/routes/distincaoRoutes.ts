import { Router } from "express";
import { listar } from "../controllers/distincaoController.js";
import { requireVisitante } from "../middlewares/visitante.js";

const router = Router();

/**
 * @swagger
 * /api/distincoes:
 *   get:
 *     summary: Distinções ganhas nesta visita
 *     description: >
 *       A distinção é atribuída pela API quando o visitante conclui um percurso: todos os pontos vistos
 *       e todos os desafios respondidos (certos ou errados). Há um índice único (sessao, percurso):
 *       cada visita só a ganha uma vez. As novas vêm também na resposta do POST /api/visitas
 *       e do POST /api/respostas, no campo "distincoes".
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200:
 *         description: Distinções da sessão, da mais antiga para a mais recente
 *         content:
 *           application/json:
 *             example:
 *               distincoes:
 *                 - _id: 6763c0f1a2b3c4d5e6f70e01
 *                   sessao: 6763c0f1a2b3c4d5e6f70812
 *                   percurso: { _id: 6763c0f1a2b3c4d5e6f70b01, nome: Cavaleiros medievais }
 *                   data: 2026-12-22T10:30:00.000Z
 *               total: 1
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 */
router.get("/", requireVisitante, listar);

export default router;