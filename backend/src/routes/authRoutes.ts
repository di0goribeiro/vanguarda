import { Router } from "express";
import { registo, login, logout, me } from "../controllers/authController.js";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

/**
 * @swagger
 * /api/auth/registo:
 *   post:
 *     summary: Pede o registo de uma conta (fica pendente de aprovação)
 *     tags: [Autenticação]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, username, email, password]
 *             properties:
 *               nome: { type: string, example: Diogo Ribeiro }
 *               username: { type: string, example: diogo }
 *               email: { type: string, example: diogo@email.pt }
 *               password: { type: string, example: Password123 }
 *     responses:
 *       201:
 *         description: Conta criada como pendente
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Conta criada. Aguarda aprovação do Administrador.
 *       400:
 *         description: Dados inválidos
 *         content:
 *           application/json:
 *             example:
 *               erros: [Email inválido]
 *       409:
 *         description: Email ou username já existe
 *         content:
 *           application/json:
 *             example:
 *               erro: Este email já está a ser usado.
 */

router.post("/registo", registo);
/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Inicia sessão (guarda o token num cookie httpOnly)
 *     tags: [Autenticação]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, password]
 *             properties:
 *               username: { type: string, example: admin }
 *               password: { type: string, example: UmaPasswordForte123 }
 *     responses:
 *       200:
 *         description: Login feito
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Login feito.
 *       401:
 *         description: Credenciais erradas
 *         content:
 *           application/json:
 *             example:
 *               erro: Username ou password errados.
 *       403:
 *         description: Conta pendente ou desativada
 *         content:
 *           application/json:
 *             example:
 *               erro: A conta aguarda aprovação do Administrador.
 */
router.post("/login", login);

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Termina a sessão e invalida o token
 *     tags: [Autenticação]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Sessão terminada
 *       401:
 *         description: Sem sessão válida
 */
router.post("/logout", requireAuth, logout);

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Devolve o utilizador da sessão atual
 *     tags: [Autenticação]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Utilizador autenticado
 *       401:
 *         description: Sessão em falta, expirada ou terminada
 *         content:
 *           application/json:
 *             example:
 *               erro: Sessão inválida ou expirada.
 */
router.get("/me", requireAuth, me);

export default router;