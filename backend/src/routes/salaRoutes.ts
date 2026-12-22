import { Router } from "express";
import { listar, obter, criar, atualizar, mudarPublicacao, remover } from "../controllers/salaController.js";
import { optionalAuth, requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { salaSchema, publicacaoSchema, listarSalasSchema } from "../validators/salaSchemas.js";

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     SalaDados:
 *       type: object
 *       required: [nome, descricao, piso]
 *       properties:
 *         nome: { type: string, maxLength: 100, example: Sala 2 · Armaduras }
 *         descricao: { type: string, maxLength: 2000, example: "Elmos, couraças e armaduras completas dos séculos XV e XVI." }
 *         piso: { type: integer, minimum: -2, maximum: 10, example: 1, description: "0 = rés-do-chão" }
 *         imagem:
 *           type: object
 *           properties:
 *             url: { type: string, example: /uploads/armaduras.jpg }
 *             creditos: { type: string, example: Foto de Ana Silva, description: "Fonte e licença. Obrigatório com imagem " }
 *
 * /api/salas:
 *   get:
  *     summary: Listar salas (visitante vê só as publicadas; com sessão vê todas)
 *     tags: [Salas]
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *       - $ref: "#/components/parameters/q"
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [nome, -nome, piso, -piso, createdAt, -createdAt, updatedAt, -updatedAt]
 *         description: "Ordenação (o - é decrescente). Sem sort: piso e nome"
 *       - in: query
 *         name: piso
 *         schema: { type: integer, minimum: -2, maximum: 10 }
 *       - $ref: "#/components/parameters/publicado"
 *     responses:
 *       200:
 *         description: Uma página de salas. Cada sala traz totalPontos (o visitante só conta os publicados) e pontosPublicados.
 *         content:
 *           application/json:
 *             example:
 *               salas:
 *                 - _id: 665f1c2a9b1e8a0012345678
 *                   nome: Sala 2 · Armaduras
 *                   piso: 1
 *                   publicado: true
 *                   totalPontos: 2
 *                   pontosPublicados: 1
 *               total: 3
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400: { description: Parâmetros inválidos }
 *   post:
 *     summary: Criar sala (Utilizador+). Fica em rascunho.
 *     tags: [Salas]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/SalaDados" }
 *     responses:
 *       201: { description: Sala criada (publicado false) }
 *       400: { description: Dados inválidos }
 *       401: { description: Sem sessão }
 *
 * /api/salas/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema: { type: string }
 *   get:
 *     summary: Ver uma sala (rascunho dá 404 ao visitante)
 *     tags: [Salas]
 *     responses:
 *       200: { description: Sala }
 *       404: { description: Sala não encontrada }
 *   put:
 *     summary: Editar sala (Utilizador só edita rascunhos)
 *     tags: [Salas]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/SalaDados" }
 *     responses:
 *       200: { description: Sala guardada }
 *       400: { description: Dados inválidos }
 *       401: { description: Sem sessão }
 *       403: { description: Utilizador a editar uma sala publicada }
 *       404: { description: Sala não encontrada }
 *   delete:
 *     summary: Remover sala (Gestor+)
 *     tags: [Salas]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       204: { description: Sala removida }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão (Utilizador) }
 *       404: { description: Sala não encontrada }
 *       409:
 *         description: A sala tem pontos associados
 *         content:
 *           application/json:
 *             example:
 *               erro: Não é possível remover uma sala com pontos associados.
 *
 * /api/salas/{id}/publicacao:
 *   patch:
 *     summary: Publicar ou despublicar sala (Gestor+)
 *     tags: [Salas]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [publicado]
 *             properties:
 *               publicado: { type: boolean, example: true }
 *     responses:
 *       200: { description: Estado alterado }
 *       400: { description: Dados inválidos }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão (Utilizador) }
 *       404: { description: Sala não encontrada }
 */
router.get("/", optionalAuth, validate(listarSalasSchema, "query"), listar);
router.get("/:id", optionalAuth, obter);
router.post("/", requireAuth, validate(salaSchema), criar);
router.put("/:id", requireAuth, validate(salaSchema), atualizar);
router.patch("/:id/publicacao", requireAuth, requireRole("gestor", "admin"), validate(publicacaoSchema), mudarPublicacao);
router.delete("/:id", requireAuth, requireRole("gestor", "admin"), remover);

export default router;