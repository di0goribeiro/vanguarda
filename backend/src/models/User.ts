import mongoose, { Schema, Model } from "mongoose";
import bcrypt from "bcryptjs";
import config from "../config/config.js";

// Campos do utilizador
export interface IUser {
  nome: string;
  username: string;
  email: string;
  password: string;
  perfil: "utilizador" | "gestor" | "admin";
  estado: "pendente" | "ativa" | "desativada";
  tokenVersion: number;
}

// Métodos do utilizador
interface IUserMethods {
  compararPassword(password: string): Promise<boolean>;
}

type UserModel = Model<IUser, object, IUserMethods>;

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    nome: {
      type: String,
      required: [true, "O nome é obrigatório"],
      trim: true,
    },
    username: {
      type: String,
      required: [true, "O username é obrigatório"],
      unique: true,
      trim: true,
      minlength: [3, "O username tem de ter pelo menos 3 caracteres"],
    },
    email: {
      type: String,
      required: [true, "O email é obrigatório"],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Email inválido"],
    },
    password: {
      type: String,
      required: [true, "A password é obrigatória"],
      minlength: [8, "A password tem de ter pelo menos 8 caracteres"],
      select: false,
    },
    perfil: {
      type: String,
      enum: ["utilizador", "gestor", "admin"],
      default: "utilizador",
    },
    estado: {
      type: String,
      enum: ["pendente", "ativa", "desativada"],
      default: "pendente",
    },
    tokenVersion: {
      type: Number,
      default: 0,
      select: false,
    },
  },
  { timestamps: true }
);

// Faz o hash da password antes de guardar
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, config.saltRounds);
});

// Compara a password do login com o hash
userSchema.methods.compararPassword = function (password: string) {
  return bcrypt.compare(password, this.password);
};

// Tira os dados sensíveis de qualquer resposta em JSON
userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.password;
    delete dados.tokenVersion;
    delete dados.__v;
    return dados;
  },
});

export default mongoose.model<IUser, UserModel>("User", userSchema);