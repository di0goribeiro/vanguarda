import type { Request, Response, NextFunction } from "express";
import Encomenda from "../models/Encomenda.js";
import type { IItemEncomenda } from "../models/Encomenda.js";
import Produto from "../models/Produto.js";
import type { DadosEncomenda } from "../validators/encomendaSchemas.js";

// Soma em cêntimos, porque em JavaScript 0.1 + 0.2 dá 0.30000000000000004
function calcularTotal(itens: IItemEncomenda[]) {
  const centimos = itens.reduce((soma, item) => soma + Math.round(item.precoUnit * 100) * item.qtd, 0);
  return centimos / 100;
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
    const erros: { campo: string; mensagem: string }[] = [];

    pedidos.forEach((pedido, i) => {
      const produto = produtos.find((p) => p.id === pedido.produto.toLowerCase());

      if (!produto) {
        // Removido ou em rascunho: a mensagem é a mesma, para não dizer que o rascunho existe
        erros.push({ campo: `itens.${i}`, mensagem: "Este produto já não está à venda. Remove-o do carrinho." });
      } else if (produto.stock === 0) {
        erros.push({ campo: `itens.${i}`, mensagem: `"${produto.nome}" está esgotado. Remove-o do carrinho.` });
      } else if (pedido.qtd > produto.stock) {
        const unidades = produto.stock === 1 ? "1 unidade" : `${produto.stock} unidades`;
        erros.push({ campo: `itens.${i}`, mensagem: `Só há ${unidades} de "${produto.nome}" em stock. Ajusta a quantidade.` });
      } else {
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