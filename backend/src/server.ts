import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.ts";

// No Render, a porta vem de process.env.PORT (Aula 11)
const PORT = Number(process.env.PORT) || 3000;

await connectDB();

// 0.0.0.0: aceita ligações de fora do contentor (exigido pelo Render)
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Servidor na porta ${PORT}`);
});