import mongoose, { Schema, Types } from "mongoose";

// Categorias das peças (as mesmas do filtro do backoffice)
export const CATEGORIAS = ["armas-brancas", "armas-de-arremesso", "armaduras", "armas-de-fogo", "outras"] as const;

// Modelos de apresentação da página do ponto 
export const MODELOS = ["destaque", "lado-a-lado"] as const;

// Secções da página do ponto. A descrição está sempre visível; as outras podem ser ocultadas.
export const SECCOES = ["descricao", "galeria", "video", "documentos"] as const;

export interface ILayout {
  modelo: (typeof MODELOS)[number];
  seccoes: { tipo: (typeof SECCOES)[number]; visivel: boolean }[]; // a ordem do array é a ordem na página
}

// Layout de um ponto novo: imagem em destaque e todas as secções visíveis, pela ordem normal
export function layoutPorDefeito(): ILayout {
  return {
    modelo: "destaque",
    seccoes: SECCOES.map((tipo) => ({ tipo, visivel: true })),
  };
}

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
  layoutRascunho: ILayout;
  layoutPublicado: ILayout;
}

// Configuração da página do ponto (usada no rascunho e na versão publicada)
const layoutSchema = new Schema<ILayout>(
  {
    modelo: {
      type: String,
      enum: { values: MODELOS, message: "Modelo inválido" },
      required: true,
    },
    seccoes: [
      {
        _id: false,
        tipo: { type: String, enum: { values: SECCOES, message: "Secção inválida" }, required: true },
        visivel: { type: Boolean, required: true },
      },
    ],
  },
  { _id: false }
);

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
    // Layout em edição no backoffice. select:false: não vai nas respostas normais (o visitante nunca o vê).
    layoutRascunho: { type: layoutSchema, default: layoutPorDefeito, select: false },
    // Layout que o guia usa. Só muda quando um Gestor publica o rascunho (RF18).
    layoutPublicado: { type: layoutSchema, default: layoutPorDefeito },
  },
  { timestamps: true }
);

// Pesquisa por texto no título e na descrição.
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