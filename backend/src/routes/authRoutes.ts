import { Router } from "express";
import { register, login, logout } from "../controllers/authController.js";
import { requireAuth } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { loginLimiter } from "../middlewares/rateLimit.js";
import { loginSchema, registerSchema } from "../validators/authSchemas.js";

const router = Router();

/**
 * @swagger
 * /api/auth/register:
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
 *               username: { type: string, minLength: 3, example: diogo }
 *               email: { type: string, example: diogo@email.pt }
 *               password: { type: string, minLength: 8, example: Password123 }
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
 *               erro: Dados inválidos.
 *               erros: [{ campo: email, mensagem: Email inválido. }]
 *       409:
 *         description: Email ou username já existe
 *         content:
 *           application/json:
 *             example:
 *               erro: Este email já está a ser usado.
 */
router.post("/register", validate(registerSchema), register);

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
 *       400:
 *         description: Dados inválidos
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: username, mensagem: O username é obrigatório. }]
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
 *       429:
 *         description: Demasiadas tentativas falhadas
 *         content:
 *           application/json:
 *             example:
 *               erro: Demasiadas tentativas. Tenta daqui a 1 minuto.
 */
router.post("/login", loginLimiter, validate(loginSchema), login);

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

export default router;