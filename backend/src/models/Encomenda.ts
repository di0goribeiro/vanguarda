import mongoose, { Schema, Types } from "mongoose";

// Fluxo: pendente (falta pagar) → confirmada → pronta (para levantar) → entregue
export const ESTADOS_ENCOMENDA = ["pendente", "confirmada", "pronta", "entregue"] as const;
export const METODOS_PAGAMENTO = ["cartao", "mbway"] as const;

// Uma linha da encomenda. O nome e o preço são copiados do produto no momento da compra:
// se o produto mudar ou for removido, a encomenda não muda.
export interface IItemEncomenda {
  produto: Types.ObjectId;
  nome: string;
  precoUnit: number; // em euros, lido da BD
  qtd: number;
}

export interface IEncomenda {
  sessao: Types.ObjectId;
  nome: string;
  email: string;
  itens: IItemEncomenda[];
  total: number;
  estado: (typeof ESTADOS_ENCOMENDA)[number];
  pagamento: { metodo?: (typeof METODOS_PAGAMENTO)[number]; simulado: boolean };
  criadaEm: Date;
}

const itemSchema = new Schema<IItemEncomenda>(
  {
    produto: { type: Schema.Types.ObjectId, ref: "Produto", required: true },
    nome: { type: String, required: true },
    precoUnit: { type: Number, required: true, min: 0 },
    qtd: { type: Number, required: true, min: 1, validate: Number.isInteger },
  },
  { _id: false }
);

const encomendaSchema = new Schema<IEncomenda>({
  sessao: { type: Schema.Types.ObjectId, ref: "Sessao", required: true },
  nome: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, maxlength: 254 },
  itens: { type: [itemSchema], required: true },
  total: { type: Number, required: true, min: 0 },
  estado: { type: String, enum: ESTADOS_ENCOMENDA, default: "pendente" },
  pagamento: {
    metodo: { type: String, enum: METODOS_PAGAMENTO }, // escolhido ao pagar (T52)
    simulado: { type: Boolean, default: true }, // nunca é cobrado nada
  },
  criadaEm: { type: Date, default: Date.now },
});

// Encontrar depressa as encomendas de uma visita
encomendaSchema.index({ sessao: 1 });

encomendaSchema.set("toJSON", {
  transform: (_doc, ret) => {
    const dados = ret as unknown as Record<string, unknown>;
    delete dados.__v;
    return dados;
  },
});

// 3.º argumento: nome da coleção igual ao modelo de dados
export default mongoose.model<IEncomenda>("Encomenda", encomendaSchema, "encomendas");