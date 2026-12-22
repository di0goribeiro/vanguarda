import { Router } from "express";
import { listar, obter, criar, atualizar, mudarPublicacao, remover } from "../controllers/produtoController.js";
import { optionalAuth, requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { produtoSchema, publicacaoSchema, listarProdutosSchema } from "../validators/produtoSchemas.js";

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     ProdutoDados:
 *       type: object
 *       required: [nome, descricao, categoria, preco, stock]
 *       properties:
 *         nome: { type: string, maxLength: 100, example: Mini espada longa }
 *         descricao: { type: string, maxLength: 2000, example: "Réplica em metal, 30 cm." }
 *         categoria: { type: string, enum: [replicas, livros, postais, outros], example: replicas }
 *         imagem:
 *           type: object
 *           properties:
 *             url: { type: string, example: /uploads/mini-espada.jpg }
 *             creditos: { type: string, example: Foto de Ana Silva, description: "Fonte e licença. Obrigatório com imagem" }
 *         preco: { type: number, minimum: 0, maximum: 10000, example: 24.9, description: "Em euros, até 2 casas decimais" }
 *         stock: { type: integer, minimum: 0, maximum: 10000, example: 14 }
 *
 * /api/produtos:
 *   get:
 *     summary: Listar produtos (visitante e Utilizador veem só os publicados; Gestor+ vê todos)
 *     tags: [Produtos]
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *       - $ref: "#/components/parameters/q"
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [nome, -nome, preco, -preco, stock, -stock, createdAt, -createdAt, updatedAt, -updatedAt]
 *         description: "Ordenação (o - é decrescente). Sem sort: nome"
 *       - in: query
 *         name: categoria
 *         schema: { type: string, enum: [replicas, livros, postais, outros] }
 *       - $ref: "#/components/parameters/publicado"
 *     responses:
 *       200:
 *         description: Uma página de produtos
 *         content:
 *           application/json:
 *             example:
 *               produtos:
 *                 - _id: 665f1c2a9b1e8a0012345678
 *                   nome: Mini espada longa
 *                   descricao: Réplica em metal, 30 cm.
 *                   categoria: replicas
 *                   preco: 24.9
 *                   stock: 14
 *                   publicado: true
 *               total: 1
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400: { description: Parâmetros inválidos }
 *   post:
 *     summary: Criar produto (Gestor+). Fica em rascunho.
 *     tags: [Produtos]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/ProdutoDados" }
 *     responses:
 *       201: { description: Produto criado (publicado false) }
 *       400:
 *         description: Dados inválidos (ex. preço negativo ou stock decimal)
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros:
 *                 - { campo: preco, mensagem: O preço não pode ser negativo. }
 *                 - { campo: stock, mensagem: O stock tem de ser um número inteiro. }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão (Utilizador ou visitante) }
 *
 * /api/produtos/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema: { type: string }
 *   get:
 *     summary: Ver um produto (rascunho dá 404 a quem não é Gestor+)
 *     tags: [Produtos]
 *     responses:
 *       200: { description: Produto }
 *       404: { description: Produto não encontrado }
 *   put:
 *     summary: Editar produto (Gestor+)
 *     tags: [Produtos]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/ProdutoDados" }
 *     responses:
 *       200: { description: Produto guardado }
 *       400: { description: Dados inválidos }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão (Utilizador ou visitante) }
 *       404: { description: Produto não encontrado }
 *   delete:
 *     summary: Remover produto (Gestor+)
 *     tags: [Produtos]
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       204: { description: Produto removido }
 *       401: { description: Sem sessão }
 *       403: { description: Sem permissão (Utilizador ou visitante) }
 *       404: { description: Produto não encontrado }
 *
 * /api/produtos/{id}/publicacao:
 *   patch:
 *     summary: Publicar ou despublicar produto (Gestor+)
 *     tags: [Produtos]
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
 *       403: { description: Sem permissão (Utilizador ou visitante) }
 *       404: { description: Produto não encontrado }
 */
router.get("/", optionalAuth, validate(listarProdutosSchema, "query"), listar);
router.get("/:id", optionalAuth, obter);
router.post("/", requireAuth, requireRole("gestor", "admin"), validate(produtoSchema), criar);
router.put("/:id", requireAuth, requireRole("gestor", "admin"), validate(produtoSchema), atualizar);
router.patch("/:id/publicacao", requireAuth, requireRole("gestor", "admin"), validate(publicacaoSchema), mudarPublicacao);
router.delete("/:id", requireAuth, requireRole("gestor", "admin"), remover);

export default router;