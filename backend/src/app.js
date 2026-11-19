import express from "express";
import cors from "cors";
import helmet from "helmet";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

//Rotas
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

//Tratamento de Erros
app.use(notFound);
app.use(errorHandler);


export default app