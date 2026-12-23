import { Router } from "express";
import { enviar, listarConversas, marcarConversaLida, marcarMinhasLidas, minhas, obterConversa, responder,} from "../controllers/mensagemController.js";
import { requireAuth } from "../middlewares/auth.js";
import { mensagemLimiter } from "../middlewares/rateLimit.js";
import { requireVisitante } from "../middlewares/visitante.js";
import { validate } from "../middlewares/validate.js";
import { listarConversasSchema, mensagemSchema } from "../validators/mensagemSchemas.js";

const router = Router();

/**
 * @swagger
 * /api/mensagens:
 *   post:
 *     summary: Enviar uma mensagem à equipa (visitante)
 *     description: >
 *       A mensagem é guardada e depois enviada em tempo real (evento "mensagem" do Socket.io)
 *       à equipa e aos separadores desta visita. Máximo de 20 mensagens por minuto.
 *     tags: [Mensagens]
 *     security:
 *       - visitaAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [texto]
 *             properties:
 *               texto: { type: string, minLength: 1, maxLength: 1000, example: "Olá! Onde fica a sala das armaduras?" }
 *     responses:
 *       201:
 *         description: Mensagem guardada e enviada
 *         content:
 *           application/json:
 *             example:
 *               mensagem:
 *                 _id: 6763c0f1a2b3c4d5e6f71201
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 autorTipo: visitante
 *                 texto: Olá! Onde fica a sala das armaduras?
 *                 data: 2026-12-23T14:58:00.000Z
 *                 lidaPeloStaff: false
 *                 lidaPeloVisitante: true
 *       400:
 *         description: Mensagem vazia ou com mais de 1000 caracteres
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: texto, mensagem: Escreve uma mensagem. }]
 *       401: { description: "Sem visita iniciada, ou já expirou" }
 *       429: { description: Demasiadas mensagens num minuto }
 */
router.post("/", requireVisitante, mensagemLimiter, validate(mensagemSchema), enviar);

/**
 * @swagger
 * /api/mensagens/minhas:
 *   get:
 *     summary: Ver a conversa da minha visita
 *     description: Da mensagem mais antiga para a mais recente. A visita vem do cookie.
 *     tags: [Mensagens]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200:
 *         description: Histórico da conversa (lista vazia se ainda não houver mensagens)
 *         content:
 *           application/json:
 *             example:
 *               mensagens:
 *                 - _id: 6763c0f1a2b3c4d5e6f71202
 *                   sessao: 6763c0f1a2b3c4d5e6f70812
 *                   autorTipo: staff
 *                   autor: { _id: 6763c0f1a2b3c4d5e6f70001, nome: Rita Alves }
 *                   texto: "Olá! Fica no primeiro andar."
 *                   data: 2026-12-23T14:59:00.000Z
 *                   lidaPeloStaff: true
 *                   lidaPeloVisitante: false
 *       401: { description: "Sem visita iniciada, ou já expirou" }
 */
router.get("/minhas", requireVisitante, minhas);

/**
 * @swagger
 * /api/mensagens/minhas/lidas:
 *   patch:
 *     summary: Marcar como lidas as respostas da equipa (visitante)
 *     tags: [Mensagens]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200: { description: Mensagens marcadas como lidas }
 *       401: { description: "Sem visita iniciada, ou já expirou" }
 */
router.patch("/minhas/lidas", requireVisitante, marcarMinhasLidas);

/**
 * @swagger
 * /api/mensagens/conversas:
 *   get:
 *     summary: Listar as conversas (Administrador, Gestor e Utilizador)
 *     description: Uma linha por visitante, com a conversa mais recente primeiro. O _id é o id da visita.
 *     tags: [Mensagens]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: "#/components/parameters/page"
 *       - $ref: "#/components/parameters/limit"
 *     responses:
 *       200:
 *         description: Uma página de conversas
 *         content:
 *           application/json:
 *             example:
 *               conversas:
 *                 - _id: 6763c0f1a2b3c4d5e6f70812
 *                   ultimaMensagem: A loja aceita levantamento hoje?
 *                   ultimoAutorTipo: visitante
 *                   data: 2026-12-23T15:00:00.000Z
 *                   porLer: 1
 *               total: 1
 *               pagina: 1
 *               limite: 10
 *               totalPaginas: 1
 *       400: { description: Parâmetros inválidos }
 *       401: { description: Sem sessão }
 *       403: { description: "Visitante: sem permissão" }
 */
router.get("/conversas", requireAuth, validate(listarConversasSchema, "query"), listarConversas);

/**
 * @swagger
 * /api/mensagens/conversas/{id}:
 *   get:
 *     summary: Ver uma conversa (Administrador, Gestor e Utilizador)
 *     tags: [Mensagens]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: Id da visita (o _id da lista de conversas)
 *     responses:
 *       200:
 *         description: Dados da visita e histórico da conversa
 *         content:
 *           application/json:
 *             example:
 *               sessao:
 *                 _id: 6763c0f1a2b3c4d5e6f70812
 *                 iniciadaEm: 2026-12-23T14:40:00.000Z
 *                 expiraEm: 2026-12-24T02:40:00.000Z
 *               mensagens:
 *                 - _id: 6763c0f1a2b3c4d5e6f71201
 *                   sessao: 6763c0f1a2b3c4d5e6f70812
 *                   autorTipo: visitante
 *                   texto: Olá! Onde fica a sala das armaduras?
 *                   data: 2026-12-23T14:58:00.000Z
 *                   lidaPeloStaff: false
 *                   lidaPeloVisitante: true
 *       401: { description: Sem sessão }
 *       403: { description: "Visitante: sem permissão" }
 *       404: { description: A conversa não existe }
 *   post:
 *     summary: Responder a um visitante (Administrador, Gestor e Utilizador)
 *     description: >
 *       A resposta é guardada e depois enviada em tempo real (evento "mensagem" do Socket.io)
 *       ao visitante e a toda a equipa.
 *     tags: [Mensagens]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: Id da visita (o _id da lista de conversas)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [texto]
 *             properties:
 *               texto: { type: string, minLength: 1, maxLength: 1000, example: "Olá! Fica no primeiro andar." }
 *     responses:
 *       201: { description: Resposta guardada e enviada }
 *       400: { description: Mensagem vazia ou com mais de 1000 caracteres }
 *       401: { description: Sem sessão }
 *       403: { description: "Visitante: sem permissão" }
 *       404: { description: A conversa não existe }
 *       409: { description: A visita já terminou }
 */
router.get("/conversas/:id", requireAuth, obterConversa);
router.post("/conversas/:id", requireAuth, validate(mensagemSchema), responder);

/**
 * @swagger
 * /api/mensagens/conversas/{id}/lidas:
 *   patch:
 *     summary: Marcar uma conversa como lida pela equipa
 *     tags: [Mensagens]
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: Id da visita (o _id da lista de conversas)
 *     responses:
 *       200: { description: Mensagens marcadas como lidas }
 *       401: { description: Sem sessão }
 *       403: { description: "Visitante: sem permissão" }
 *       404: { description: A conversa não existe }
 */
router.patch("/conversas/:id/lidas", requireAuth, marcarConversaLida);

export default router;