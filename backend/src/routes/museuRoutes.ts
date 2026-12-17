import { Router } from "express";
import { obter, atualizar } from "../controllers/museuController.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { museuSchema } from "../validators/museuSchemas.js";

const router = Router();

/**
 * @swagger
 * /api/museu:
 *   get:
 *     summary: Dados do museu (público)
 *     tags: [Museu]
 *     responses:
 *       200:
 *         description: Dados do museu
 *       404:
 *         description: Museu ainda não configurado
 *         content:
 *           application/json:
 *             example:
 *               erro: Os dados do museu ainda não foram configurados.
 *   put:
 *     summary: Editar os dados do museu (só Administrador)
 *     tags: [Museu]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, descricao]
 *             properties:
 *               nome: { type: string, maxLength: 100, example: Vanguarda · Museu das Armas Antigas }
 *               descricao: { type: string, maxLength: 2000, example: Armas e armaduras da Idade Média à pólvora. }
 *               contactos:
 *                 type: object
 *                 properties:
 *                   email: { type: string, example: geral@vanguarda.pt }
 *                   telefone: { type: string, example: "+351 220 000 000" }
 *                   morada: { type: string, example: Rua do Arsenal 1, Porto }
 *               horario: { type: string, example: Terça a domingo, 10h às 18h }
 *               imagem:
 *                 type: object
 *                 properties:
 *                   url: { type: string, example: /uploads/museu.jpg }
 *                   creditos: { type: string, example: Foto de Ana Silva, description: Fonte e licença. Obrigatório quando há imagem (RNF14). } 
 *     responses:
 *       200:
 *         description: Dados guardados
 *       400:
 *         description: Dados inválidos
 *         content:
 *           application/json:
 *             example:
 *               erro: Dados inválidos.
 *               erros: [{ campo: nome, mensagem: O nome tem de ter pelo menos 2 letras. }]
 *       401:
 *         description: Sem sessão
 *       403:
 *         description: Sem permissão (Utilizador ou Gestor)
 *         content:
 *           application/json:
 *             example:
 *               erro: Não tens permissão para esta operação.
 */
router.get("/", obter);
router.put("/", requireAuth, requireRole("admin"), validate(museuSchema), atualizar);

export default router;