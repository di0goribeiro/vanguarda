import { Router } from "express";
import { obter } from "../controllers/dashboardController.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { dashboardSchema } from "../validators/dashboardSchemas.js";

const router = Router();

/**
 * @swagger
 * /api/dashboard:
 *   get:
 *     summary: Totais, média de satisfação e dados do gráfico (Gestor+)
 *     description: >
 *       O filtro de datas é aplicado a todos os valores. Sem datas, conta tudo.
 *       As encomendas pendentes não contam, porque ainda não foram pagas.
 *       No gráfico, cada período é identificado pelo seu primeiro dia (a semana começa à segunda-feira)
 *       e os períodos sem dados no meio aparecem com 0.
 *     tags: [Dashboard]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: de
 *         schema: { type: string, format: date }
 *         description: Desde este dia (AAAA-MM-DD)
 *       - in: query
 *         name: ate
 *         schema: { type: string, format: date }
 *         description: Até ao fim deste dia (AAAA-MM-DD)
 *       - in: query
 *         name: agrupar
 *         schema: { type: string, enum: [dia, semana, mes], default: semana }
 *         description: Período de cada barra do gráfico
 *     responses:
 *       200:
 *         description: Valores do dashboard (mediaSatisfacao é null se não houver respostas)
 *         content:
 *           application/json:
 *             example:
 *               totais:
 *                 visitas: 12
 *                 percursosConcluidos: 5
 *                 respostasSatisfacao: 4
 *                 encomendas: 3
 *               mediaSatisfacao: 4.5
 *               grafico:
 *                 - { periodo: "2026-12-14", visitas: 4, percursosConcluidos: 2 }
 *                 - { periodo: "2026-12-21", visitas: 8, percursosConcluidos: 3 }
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
router.get("/", requireAuth, requireRole("gestor", "admin"), validate(dashboardSchema, "query"), obter);

export default router;