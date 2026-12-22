import { Router } from "express";
import { listar, obter, criar, atualizar, mudarPublicacao, remover } from "../controllers/percursoController.js";
import { optionalAuth, requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { percursoSchema, publicacaoSchema, listarPercursosSchema } from "../validators/percursoSchemas.js";

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     PercursoDados:
 *       type: object
 *       required: [nome, descricao, duracaoMin, pontos]
 *       properties:
 *         nome: { type: string, maxLength: 100, example: Cavaleiros medievais }
 *         descricao: { type: string, maxLength: 2000, example: "Conhece as armas e as proteções de um cavaleiro do século XV." }
 *         duracaoMin: { type: integer, minimum: 5, maximum: 480, example: 20, description: "Duração estimada em minutos" }
 *         pontos:
 *           type: array
 *           minItems: 1
 *           maxItems: 20
 *           description: "Ids dos pontos, pela ordem do percurso (sem repetidos)"
 *           items: { type: string }
 *           example: [665f1c2a9b1e8a0012345601, 665f1c2a9b1e8a0012345602]
 *
 * /api/percursos:
 *   get:
 *     summary: Listar percursos (visitante vê só os publicados e só os pontos publicados)
 *     tags: [Percursos]
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *       - $ref: "#/components/parameters/q"
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [nome, -nome, duracaoMin, -duracaoMin, createdAt, -createdAt, updatedAt, -updatedAt]
 *         description: "Ordenação (o - é decrescente). Sem sort: nome"
 *       - $ref: "#/components/parameters/publicado"
 *     responses:
 *       200:
 *         description: Uma página de percursos. Os pontos vêm pela ordem do percurso.
 *         content:
 *           application/json:
 *             example:
 *               percursos:
 *                 - _id: 665f1c2a9b1e8a0012345699
 *                   nome: Cavaleiros medievais
 *                   duracaoMin: 20
 *                   publicado: true
 *                   pontos:
 *                     - _id: 665f1c2a9b1e8a0012345601
 *                       titulo: Espada longa
 *                       sala: { nome: Sala 1 · Idade Média, piso: 0 }
 *               total: 2
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400: { description: Parâmetros inválidos }
 *   post:
 *     summary: Criar percurso (Utilizador+). Fica em rascunho.
 *     tags: [Percursos]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/PercursoDados" }
 *     responses:
 *       201: { description: Percurso criado (publicado false) }
 *       400: { description: "Dados inválidos ou pontos inexistentes" }
 *       401: { description: Sem sessão }
 *
 * /api/percursos/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema: { type: string }
 *   get:
 *     summary: Ver um percurso com os pontos por ordem (rascunho dá 404 ao visitante)
 *     tags: [Percursos]
 *     responses:
 *       200: { description: Percurso }
 *       404: { description: Percurso não encontrado }
 *   put:
 *     summary: Editar percurso e a ordem dos pontos (Utilizador só edita rascunhos)
 *     tags: [Percursos]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/PercursoDados" }
 *     responses:
 *       200: { description: Percurso guardado }
 *       400: { description: "Dados inválidos ou pontos inexistentes" }
 *       401: { description: Sem sessão }
 *       403: { description: Utilizador a editar um percurso publicado }
 *       404: { description: Percurso não encontrado }
 *   delete:
 *     summary: Remover percurso (Gestor+). Já concluído por visitantes dá 409.
 *     tags: [Percursos]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       204: { description: Percurso removido }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão (Utilizador) }
 *       404: { description: Percurso não encontrado }
 *       409: { description: "O percurso já foi concluído por visitantes (despublicar em vez de remover)" }
 *
 * /api/percursos/{id}/publicacao:
 *   patch:
 *     summary: Publicar ou despublicar percurso (Gestor+)
 *     tags: [Percursos]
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
 *       404: { description: Percurso não encontrado }
 */
router.get("/", optionalAuth, validate(listarPercursosSchema, "query"), listar);
router.get("/:id", optionalAuth, obter);
router.post("/", requireAuth, validate(percursoSchema), criar);
router.put("/:id", requireAuth, validate(percursoSchema), atualizar);
router.patch("/:id/publicacao", requireAuth, requireRole("gestor", "admin"), validate(publicacaoSchema), mudarPublicacao);
router.delete("/:id", requireAuth, requireRole("gestor", "admin"), remover);

export default router;
