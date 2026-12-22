import mongoose, { Schema } from "mongoose";

// Categorias dos produtos da loja (as mesmas do filtro)
export const CATEGORIAS_PRODUTO = ["replicas", "livros", "postais", "outros"] as const;

export interface IProduto {
  nome: string;
  descricao: string;
  categoria: (typeof CATEGORIAS_PRODUTO)[number];
  imagem: { url?: string; creditos?: string };
  preco: number; // em euros, ex.: 24.9
  stock: number; // unidades disponíveis
  publicado: boolean;
}

const produtoSchema = new Schema<IProduto>(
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
    categoria: {
      type: String,
      required: [true, "A categoria é obrigatória"],
      enum: { values: CATEGORIAS_PRODUTO, message: "Categoria inválida" },
      index: true,
    },
    imagem: {
      url: { type: String, trim: true },
      creditos: { type: String, trim: true },
    },
    preco: {
      type: Number,
      required: [true, "O preço é obrigatório"],
      min: [0, "O preço não pode ser negativo"],
    },
    stock: {
      type: Number,
      required: [true, "O stock é obrigatório"],
      min: [0, "O stock não pode ser negativo"],
      validate: { validator: Number.isInteger, message: "O stock tem de ser um número inteiro" },
    },
    // Novos produtos começam em rascunho (o visitante não os vê)
    publicado: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Pesquisa por texto no nome e na descrição
produtoSchema.index({ nome: "text", descricao: "text" }, { default_language: "portuguese" });

produtoSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<IProduto>("Produto", produtoSchema, "produtos");