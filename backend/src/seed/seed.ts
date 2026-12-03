import mongoose from "mongoose";
import config from "../config/config.js";
import User from "../models/User.js";
import type { IUser } from "../models/User.js";

const { DEMO_PASSWORD, NODE_ENV } = process.env;

// Segurança: nunca criar contas demo em produção
if (NODE_ENV === "production") {
  console.error("O seed não corre em produção.");
  process.exit(1);
}

if (!DEMO_PASSWORD || DEMO_PASSWORD.length < 8) {
  console.error("Falta DEMO_PASSWORD no .env (mínimo 8 caracteres).");
  process.exit(1);
}

// Uma conta por perfil
const contas: Pick<IUser, "nome" | "username" | "email" | "perfil">[] = [
  { nome: "Administrador Demo", 
    username: "admin.demo", 
    email: "admin.demo@example.com", 
    perfil: "admin" 
},
  { nome: "Gestor Demo", 
    username: "gestor.demo", 
    email: "gestor.demo@example.com", 
    perfil: "gestor" 
},
  { nome: "Utilizador Demo", 
    username: "utilizador.demo", 
    email: "utilizador.demo@example.com", 
    perfil: "utilizador" 
},
];

await mongoose.connect(config.db);

try {
  for (const dados of contas) {
    // Se a conta já existe, atualiza-a; senão, cria uma nova
    const user = (await User.findOne({ username: dados.username })) ?? new User();

    user.set({ ...dados, estado: "ativa", password: DEMO_PASSWORD });
    await user.save(); // o pre("save") do modelo faz o hash da password

    console.log(`Conta pronta: ${dados.username} (${dados.perfil})`);
  }
} catch (err) {
  console.error("Erro no seed:", err);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}