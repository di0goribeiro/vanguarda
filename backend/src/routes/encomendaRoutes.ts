import { Router } from "express";
import { criar, listar, minhas, mudarEstado, pagar } from "../controllers/encomendaController.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { requireVisitante } from "../middlewares/visitante.js";
import { validate } from "../middlewares/validate.js";
import { encomendaSchema, estadoEncomendaSchema, listarEncomendasSchema, pagamentoSchema } from "../validators/encomendaSchemas.js";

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

/**
 * @swagger
 * /api/encomendas/{id}/pagamento:
 *   post:
 *     summary: Pagar uma encomenda (pagamento simulado)
 *     description: >
 *       Não é cobrado nada. No MB Way é obrigatório um telemóvel português, que é validado mas não é guardado.
 *       Numa só transação, desconta o stock de todos os produtos e passa a encomenda a confirmada.
 *       Se faltar stock de um produto, nada é alterado.
 *       Pagar outra vez uma encomenda já paga devolve-a como está, sem descontar mais stock.
 *     tags: [Encomendas]
 *     security:
 *       - visitaAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: Id da encomenda (tem de ser desta visita)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [metodo]
 *             properties:
 *               metodo: { type: string, enum: [cartao, mbway], example: mbway }
 *               telemovel:
 *                 type: string
 *                 example: "912345678"
 *                 description: Obrigatório no MB Way. 9 algarismos, começado por 91, 92, 93 ou 96 (aceita espaços e +351)
 *     responses:
 *       200:
 *         description: Encomenda confirmada e stock descontado
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Pagamento simulado aceite. Encomenda confirmada.
 *               encomenda:
 *                 _id: 6763c0f1a2b3c4d5e6f71101
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 nome: Ana Silva
 *                 email: ana@example.com
 *                 itens:
 *                   - { produto: 6763c0f1a2b3c4d5e6f71001, nome: Mini espada longa, precoUnit: 24.9, qtd: 2 }
 *                 total: 49.8
 *                 estado: confirmada
 *                 pagamento: { metodo: mbway, simulado: true }
 *                 criadaEm: 2026-12-22T20:00:00.000Z
 *       400:
 *         description: Método ou telemóvel inválido
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros:
 *                 - campo: telemovel
 *                   mensagem: "Indica um telemóvel português: 9 algarismos, começado por 91, 92, 93 ou 96."
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 *         content:
 *           application/json:
 *             example:
 *               erro: Visita não iniciada ou expirada. Inicia a visita.
 *       404:
 *         description: A encomenda não existe ou é de outra visita
 *         content:
 *           application/json:
 *             example:
 *               erro: Encomenda não encontrada.
 *       409:
 *         description: O stock mudou desde o checkout e já não chega (o campo diz qual é a linha, a contar do 0)
 *         content:
 *           application/json:
 *             example:
 *               erro: "O stock mudou entretanto. Nada foi pago: corrige o carrinho."
 *               erros:
 *                 - campo: itens.0
 *                   mensagem: Só há 1 unidade de "Mini elmo" em stock. Ajusta a quantidade.
 */
router.post("/:id/pagamento", requireVisitante, validate(pagamentoSchema), pagar);

/**
 * @swagger
 * /api/encomendas/minhas:
 *   get:
 *     summary: Consultar as encomendas da minha visita
 *     description: >
 *       Devolve só as encomendas da visita atual (cookie), da mais recente para a mais antiga.
 *       Inclui a que ainda está pendente de pagamento, se houver.
 *     tags: [Encomendas]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200:
 *         description: Encomendas da visita (lista vazia se ainda não houver)
 *         content:
 *           application/json:
 *             example:
 *               encomendas:
 *                 - _id: 6763c0f1a2b3c4d5e6f71101
 *                   nome: Ana Silva
 *                   email: ana@example.com
 *                   itens:
 *                     - { produto: 6763c0f1a2b3c4d5e6f71001, nome: Mini espada longa, precoUnit: 24.9, qtd: 2 }
 *                   total: 49.8
 *                   estado: pronta
 *                   pagamento: { metodo: mbway, simulado: true }
 *                   criadaEm: 2026-12-22T20:00:00.000Z
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 *         content:
 *           application/json:
 *             example:
 *               erro: Visita não iniciada ou expirada. Inicia a visita.
 */
router.get("/minhas", requireVisitante, minhas);

/**
 * @swagger
 * /api/encomendas:
 *   get:
 *     summary: Consultar as encomendas (Gestor+)
 *     description: >
 *       Só mostra encomendas pagas (as pendentes ficam de fora). Os filtros podem ser combinados.
 *       A pesquisa procura no nome, no email e no número da encomenda (os últimos 6 caracteres do id).
 *     tags: [Encomendas]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *       - $ref: "#/components/parameters/q"
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [criadaEm, -criadaEm, total, -total]
 *         description: "Ordenação (o - é decrescente). Sem sort: -criadaEm (mais recentes primeiro)"
 *       - in: query
 *         name: de
 *         schema: { type: string, format: date }
 *         description: Desde este dia (AAAA-MM-DD)
 *       - in: query
 *         name: ate
 *         schema: { type: string, format: date }
 *         description: Até ao fim deste dia (AAAA-MM-DD)
 *       - in: query
 *         name: estado
 *         schema: { type: string, enum: [confirmada, pronta, entregue] }
 *         description: Só encomendas neste estado
 *     responses:
 *       200:
 *         description: Uma página de encomendas
 *         content:
 *           application/json:
 *             example:
 *               encomendas:
 *                 - _id: 6763c0f1a2b3c4d5e6f71101
 *                   nome: Ana Silva
 *                   email: ana@example.com
 *                   itens:
 *                     - { produto: 6763c0f1a2b3c4d5e6f71001, nome: Mini espada longa, precoUnit: 24.9, qtd: 2 }
 *                   total: 49.8
 *                   estado: confirmada
 *                   pagamento: { metodo: mbway, simulado: true }
 *                   criadaEm: 2026-12-22T20:00:00.000Z
 *               total: 1
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400:
 *         description: Parâmetros inválidos
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: ate, mensagem: A data final não pode ser antes da inicial. }]
 *       401: { description: Sem sessão }
 *       403: { description: "Utilizador ou visitante: sem permissão" }
 */
router.get("/", requireAuth, requireRole("gestor", "admin"), validate(listarEncomendasSchema, "query"), listar);

/**
 * @swagger
 * /api/encomendas/{id}/estado:
 *   patch:
 *     summary: Mudar o estado de uma encomenda (Gestor+)
 *     description: "Só avança um passo de cada vez: confirmada → pronta → entregue. Não volta atrás."
 *     tags: [Encomendas]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: Id da encomenda
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [estado]
 *             properties:
 *               estado: { type: string, enum: [pronta, entregue], example: pronta }
 *     responses:
 *       200:
 *         description: Estado atualizado
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Estado da encomenda atualizado.
 *               encomenda:
 *                 _id: 6763c0f1a2b3c4d5e6f71101
 *                 nome: Ana Silva
 *                 email: ana@example.com
 *                 itens:
 *                   - { produto: 6763c0f1a2b3c4d5e6f71001, nome: Mini espada longa, precoUnit: 24.9, qtd: 2 }
 *                 total: 49.8
 *                 estado: pronta
 *                 pagamento: { metodo: mbway, simulado: true }
 *                 criadaEm: 2026-12-22T20:00:00.000Z
 *       400:
 *         description: Estado inválido
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: estado, mensagem: O novo estado tem de ser pronta ou entregue. }]
 *       401: { description: Sem sessão }
 *       403: { description: "Utilizador ou visitante: sem permissão" }
 *       404: { description: A encomenda não existe }
 *       409:
 *         description: A encomenda não está no estado anterior ao pedido
 *         content:
 *           application/json:
 *             example:
 *               erro: "A encomenda está confirmada: não pode passar a entregue."
 */
router.patch("/:id/estado", requireAuth, requireRole("gestor", "admin"), validate(estadoEncomendaSchema), mudarEstado);

export default router;