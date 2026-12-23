import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import Encomenda from "../models/Encomenda.js";
import type { IItemEncomenda } from "../models/Encomenda.js";
import Produto from "../models/Produto.js";
import type { IProduto } from "../models/Produto.js";
import type { DadosEncomenda, DadosPagamento } from "../validators/encomendaSchemas.js";

// Soma em cêntimos, porque em JavaScript 0.1 + 0.2 dá 0.30000000000000004
function calcularTotal(itens: IItemEncomenda[]) {
  const centimos = itens.reduce((soma, item) => soma + Math.round(item.precoUnit * 100) * item.qtd, 0);
  return centimos / 100;
}

interface ErroItem {
  campo: string; // a linha da encomenda, ex.: "itens.0"
  mensagem: string;
}

// Diz porque é que um produto não pode ser vendido, ou null se estiver tudo bem.
// Sem produto = removido ou em rascunho: a mensagem é a mesma, para não dizer que o rascunho existe.
function problemaDoProduto(produto: IProduto | null | undefined, qtd: number): string | null {
  if (!produto) return "Este produto já não está à venda. Remove-o do carrinho.";
  if (produto.stock === 0) return `"${produto.nome}" está esgotado. Remove-o do carrinho.`;
  if (qtd > produto.stock) {
    const unidades = produto.stock === 1 ? "1 unidade" : `${produto.stock} unidades`;
    return `Só há ${unidades} de "${produto.nome}" em stock. Ajusta a quantidade.`;
  }
  return null;
}

// Lançado durante o pagamento quando falta stock: faz a transação ser anulada
class ErroStock extends Error {
  erros: ErroItem[];

  constructor(erros: ErroItem[]) {
    super("Stock insuficiente");
    this.erros = erros;
  }
}

// POST /api/encomendas (visitante). Fica pendente até ao pagamento e ainda não desconta stock.
export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessao = req.sessao?.id;
    const { nome, email, itens: pedidos } = req.body as DadosEncomenda;

    // Nome, preço e stock vêm sempre da BD, nunca do pedido
    const ids = pedidos.map((pedido) => pedido.produto);
    const produtos = await Produto.find({ _id: { $in: ids }, publicado: true });

    const itens: IItemEncomenda[] = [];
    const erros: ErroItem[] = [];

    pedidos.forEach((pedido, i) => {
      const produto = produtos.find((p) => p.id === pedido.produto.toLowerCase());
      const problema = problemaDoProduto(produto, pedido.qtd);

      if (problema) {
        erros.push({ campo: `itens.${i}`, mensagem: problema });
      } else if (produto) {
        itens.push({ produto: produto._id, nome: produto.nome, precoUnit: produto.preco, qtd: pedido.qtd });
      }
    });

    if (erros.length > 0) {
      res.status(409).json({ erro: "Há produtos que não podem ser encomendados. Corrige o carrinho.", erros });
      return;
    }

    // Se o visitante voltou ao carrinho e mudou alguma coisa, a encomenda por pagar anterior já não serve
    await Encomenda.deleteMany({ sessao, estado: "pendente" });

    const encomenda = await Encomenda.create({ sessao, nome, email, itens, total: calcularTotal(itens) });
    res.status(201).json({ mensagem: "Encomenda criada. Falta o pagamento.", encomenda });
  } catch (err) {
    next(err);
  }
}

// POST /api/encomendas/:id/pagamento (visitante). Pagamento simulado: não é cobrado nada.
export async function pagar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = req.params.id;
    const sessao = req.sessao?.id;

    // O telemóvel do MB Way já foi validado na rota. Não é guardado, porque o pagamento é simulado.
    const { metodo } = req.body as DadosPagamento;

    if (!mongoose.isValidObjectId(id)) {
      res.status(404).json({ erro: "Encomenda não encontrada." });
      return;
    }

    // Transação: ou fica tudo guardado (estado e stock de todos os produtos) ou nada.
    // Se dois pagamentos mexerem no mesmo produto ao mesmo tempo, o MongoDB recusa um deles
    // e o Mongoose repete-o do início, já com o stock atualizado.
    // O { session } junta cada operação à transação.
    const encomenda = await mongoose.connection.transaction(async (session) => {
      // 1. Marca como confirmada, só se for desta visita e ainda estiver por pagar
      const confirmada = await Encomenda.findOneAndUpdate(
        { _id: id, sessao, estado: "pendente" },
        { estado: "confirmada", "pagamento.metodo": metodo },
        { session, returnDocument: "after" }
      );

      // Não existe (null) ou já estava paga: devolve-a como está, sem descontar outra vez
      if (!confirmada) return Encomenda.findOne({ _id: id, sessao }, null, { session });

      // 2. Desconta o stock de cada produto, só se ainda chegar
      const erros: ErroItem[] = [];
      for (const [i, item] of confirmada.itens.entries()) {
        const resultado = await Produto.updateOne(
          { _id: item.produto, publicado: true, stock: { $gte: item.qtd } },
          { $inc: { stock: -item.qtd } },
          { session }
        );

        if (resultado.modifiedCount === 0) {
          const produto = await Produto.findOne({ _id: item.produto, publicado: true }, null, { session });
          erros.push({ campo: `itens.${i}`, mensagem: problemaDoProduto(produto, item.qtd) ?? "Sem stock." });
        }
      }

      // 3. Faltou algum: o erro anula tudo, e a encomenda volta a pendente
      if (erros.length > 0) throw new ErroStock(erros);
      return confirmada;
    });

    if (!encomenda) {
      res.status(404).json({ erro: "Encomenda não encontrada." });
      return;
    }
    res.json({ mensagem: "Pagamento simulado aceite. Encomenda confirmada.", encomenda });
  } catch (err) {
    if (err instanceof ErroStock) {
      res.status(409).json({ erro: "O stock mudou entretanto. Nada foi pago: corrige o carrinho.", erros: err.erros });
      return;
    }
    next(err);
  }
}