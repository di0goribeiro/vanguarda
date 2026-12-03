import mongoose, { Schema } from "mongoose";

// Dados do museu (existe um só documento nesta coleção)
export interface IMuseu {
  nome: string;
  descricao: string;
  contactos: {
    email?: string;
    telefone?: string;
    morada?: string;
  };
  horario?: string;
  imagem: {
    url?: string;
    creditos?: string;
  };
}

const museuSchema = new Schema<IMuseu>(
  {
    nome: {
      type: String,
      required: [true, "O nome é obrigatório"],
      trim: true,
      maxlength: [100, "O nome pode ter no máximo 100 caracteres"],
    },
    descricao: {
      type: String,
      required: [true, "A descrição é obrigatória"],
      trim: true,
      maxlength: [2000, "A descrição pode ter no máximo 2000 caracteres"],
    },
    contactos: {
      email: { type: String, trim: true, lowercase: true },
      telefone: { type: String, trim: true },
      morada: { type: String, trim: true },
    },
    horario: { type: String, trim: true },
    imagem: {
      url: { type: String, trim: true },
      creditos: { type: String, trim: true },
    },
  },
  { timestamps: true }
);

// Tira o __v das respostas
museuSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

export default mongoose.model<IMuseu>("Museu", museuSchema);