import mongoose from "mongoose";
import config from "./config.js";

// Liga à base de dados. Se falhar, o servidor para.
const connectDB = async (): Promise<void> => {
  try {
    await mongoose.connect(config.db);
    console.log("Ligação à Base de Dados feita!");
  } catch (err) {
    console.error("Erro ao ligar à Base de Dados:", err);
    process.exit(1);
  }
};

export default connectDB;