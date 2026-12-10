import { Router } from "express";
import { guardar } from "../controllers/uploadController.js";
import { requireAuth } from "../middlewares/auth.js";
import { receberFicheiro } from "../middlewares/upload.js";

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     Envio:
 *       type: object
 *       required: [ficheiro]
 *       properties:
 *         ficheiro: { type: string, format: binary }
 *   responses:
 *     FicheiroGuardado:
 *       description: "Ficheiro guardado. Usa o url no campo imagem.url, galeria ou documentos."
 *       content:
 *         application/json:
 *           example:
 *             url: /uploads/3f2b9c1e-8a4d-4c5e-9b7a-1d2e3f4a5b6c.jpg
 *             tipo: image/jpeg
 *             tamanho: 245760
 *     FicheiroInvalido:
 *       description: "Sem ficheiro, maior que 5 MB ou tipo não permitido (ex.: .exe)"
 *       content:
 *         application/json:
 *           example:
 *             erro: Ficheiro inválido.
 *             erros:
 *               - campo: ficheiro
 *                 mensagem: O ficheiro pode ter no máximo 5 MB.
 *
 * /api/uploads/imagens:
 *   post:
 *     summary: Enviar uma imagem JPG, PNG ou WebP até 5 MB (Utilizador+)
 *     tags: [Uploads]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema: { $ref: "#/components/schemas/Envio" }
 *     responses:
 *       201: { $ref: "#/components/responses/FicheiroGuardado" }
 *       400: { $ref: "#/components/responses/FicheiroInvalido" }
 *       401: { description: Sem sessão }
 *
 * /api/uploads/documentos:
 *   post:
 *     summary: Enviar um documento PDF até 5 MB (Utilizador+)
 *     tags: [Uploads]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema: { $ref: "#/components/schemas/Envio" }
 *     responses:
 *       201: { $ref: "#/components/responses/FicheiroGuardado" }
 *       400: { $ref: "#/components/responses/FicheiroInvalido" }
 *       401: { description: Sem sessão }
 */
router.post("/imagens", requireAuth, receberFicheiro("imagem"), guardar);
router.post("/documentos", requireAuth, receberFicheiro("documento"), guardar);

export default router;