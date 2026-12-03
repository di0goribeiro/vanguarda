import mongoose, { Schema } from "mongoose";

export interface ISala {
  nome: string;
  descricao: string;
  piso: number;
  imagem: {
    url?: string;
    creditos?: string;
  };
  publicado: boolean;
}

const salaSchema = new Schema<ISala>(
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
    // 0 = rés-do-chão, -1 = cave, 1 = 1.º piso...
    piso: {
      type: Number,
      required: [true, "O piso é obrigatório"],
      min: [-2, "O piso mínimo é -2"],
      max: [10, "O piso máximo é 10"],
    },
    imagem: {
      url: { type: String, trim: true },
      creditos: { type: String, trim: true },
    },
    // Novas salas começam em rascunho (o visitante não as vê)
    publicado: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Tira o __v das respostas
salaSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

export default mongoose.model<ISala>("Sala", salaSchema);