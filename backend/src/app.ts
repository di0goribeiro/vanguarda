import express from "express";
import cors from "cors";
import helmet from "helmet";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";
import swaggerUi from "swagger-ui-express";
import config from "./config/config.js";
import specs from "./config/swagger.js";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import meRoutes from "./routes/meRoutes.js";
import museuRoutes from "./routes/museuRoutes.js";
import salaRoutes from "./routes/salaRoutes.js";
import pontoRoutes from "./routes/pontoRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import percursoRoutes from "./routes/percursoRoutes.js";
import sessaoRoutes from "./routes/sessaoRoutes.js"; 
import visitaRoutes from "./routes/visitaRoutes.js";
import desafioRoutes from "./routes/desafioRoutes.js";
import respostaRoutes from "./routes/respostaRoutes.js";
import distincaoRoutes from "./routes/distincaoRoutes.js";
import satisfacaoRoutes from "./routes/satisfacaoRoutes.js";
import produtoRoutes from "./routes/produtoRoutes.js";
import encomendaRoutes from "./routes/encomendaRoutes.js";
import mensagemRoutes from "./routes/mensagemRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import { obter as obterFicheiro } from "./controllers/uploadController.js";

const app = express();

// Em produção há proxies à frente da API (Vercel e Render).
// Sem isto, o req.ip seria o do proxy e o limite de logins apanhava todos ao mesmo tempo.
app.set("trust proxy", config.trustProxy);

app.use(helmet());
app.use(cors({ origin: config.frontendUrl, credentials: true })) // Só o nosso frontend pode chamar API.
app.use(express.json());
app.use(cookieParser());
// As respostas da API nunca ficam em cache (nem no browser, nem na Vercel)
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(specs));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/me", meRoutes);
app.use("/api/museu", museuRoutes);
app.use("/api/salas", salaRoutes);
app.use("/api/pontos", pontoRoutes);
app.use("/api/percursos", percursoRoutes);
app.use("/api/sessoes", sessaoRoutes);
app.use("/api/visitas", visitaRoutes); 
app.use("/api/desafios", desafioRoutes);
app.use("/api/respostas", respostaRoutes);
app.use("/api/distincoes", distincaoRoutes);
app.use("/api/satisfacao", satisfacaoRoutes);
app.use("/api/produtos", produtoRoutes);
app.use("/api/encomendas", encomendaRoutes);
app.use("/api/mensagens", mensagemRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/uploads", uploadRoutes);

/**
 * @swagger
 * /uploads/{nome}:
 *   get:
 *     summary: Ver uma imagem ou descarregar um PDF enviado
 *     tags: [Uploads]
 *     parameters:
 *       - in: path
 *         name: nome
 *         required: true
 *         schema: { type: string, example: 3f2b9c1e-8a4d-4c5e-9b7a-1d2e3f4a5b6c.jpg }
 *     responses:
 *       200: { description: O ficheiro }
 *       404: { description: Ficheiro não encontrado }
 */
app.get("/uploads/:nome", obterFicheiro);


//Rotas
/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Verifica se a API está a funcionar
 *     responses:
 *       200:
 *         description: API ok
 */

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

//Tratamento de Erros
app.use(notFound);
app.use(errorHandler);


export default app