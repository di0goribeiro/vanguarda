import { Router } from "express";
import { listar, obter, criar, atualizar, mudarPublicacao, remover } from "../controllers/desafioController.js";
import { optionalAuth, requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { desafioSchema, publicacaoSchema, listarDesafiosSchema } from "../validators/desafioSchemas.js";

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     DesafioDados:
 *       type: object
 *       required: [ponto, pergunta, opcoes, indiceCorreto, pontuacao]
 *       properties:
 *         ponto: { type: string, example: 665f1c2a9b1e8a0012345601, description: "Id do ponto de interesse" }
 *         pergunta: { type: string, minLength: 5, maxLength: 300, example: "Em que período a espada longa foi mais usada?" }
 *         opcoes:
 *           type: array
 *           minItems: 2
 *           maxItems: 4
 *           description: "2 a 4 opções, sem repetidas"
 *           items: { type: string, maxLength: 150 }
 *           example: ["Séculos X a XII", "Séculos XIV a XVI", "Século XVIII", "Século XIX"]
 *         indiceCorreto: { type: integer, minimum: 0, maximum: 3, example: 1, description: "Posição da opção correta (0 = primeira)" }
 *         pontuacao: { type: integer, minimum: 1, maximum: 100, example: 10 }
 *
 * /api/desafios:
 *   get:
 *     summary: Listar desafios (o visitante vê só os publicados e nunca o indiceCorreto)
 *     description: >
 *       Visitante: só desafios publicados de pontos publicados em salas publicadas, sem o campo indiceCorreto.
 *       Com sessão (Utilizador+): todos, com o indiceCorreto.
 *     tags: [Desafios]
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *       - $ref: "#/components/parameters/q"
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [pergunta, -pergunta, pontuacao, -pontuacao, createdAt, -createdAt, updatedAt, -updatedAt]
 *         description: "Ordenação (o - é decrescente). Sem sort: pergunta"
 *       - in: query
 *         name: ponto
 *         schema: { type: string }
 *         description: Só os desafios deste ponto
 *       - $ref: "#/components/parameters/publicado"
 *     responses:
 *       200:
 *         description: Uma página de desafios
 *         content:
 *           application/json:
 *             example:
 *               desafios:
 *                 - _id: 665f1c2a9b1e8a0012345701
 *                   ponto: { _id: 665f1c2a9b1e8a0012345601, titulo: Espada longa, sala: 665f1c2a9b1e8a0012345600, publicado: true }
 *                   pergunta: Em que período a espada longa foi mais usada?
 *                   opcoes: ["Séculos X a XII", "Séculos XIV a XVI", "Século XVIII", "Século XIX"]
 *                   pontuacao: 10
 *                   publicado: true
 *               total: 1
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400: { description: Parâmetros inválidos }
 *   post:
 *     summary: Criar desafio (Utilizador+). Fica em rascunho.
 *     tags: [Desafios]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/DesafioDados" }
 *     responses:
 *       201: { description: Desafio criado (publicado false) }
 *       400: { description: "Dados inválidos ou ponto inexistente" }
 *       401: { description: Sem sessão }
 *       403: { description: Sessão de visitante }
 *
 * /api/desafios/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema: { type: string }
 *   get:
 *     summary: Ver um desafio (rascunho dá 404 ao visitante; o visitante não recebe o indiceCorreto)
 *     tags: [Desafios]
 *     responses:
 *       200: { description: Desafio }
 *       404: { description: Desafio não encontrado }
 *   put:
 *     summary: Editar desafio (Utilizador só edita rascunhos)
 *     tags: [Desafios]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/DesafioDados" }
 *     responses:
 *       200: { description: Desafio guardado }
 *       400: { description: "Dados inválidos ou ponto inexistente" }
 *       401: { description: Sem sessão }
 *       403: { description: Utilizador a editar um desafio publicado }
 *       404: { description: Desafio não encontrado }
 *   delete:
 *     summary: Remover desafio (Gestor+). Com respostas dá 409.
 *     tags: [Desafios]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       204: { description: Desafio removido }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão (Utilizador) }
 *       404: { description: Desafio não encontrado }
 *       409: { description: "O desafio já tem respostas (despublicar em vez de remover)" }
 *
 * /api/desafios/{id}/publicacao:
 *   patch:
 *     summary: Publicar ou despublicar desafio (Gestor+)
 *     tags: [Desafios]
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
 *       404: { description: Desafio não encontrado }
 */
router.get("/", optionalAuth, validate(listarDesafiosSchema, "query"), listar);
router.get("/:id", optionalAuth, obter);
router.post("/", requireAuth, validate(desafioSchema), criar);
router.put("/:id", requireAuth, validate(desafioSchema), atualizar);
router.patch("/:id/publicacao", requireAuth, requireRole("gestor", "admin"), validate(publicacaoSchema), mudarPublicacao);
router.delete("/:id", requireAuth, requireRole("gestor", "admin"), remover);

export default router;