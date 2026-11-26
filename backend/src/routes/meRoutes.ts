import { Router } from "express";
import { verPerfil, editarPerfil, alterarPassword } from "../controllers/meController.js";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

router.use(requireAuth);

/**
 * @swagger
 * /api/me:
 *   get:
 *     summary: Ver o meu perfil
 *     tags: [Perfil]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Dados do utilizador
 *       401:
 *         description: Sem sessão
 *   put:
 *     summary: Editar nome e email
 *     tags: [Perfil]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           example:
 *             nome: Diogo Ribeiro
 *             email: diogo@email.pt
 *     responses:
 *       200:
 *         description: Perfil atualizado
 *       400:
 *         description: Dados inválidos
 *       409:
 *         description: Email já usado
 */
router.get("/", verPerfil);
router.put("/", editarPerfil);

/**
 * @swagger
 * /api/me/password:
 *   put:
 *     summary: Alterar a password (pede a atual)
 *     tags: [Perfil]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             passwordAtual: Password123
 *             passwordNova: NovaPassword456
 *     responses:
 *       200:
 *         description: Password alterada (é preciso novo login)
 *       400:
 *         description: Password atual errada ou nova inválida
 *         content:
 *           application/json:
 *             example:
 *               erro: A password atual está errada.
 */
router.put("/password", alterarPassword);

export default router;