import { Router } from "express";
import { listar } from "../controllers/userController.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();

// Todas as rotas deste ficheiro são só para o Administrador
router.use(requireAuth, requireRole("admin"));

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Lista todas as contas (só Administrador)
 *     tags: [Contas]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Lista de contas
 *       401:
 *         description: Sem sessão
 *       403:
 *         description: Sem permissão
 *         content:
 *           application/json:
 *             example:
 *               erro: Não tens permissão para esta operação.
 */
router.get("/", listar);

export default router;