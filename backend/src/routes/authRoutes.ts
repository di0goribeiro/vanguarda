import { Router } from "express";
import { registo } from "../controllers/authController.js";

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

export default router;