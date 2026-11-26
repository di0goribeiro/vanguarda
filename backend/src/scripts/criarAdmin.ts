import mongoose from "mongoose";
import config from "../config/config.js";
import User from "../models/User.js";

const { ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!ADMIN_USERNAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("Faltam ADMIN_USERNAME, ADMIN_EMAIL ou ADMIN_PASSWORD no .env");
  process.exit(1);
}

await mongoose.connect(config.db);

const existe = await User.findOne({ email: ADMIN_EMAIL });

if (existe) {
  console.log("Este utilizador já existe.");
} else {
  const user = await User.create({
    nome: "Administrador",
    username: ADMIN_USERNAME,
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    perfil: "admin",
    estado: "ativa",
  });
  console.log("Utilizador criado:", user.toJSON());
}

await mongoose.disconnect();