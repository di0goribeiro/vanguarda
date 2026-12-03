import mongoose, { Schema, Types } from "mongoose";

// Categorias das peças (as mesmas do filtro do backoffice)
export const CATEGORIAS = ["armas-brancas", "armas-de-arremesso", "armaduras", "armas-de-fogo", "outras"] as const;

export interface IPonto {
  titulo: string;
  descricao: string;
  categoria: (typeof CATEGORIAS)[number];
  sala: Types.ObjectId;
  imagem: { url?: string; creditos?: string };
  galeria: { url: string; creditos?: string }[];
  videoUrl?: string;
  documentos: { nome: string; url: string }[];
  publicado: boolean;
}

const pontoSchema = new Schema<IPonto>(
  {
    titulo: {
      type: String,
      required: [true, "O título é obrigatório"],
      trim: true,
      maxlength: [120, "O título pode ter no máximo 120 caracteres"],
    },
    descricao: {
      type: String,
      required: [true, "A descrição é obrigatória"],
      trim: true,
      maxlength: [5000, "A descrição pode ter no máximo 5000 caracteres"],
    },
    categoria: {
      type: String,
      required: [true, "A categoria é obrigatória"],
      enum: { values: CATEGORIAS, message: "Categoria inválida" },
      index: true,
    },
    // Ligação à sala onde a peça está
    sala: {
      type: Schema.Types.ObjectId,
      ref: "Sala",
      required: [true, "A sala é obrigatória"],
      index: true,
    },
    imagem: {
      url: { type: String, trim: true },
      creditos: { type: String, trim: true },
    },
    // Imagens extra (secção "galeria" do layout)
    galeria: [
      {
        _id: false,
        url: { type: String, required: true, trim: true },
        creditos: { type: String, trim: true },
      },
    ],
    videoUrl: { type: String, trim: true },
    // Anexos PDF
    documentos: [
      {
        _id: false,
        nome: { type: String, required: true, trim: true },
        url: { type: String, required: true, trim: true },
      },
    ],
    // Novos pontos começam em rascunho (o visitante não os vê)
    publicado: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Pesquisa por texto no título e na descrição (usada na T21)
pontoSchema.index({ titulo: "text", descricao: "text" }, { default_language: "portuguese" });

// Tira o __v das respostas
pontoSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

export default mongoose.model<IPonto>("Ponto", pontoSchema);