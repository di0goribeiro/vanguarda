import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.ts";

const PORT = process.env.PORT || 3000;

await connectDB();

app.listen(PORT, () => {
  console.log(`Servidor em http://localhost:${PORT}`);
});