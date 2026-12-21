import { Router } from "express";
import { iniciar, atual } from "../controllers/sessaoController.js";
import { requireVisitante } from "../middlewares/visitante.js";
import { sessaoLimiter } from "../middlewares/rateLimit.js";

const router = Router();

/**
 * @swagger
 * /api/sessoes:
 *   post:
 *     summary: Inicia a visita (cria a sessão de visitante, sem conta)
 *     description: >
 *       Guarda o token no cookie httpOnly "visita" (válido 12 horas). Na BD fica só o hash do token.
 *       Se o browser já tiver uma sessão válida, devolve essa (200) e não cria outra.
 *       A sessão de visitante não dá acesso ao backoffice (403).
 *     tags: [Visita]
 *     responses:
 *       201:
 *         description: Visita iniciada (cookie "visita" enviado no Set-Cookie)
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Visita iniciada.
 *               sessao:
 *                 _id: 6763c0f1a2b3c4d5e6f70812
 *                 iniciadaEm: 2026-12-21T10:00:00.000Z
 *                 expiraEm: 2026-12-21T22:00:00.000Z
 *       200:
 *         description: A visita já estava iniciada (devolve a mesma sessão)
 *         content:
 *           application/json:
 *             example:
 *               mensagem: A visita já estava iniciada.
 *               sessao:
 *                 _id: 6763c0f1a2b3c4d5e6f70812
 *                 iniciadaEm: 2026-12-21T10:00:00.000Z
 *                 expiraEm: 2026-12-21T22:00:00.000Z
 *       429:
 *         description: Demasiadas visitas iniciadas a partir do mesmo endereço
 *         content:
 *           application/json:
 *             example:
 *               erro: Demasiadas visitas iniciadas. Tenta daqui a 15 minutos.
 */
router.post("/", sessaoLimiter, iniciar);

/**
 * @swagger
 * /api/sessoes/atual:
 *   get:
 *     summary: Ver a sessão de visitante atual
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200:
 *         description: Sessão válida
 *         content:
 *           application/json:
 *             example:
 *               sessao:
 *                 _id: 6763c0f1a2b3c4d5e6f70812
 *                 iniciadaEm: 2026-12-21T10:00:00.000Z
 *                 expiraEm: 2026-12-21T22:00:00.000Z
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 *         content:
 *           application/json:
 *             example:
 *               erro: Visita não iniciada ou expirada. Inicia a visita.
 */
router.get("/atual", requireVisitante, atual);

export default router;