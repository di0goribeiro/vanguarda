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

const app = express();

app.use(helmet());
app.use(cors({ origin: config.frontendUrl, credentials: true })) // Só o nosso frontend pode chamar API.
app.use(express.json());
app.use(cookieParser());
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(specs));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/me", meRoutes);
app.use("/api/museu", museuRoutes);
app.use("/api/salas", salaRoutes);
app.use("/api/pontos", pontoRoutes);
app.use("/api/percursos", percursoRoutes);
app.use("/api/uploads", uploadRoutes);

// Ficheiros enviados (imagens e PDFs), ex.: GET /uploads/abc.jpg
app.use(
  "/uploads",
  express.static(config.pastaUploads, {
    index: false,
    setHeaders: (res, caminho) => {
      // Deixa o frontend (outro endereço) mostrar as imagens
      res.set("Cross-Origin-Resource-Policy", "cross-origin");
      // PDFs são descarregados, não abertos dentro do nosso site
      if (caminho.endsWith(".pdf")) res.attachment();
    },
  })
);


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