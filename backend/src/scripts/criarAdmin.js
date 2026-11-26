import mongoose from "mongoose";
import User from "../models/User.js";

await mongoose.connect(process.env.MONGODB_URI);

const existe = await User.findOne({ email: process.env.ADMIN_EMAIL });

if (existe) {
  console.log("Este utilizador já existe.");
} else {
  const user = await User.create({
    username: process.env.ADMIN_USERNAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    perfil: "admin",
    estado: "ativo",
  });
  console.log("Utilizador criado:", user.toJSON());
}

await mongoose.disconnect();