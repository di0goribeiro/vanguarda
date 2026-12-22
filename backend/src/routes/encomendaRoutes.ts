import { Router } from "express";
import { criar } from "../controllers/encomendaController.js";
import { requireVisitante } from "../middlewares/visitante.js";
import { validate } from "../middlewares/validate.js";
import { encomendaSchema } from "../validators/encomendaSchemas.js";

const router = Router();

/**
 * @swagger
 * /api/encomendas:
 *   post:
 *     summary: Criar uma encomenda (checkout)
 *     description: >
 *       A encomenda fica pendente até ao pagamento e o stock ainda não é descontado.
 *       O nome, o preço e o stock dos produtos são lidos da base de dados. Um preço ou total enviado no pedido é ignorado.
 *       Cada visita só tem uma encomenda pendente, por isso criar outra substitui a anterior.
 *     tags: [Encomendas]
 *     security:
 *       - visitaAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, email, itens]
 *             properties:
 *               nome: { type: string, minLength: 2, maxLength: 100, example: Ana Silva }
 *               email: { type: string, format: email, example: ana@example.com }
 *               itens:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 50
 *                 items:
 *                   type: object
 *                   required: [produto, qtd]
 *                   properties:
 *                     produto: { type: string, example: 6763c0f1a2b3c4d5e6f71001, description: Id do produto }
 *                     qtd: { type: integer, minimum: 1, example: 2 }
 *     responses:
 *       201:
 *         description: Encomenda criada, pendente de pagamento
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Encomenda criada. Falta o pagamento.
 *               encomenda:
 *                 _id: 6763c0f1a2b3c4d5e6f71101
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 nome: Ana Silva
 *                 email: ana@example.com
 *                 itens:
 *                   - { produto: 6763c0f1a2b3c4d5e6f71001, nome: Mini espada longa, precoUnit: 24.9, qtd: 2 }
 *                 total: 49.8
 *                 estado: pendente
 *                 pagamento: { simulado: true }
 *                 criadaEm: 2026-12-22T20:00:00.000Z
 *       400:
 *         description: Nome, email ou quantidade inválidos, carrinho vazio ou produto repetido
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros:
 *                 - { campo: email, mensagem: Email inválido. }
 *                 - { campo: itens.0.qtd, mensagem: A quantidade mínima é 1. }
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 *         content:
 *           application/json:
 *             example:
 *               erro: Visita não iniciada ou expirada. Inicia a visita.
 *       409:
 *         description: Produto que já não está à venda ou sem stock suficiente (o campo diz qual é a linha, a contar do 0)
 *         content:
 *           application/json:
 *             example:
 *               erro: Há produtos que não podem ser encomendados. Corrige o carrinho.
 *               erros:
 *                 - campo: itens.0
 *                   mensagem: Só há 2 unidades de "Mini elmo" em stock. Ajusta a quantidade.
 */
router.post("/", requireVisitante, validate(encomendaSchema), criar);

export default router;