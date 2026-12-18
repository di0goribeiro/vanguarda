import { Router } from "express";
import { listar, obter, criar, atualizar, mudarPublicacao, remover, gerarQrCode } from "../controllers/pontoController.ts";
import { optionalAuth, requireAuth, requireRole } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import { pontoSchema, publicacaoSchema, listarPontosSchema } from "../validators/pontoSchemas.ts";

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     PontoDados:
 *       type: object
 *       required: [titulo, descricao, categoria, sala]
 *       properties:
 *         titulo: { type: string, maxLength: 120, example: "Espada longa" }
 *         descricao: { type: string, maxLength: 5000, example: "Espada de lâmina reta e dois gumes, com punho comprido para ser usada a duas mãos." }
 *         categoria:
 *           type: string
 *           enum: [armas-brancas, armas-de-arremesso, armaduras, armas-de-fogo, outras]
 *           example: armas-brancas
 *         sala: { type: string, description: "Id da sala", example: "COLA_AQUI_O_ID_DA_SALA" }
 *         imagem:
 *           type: object
 *           description: "Com url, os créditos (fonte e licença) são obrigatórios"
 *           properties:
 *             url: { type: string, example: "/uploads/espada-longa.jpg" }
 *             creditos: { type: string, example: "Foto de Ana Silva, CC BY 4.0" }
 *         galeria:
 *           type: array
 *           maxItems: 10
 *           items:
 *             type: object
 *             required: [url, creditos]
 *             properties:
 *               url: { type: string, example: "/uploads/espada-punho.jpg" }
 *               creditos: { type: string, example: "Foto de Ana Silva, CC BY 4.0" }
 *         videoUrl: { type: string, example: "https://www.youtube.com/watch?v=exemplo" }
 *         documentos:
 *           type: array
 *           maxItems: 5
 *           items:
 *             type: object
 *             required: [nome, url]
 *             properties:
 *               nome: { type: string, example: "Ficha da espada" }
 *               url: { type: string, example: "/uploads/ficha-espada.pdf" }
 *
 * /api/pontos:
 *   get:
 *     summary: Listar pontos (visitante vê só os publicados de salas publicadas; com sessão vê todos)
 *     tags: [Pontos]
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *       - $ref: "#/components/parameters/q"
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [titulo, -titulo, categoria, -categoria, createdAt, -createdAt, updatedAt, -updatedAt]
 *           default: titulo
 *         description: "Ordenação (o - é decrescente)"
 *       - in: query
 *         name: sala
 *         schema: { type: string }
 *         description: Id da sala
 *       - in: query
 *         name: categoria
 *         schema:
 *           type: string
 *           enum: [armas-brancas, armas-de-arremesso, armaduras, armas-de-fogo, outras]
 *       - $ref: "#/components/parameters/publicado"
 *     responses:
 *       200:
 *         description: "Uma página de pontos, com o nome e o piso da sala"
 *         content:
 *           application/json:
 *             example:
 *               pontos: []
 *               total: 6
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400: { description: "Parâmetros inválidos (ex.: limit=500)" }
 *   post:
 *     summary: Criar ponto (Utilizador+). Fica em rascunho.
 *     tags: [Pontos]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/PontoDados" }
 *     responses:
 *       201: { description: Ponto criado (publicado false) }
 *       400: { description: "Dados inválidos ou sala inexistente" }
 *       401: { description: Sem sessão }
 *
 * /api/pontos/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema: { type: string }
 *   get:
 *     summary: Ver um ponto (rascunho dá 404 ao visitante)
 *     tags: [Pontos]
 *     responses:
 *       200: { description: Ponto }
 *       404: { description: Ponto não encontrado }
 *   put:
 *     summary: Editar ponto (Utilizador só edita rascunhos)
 *     tags: [Pontos]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/PontoDados" }
 *     responses:
 *       200: { description: Ponto guardado }
 *       400: { description: "Dados inválidos ou sala inexistente" }
 *       401: { description: Sem sessão }
 *       403: { description: Utilizador a editar um ponto publicado }
 *       404: { description: Ponto não encontrado }
 *   delete:
 *     summary: Remover ponto (Gestor+). Não remove se fizer parte de um percurso.
 *     tags: [Pontos]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       204: { description: Ponto removido }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão (Utilizador) }
 *       404: { description: Ponto não encontrado }
 *       409:
 *         description: O ponto faz parte de um percurso
 *         content:
 *           application/json:
 *             example:
 *               erro: Não é possível remover um ponto que faz parte de um percurso.
 * /api/pontos/{id}/publicacao:
 *   patch:
 *     summary: Publicar ou despublicar ponto (Gestor+)
 *     tags: [Pontos]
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
 *       403:
 *         description: Sem permissão (Utilizador)
 *         content:
 *           application/json:
 *             example:
 *               erro: Não tens permissão para esta operação.
 *       404: { description: Ponto não encontrado }
 *
 * /api/pontos/{id}/qrcode:
 *   get:
 *     summary: Descarregar o QR Code do ponto (Utilizador+). Ao ler, abre /guia/pontos/{id}.
 *     tags: [Pontos]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: "Imagem PNG (512x512) para descarregar. Também funciona com rascunhos."
 *         content:
 *           image/png:
 *             schema: { type: string, format: binary }
 *       401: { description: Sem sessão }
 *       404: { description: Ponto não encontrado }
 */
router.get("/", optionalAuth, validate(listarPontosSchema, "query"), listar);
router.get("/:id", optionalAuth, obter);
router.get("/:id/qrcode", requireAuth, gerarQrCode);
router.post("/", requireAuth, validate(pontoSchema), criar);
router.put("/:id", requireAuth, validate(pontoSchema), atualizar);
router.patch("/:id/publicacao", requireAuth, requireRole("gestor", "admin"), validate(publicacaoSchema), mudarPublicacao);
router.delete("/:id", requireAuth, requireRole("gestor", "admin"), remover);

export default router;