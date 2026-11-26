import express from "express";
import cors from "cors";
import helmet from "helmet";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";
import swaggerUi from "swagger-ui-express";
import specs from "./config/swagger.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));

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