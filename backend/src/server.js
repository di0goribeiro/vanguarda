import 'dotenv/config';
import app from './app.js';
import connectDB from './config/db.js';

// Inicializa a base de dados
connectDB();

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Servidor em http://localhost:${PORT}`);
});