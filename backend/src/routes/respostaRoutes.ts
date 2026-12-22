import { Router } from "express";
import { responder, listar } from "../controllers/respostaController.js";
import { requireVisitante } from "../middlewares/visitante.js";
import { validate } from "../middlewares/validate.js";
import { respostaSchema } from "../validators/respostaSchemas.js";

const router = Router();

// Todas as rotas precisam da visita iniciada (cookie "visita")
router.use(requireVisitante);

/**
 * @swagger
 * /api/respostas:
 *   post:
 *     summary: Responder a um desafio
 *     description: >
 *       A API corrige a resposta (o visitante nunca recebe o indiceCorreto antes de responder).
 *       Só desafios publicados de pontos publicados em salas publicadas.
 *       Há um índice único (sessao, desafio): só a 1.ª resposta conta; responder outra vez dá 409
 *       com a resposta anterior e não soma pontos.
 *       Se a resposta completar um percurso, "distincoes" traz a distinção acabada de ganhar (senão vem vazio).
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [desafio, opcao]
 *             properties:
 *               desafio: { type: string, example: 6763c0f1a2b3c4d5e6f70c01 }
 *               opcao: { type: integer, minimum: 0, maximum: 3, example: 1, description: "Posição da opção escolhida (0 = primeira)" }
 *     responses:
 *       201:
 *         description: Resposta registada
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Certo! Ganhaste 10 pontos.
 *               resposta:
 *                 _id: 6763c0f1a2b3c4d5e6f70d01
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 desafio: 6763c0f1a2b3c4d5e6f70c01
 *                 opcao: 1
 *                 correta: true
 *                 pontos: 10
 *                 data: 2026-12-21T10:20:00.000Z
 *               opcaoCorreta: 1
 *               pontuacao: 30
 *               distincoes:
 *                 - _id: 6763c0f1a2b3c4d5e6f70e01
 *                   sessao: 6763c0f1a2b3c4d5e6f70812
 *                   percurso: { _id: 6763c0f1a2b3c4d5e6f70b01, nome: Cavaleiros medievais }
 *                   data: 2026-12-22T10:30:00.000Z
 *       400:
 *         description: Desafio ou opção inválidos
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: opcao, mensagem: Escolhe uma opção. }]
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 *         content:
 *           application/json:
 *             example:
 *               erro: Visita não iniciada ou expirada. Inicia a visita.
 *       404:
 *         description: O desafio não existe ou está em rascunho
 *         content:
 *           application/json:
 *             example:
 *               erro: Desafio não encontrado.
 *       409:
 *         description: Já respondeu a este desafio (devolve a 1.ª resposta, não soma pontos)
 *         content:
 *           application/json:
 *             example:
 *               erro: Já respondeste a este desafio. Só a primeira resposta conta.
 *               resposta:
 *                 _id: 6763c0f1a2b3c4d5e6f70d01
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 desafio: 6763c0f1a2b3c4d5e6f70c01
 *                 opcao: 1
 *                 correta: true
 *                 pontos: 10
 *                 data: 2026-12-21T10:20:00.000Z
 *               opcaoCorreta: 1
 *               pontuacao: 30
 *               distincoes: []
 *   get:
 *     summary: Desafios respondidos nesta visita e pontuação acumulada
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200:
 *         description: Respostas da sessão, da mais antiga para a mais recente
 *         content:
 *           application/json:
 *             example:
 *               respostas:
 *                 - _id: 6763c0f1a2b3c4d5e6f70d01
 *                   sessao: 6763c0f1a2b3c4d5e6f70812
 *                   desafio:
 *                     _id: 6763c0f1a2b3c4d5e6f70c01
 *                     ponto: { _id: 6763c0f1a2b3c4d5e6f70901, titulo: Espada longa }
 *                     pergunta: Em que período a espada longa foi mais usada?
 *                     opcoes: ["Séculos X a XII", "Séculos XIV a XVI", "Século XVIII"]
 *                     indiceCorreto: 1
 *                     pontuacao: 10
 *                   opcao: 1
 *                   correta: true
 *                   pontos: 10
 *                   data: 2026-12-21T10:20:00.000Z
 *               total: 1
 *               certas: 1
 *               pontuacao: 10
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 */
router.post("/", validate(respostaSchema), responder);
router.get("/", listar);

export default router;