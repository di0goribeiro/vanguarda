import { Router } from "express";
import { marcar, listar, progresso } from "../controllers/visitaController.js";
import { requireVisitante } from "../middlewares/visitante.js";
import { validate } from "../middlewares/validate.js";
import { visitaSchema } from "../validators/visitaSchemas.js";

const router = Router();

// Todas as rotas precisam da visita iniciada (cookie "visita")
router.use(requireVisitante);

/**
 * @swagger
 * /api/visitas:
 *   post:
 *     summary: Marcar um ponto como visto
 *     description: >
 *       Só pontos publicados de salas publicadas. Há um índice único (sessao, ponto):
 *       marcar o mesmo ponto outra vez devolve 200 com a mesma visita e não conta a dobrar.
 *       Se este ponto completar um percurso, "distincoes" traz a distinção acabada de ganhar (senão vem vazio).
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             ponto: 6763c0f1a2b3c4d5e6f70901
 *     responses:
 *       201:
 *         description: Ponto marcado como visto
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Ponto marcado como visto.
 *               visita:
 *                 _id: 6763c0f1a2b3c4d5e6f70a01
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 ponto: 6763c0f1a2b3c4d5e6f70901
 *                 data: 2026-12-21T10:15:00.000Z
 *               distincoes:
 *                 - _id: 6763c0f1a2b3c4d5e6f70e01
 *                   sessao: 6763c0f1a2b3c4d5e6f70812
 *                   percurso: { _id: 6763c0f1a2b3c4d5e6f70b01, nome: Cavaleiros medievais }
 *                   data: 2026-12-22T10:30:00.000Z
 *       200:
 *         description: O ponto já estava marcado (não conta outra vez)
 *         content:
 *           application/json:
 *             example:
 *               mensagem: Este ponto já estava marcado como visto.
 *               visita:
 *                 _id: 6763c0f1a2b3c4d5e6f70a01
 *                 sessao: 6763c0f1a2b3c4d5e6f70812
 *                 ponto: 6763c0f1a2b3c4d5e6f70901
 *                 data: 2026-12-21T10:15:00.000Z
 *               distincoes: []
 *       400:
 *         description: Id do ponto inválido
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: ponto, mensagem: O ponto é inválido. }]
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 *         content:
 *           application/json:
 *             example:
 *               erro: Visita não iniciada ou expirada. Inicia a visita.
 *       404:
 *         description: O ponto não existe ou está em rascunho
 *         content:
 *           application/json:
 *             example:
 *               erro: Ponto não encontrado.
 */
router.post("/", validate(visitaSchema), marcar);

/**
 * @swagger
 * /api/visitas:
 *   get:
 *     summary: Pontos vistos nesta visita
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200:
 *         description: Visitas da sessão, da mais recente para a mais antiga
 *         content:
 *           application/json:
 *             example:
 *               visitas:
 *                 - _id: 6763c0f1a2b3c4d5e6f70a01
 *                   sessao: 6763c0f1a2b3c4d5e6f70812
 *                   ponto:
 *                     _id: 6763c0f1a2b3c4d5e6f70901
 *                     titulo: Espada longa
 *                     publicado: true
 *                     sala: { _id: 6763c0f1a2b3c4d5e6f70701, nome: Idade Média }
 *                   data: 2026-12-21T10:15:00.000Z
 *               total: 1
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 */
router.get("/", listar);

/**
 * @swagger
 * /api/visitas/progresso:
 *   get:
 *     summary: Progresso da visita em cada percurso publicado
 *     description: >
 *       Conta só os pontos que o visitante vê no guia (publicados e de salas publicadas).
 *       Percursos sem pontos visíveis não aparecem. A percentagem é a dos pontos vistos;
 *       "concluido" só é true com todos os pontos vistos e todos os desafios publicados respondidos.
 *     tags: [Visita]
 *     security:
 *       - visitaAuth: []
 *     responses:
 *       200:
 *         description: Progresso por percurso
 *         content:
 *           application/json:
 *             example:
 *               progresso:
 *                 - percurso: 6763c0f1a2b3c4d5e6f70b01
 *                   nome: Cavaleiros medievais
 *                   total: 3
 *                   vistos: 1
 *                   percentagem: 33
 *                   totalDesafios: 2
 *                   desafiosRespondidos: 1
 *                   concluido: false
 *                   pontosVistos: [6763c0f1a2b3c4d5e6f70901]
 *       401:
 *         description: Sem visita iniciada, ou já expirou
 */
router.get("/progresso", progresso);

export default router;