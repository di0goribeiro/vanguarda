import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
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
      enum: ["pendente", "ativo", "inativo"],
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
  this.password = await bcrypt.hash(this.password, 10);
});

// Compara a password do login com o hash
userSchema.methods.compararPassword = function (password) {
  return bcrypt.compare(password, this.password);
};

// Tira os dados sensíveis de qualquer resposta em JSON
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.tokenVersion;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("User", userSchema);