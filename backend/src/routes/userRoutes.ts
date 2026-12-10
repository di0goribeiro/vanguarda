import { Router } from "express";
import { listar, criar, aprovar, rejeitar, mudarPerfil, desativar, reativar } from "../controllers/userController.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { createUserSchema, changeRoleSchema, listarUsersSchema } from "../validators/userSchemas.ts";

const router = Router();

// Todas as rotas deste ficheiro são só para o Administrador
router.use(requireAuth, requireRole("admin"));

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Listar contas (só Administrador)
 *     tags: [Contas]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *       - in: query
 *         name: q
 *         schema: { type: string, maxLength: 100 }
 *         description: Pesquisa no nome, username ou email
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [nome, -nome, username, -username, createdAt, -createdAt]
 *           default: -createdAt
 *       - in: query
 *         name: perfil
 *         schema: { type: string, enum: [utilizador, gestor, admin] }
 *       - in: query
 *         name: estado
 *         schema: { type: string, enum: [pendente, ativa, desativada] }
 *     responses:
 *       200:
 *         description: Uma página de contas
 *         content:
 *           application/json:
 *             example:
 *               users: []
 *               total: 3
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400:
 *         description: Parâmetros inválidos
 *       401:
 *         description: Sem sessão
 *       403:
 *         description: Sem permissão
 *         content:
 *           application/json:
 *             example:
 *               erro: Não tens permissão para esta operação.
 */
router.get("/", validate(listarUsersSchema, "query"), listar);

/**
 * @swagger
 * /api/users:
 *   post:
 *     tags: [Contas]
 *     summary: Criar conta (Admin)
 *     security: [{ cookieAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, username, email, password, perfil]
 *             properties:
 *               nome: { type: string, example: Ana Silva }
 *               username: { type: string, example: ana }
 *               email: { type: string, example: ana@vanguarda.pt }
 *               password: { type: string, example: Password123 }
 *               perfil: { type: string, enum: [utilizador, gestor, admin] }
 *     responses:
 *       201: { description: Conta criada e ativa }
 *       400:
 *         description: Dados inválidos
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: email, mensagem: Email inválido. }]
 *       403: { description: Sem permissão }
 *       409: { description: Email ou username já usado }
 */
router.post("/", validate(createUserSchema), criar);

/**
 * @swagger
 * /api/users/{id}/aprovar:
 *   patch:
 *     tags: [Contas]
 *     summary: Aprovar conta pendente (Admin)
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Conta aprovada }
 *       400: { description: Id inválido ou conta não pendente }
 *       403: { description: Sem permissão }
 *       404: { description: Conta não encontrada }
 */
router.patch("/:id/aprovar", aprovar);

/**
 * @swagger
 * /api/users/{id}/rejeitar:
 *   delete:
 *     tags: [Contas]
 *     summary: Rejeitar conta pendente (Admin)
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       204: { description: Conta rejeitada e apagada }
 *       400: { description: Id inválido ou conta não pendente }
 *       403: { description: Sem permissão }
 *       404: { description: Conta não encontrada }
 */
router.delete("/:id/rejeitar", rejeitar);

/**
 * @swagger
 * /api/users/{id}/perfil:
 *   patch:
 *     tags: [Contas]
 *     summary: Mudar perfil (Admin)
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [perfil]
 *             properties:
 *               perfil: { type: string, enum: [utilizador, gestor, admin] }
 *     responses:
 *       200: { description: Perfil alterado }
 *       400: { description: Perfil ou id inválido }
 *       403: { description: Sem permissão }
 *       404: { description: Conta não encontrada }
 */
router.patch("/:id/perfil", validate(changeRoleSchema), mudarPerfil);

/**
 * @swagger
 * /api/users/{id}/desativar:
 *   patch:
 *     tags: [Contas]
 *     summary: Desativar conta (Admin)
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Conta desativada e sessões terminadas }
 *       400: { description: Id inválido }
 *       403: { description: Sem permissão }
 *       404: { description: Conta não encontrada }
 */
router.patch("/:id/desativar", desativar);

/**
 * @swagger
 * /api/users/{id}/reativar:
 *   patch:
 *     tags: [Contas]
 *     summary: Reativar conta desativada (Admin)
 *     security: [{ cookieAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Conta reativada }
 *       400: { description: Id inválido ou conta não está desativada }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão ou própria conta }
 *       404: { description: Conta não encontrada }
 */
router.patch("/:id/reativar", reativar);
export default router;