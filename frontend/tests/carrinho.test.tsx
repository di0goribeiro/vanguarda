import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import { CHAVE_CARRINHO } from "../src/contexts/CartProvider";
import AppRoutes from "../src/routes/AppRoutes";
import { totalDoCarrinho, type ItemCarrinho } from "../src/types/carrinho";
import type { Produto } from "../src/types/produto";
import { sessaoFalsa } from "./sessaoFalsa";

const ESPADA: Produto = {
  _id: "p1",
  nome: "Mini espada longa",
  descricao: "Réplica em metal, 30 cm.",
  categoria: "replicas",
  preco: 24.9,
  stock: 10,
  publicado: true,
};

const POSTAIS: Produto = {
  _id: "p2",
  nome: "Pack de 6 postais",
  descricao: "Peças da coleção.",
  categoria: "postais",
  preco: 6.5,
  stock: 2,
  publicado: true,
};

const ELMO: Produto = {
  _id: "p3",
  nome: "Mini elmo",
  descricao: "Réplica em metal, 12 cm.",
  categoria: "replicas",
  preco: 29.9,
  stock: 0,
  publicado: true,
};

const HORA = 60 * 60 * 1000;

// Põe um carrinho no localStorage, como se tivesse sido guardado há "horas" horas
function guardarCarrinho(itens: ItemCarrinho[], horas = 0) {
  localStorage.setItem(CHAVE_CARRINHO, JSON.stringify({ data: Date.now() - horas * HORA, itens }));
}

function resposta(status: number, corpo: object) {
  return new Response(JSON.stringify(corpo), { status });
}

// API falsa com os três produtos
function apiFalsa(produtos = [ESPADA, POSTAIS, ELMO]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const { pathname } = new URL(url, "http://localhost");
      if (pathname === "/api/produtos") {
        return resposta(200, { produtos, total: produtos.length, pagina: 1, limite: 12, totalPaginas: 1 });
      }
      const produto = produtos.find((p) => pathname === `/api/produtos/${p._id}`);
      if (produto) return resposta(200, { produto });
      return resposta(404, { erro: "Não encontrado." });
    }),
  );
}

function abrir(endereco: string) {
  return render(
    <MemoryRouter initialEntries={[endereco]}>
      <AuthContext value={sessaoFalsa(null)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const clicar = (nome: string) => fireEvent.click(screen.getByRole("button", { name: nome }));
const resumo = () => screen.getByRole("region", { name: "Resumo da compra" });

beforeEach(() => {
  localStorage.clear();
  apiFalsa();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Adicionar ao carrinho (T50)", () => {
  it("o + da loja junta o produto e o ícone mostra o número de artigos", async () => {
    abrir("/guia/loja");
    await screen.findByText("Mini espada longa");
    expect(screen.getByRole("link", { name: "Carrinho" })).toBeInTheDocument();

    clicar("Adicionar Mini espada longa ao carrinho");
    expect(screen.getByText("1 no carrinho")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Carrinho, 1 artigo" })).toBeInTheDocument();

    clicar("Adicionar Mini espada longa ao carrinho");
    clicar("Adicionar Pack de 6 postais ao carrinho");
    expect(screen.getByRole("link", { name: "Carrinho, 3 artigos" })).toBeInTheDocument();
  });

  it("na página do produto também dá para adicionar", async () => {
    abrir("/guia/loja/p1");
    await screen.findByRole("heading", { level: 1, name: "Mini espada longa" });

    clicar("Adicionar Mini espada longa ao carrinho");
    expect(screen.getByText("1 no carrinho")).toBeInTheDocument();
  });

  it("um produto esgotado não se pode adicionar", async () => {
    abrir("/guia/loja");
    await screen.findByText("Mini elmo");

    expect(screen.getByRole("button", { name: "Adicionar Mini elmo ao carrinho" })).toBeDisabled();
  });

  it("não deixa adicionar mais do que o stock", async () => {
    abrir("/guia/loja");
    await screen.findByText("Pack de 6 postais");

    clicar("Adicionar Pack de 6 postais ao carrinho");
    clicar("Adicionar Pack de 6 postais ao carrinho");

    expect(screen.getByText("2 no carrinho")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adicionar Pack de 6 postais ao carrinho" })).toBeDisabled();
  });

  it("adicionar outra vez atualiza o preço guardado", async () => {
    guardarCarrinho([{ produto: { ...ESPADA, preco: 20 }, quantidade: 1 }]);
    abrir("/guia/loja/p1");
    await screen.findByRole("heading", { level: 1, name: "Mini espada longa" });

    clicar("Adicionar Mini espada longa ao carrinho");
    fireEvent.click(screen.getByRole("link", { name: "Carrinho, 2 artigos" }));

    expect(await screen.findByText("24,90 € / un.")).toBeInTheDocument();
    expect(within(resumo()).getAllByText("49,80 €")).toHaveLength(2); // subtotal e total
  });
});

describe("Página do carrinho (T50)", () => {
  it("vazio: avisa e tem link para a loja", () => {
    abrir("/guia/carrinho");

    expect(screen.getByText("O carrinho está vazio.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a loja" })).toHaveAttribute("href", "/guia/loja");
  });

  it("mostra o preço, o total de cada linha e o total da compra", () => {
    guardarCarrinho([
      { produto: ESPADA, quantidade: 1 },
      { produto: POSTAIS, quantidade: 2 },
    ]);
    abrir("/guia/carrinho");

    const [espada, postais] = within(screen.getByRole("main")).getAllByRole("listitem");
    expect(espada).toHaveTextContent("24,90 € / un.");
    expect(postais).toHaveTextContent("6,50 € / un.");
    expect(postais).toHaveTextContent("13,00 €");
    expect(resumo()).toHaveTextContent("Subtotal (3 artigos)");
    expect(within(resumo()).getAllByText("37,90 €")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Continuar" })).toHaveAttribute("href", "/guia/checkout");
  });

  it("o total atualiza ao mudar as quantidades (critério de aceitação)", () => {
    guardarCarrinho([{ produto: ESPADA, quantidade: 1 }]);
    abrir("/guia/carrinho");

    clicar("Aumentar quantidade de Mini espada longa");
    expect(within(resumo()).getAllByText("49,80 €")).toHaveLength(2);
    expect(resumo()).toHaveTextContent("Subtotal (2 artigos)");

    clicar("Diminuir quantidade de Mini espada longa");
    expect(within(resumo()).getAllByText("24,90 €")).toHaveLength(2);
  });

  it("a quantidade fica entre 1 e o stock", () => {
    guardarCarrinho([{ produto: POSTAIS, quantidade: 1 }]);
    abrir("/guia/carrinho");

    expect(screen.getByRole("button", { name: "Diminuir quantidade de Pack de 6 postais" })).toBeDisabled();

    clicar("Aumentar quantidade de Pack de 6 postais");
    expect(screen.getByRole("button", { name: "Aumentar quantidade de Pack de 6 postais" })).toBeDisabled();
    expect(screen.getByText("Não há mais unidades em stock.")).toBeInTheDocument();
  });

  it("remover tira o produto e atualiza o total; sem produtos fica vazio", () => {
    guardarCarrinho([
      { produto: ESPADA, quantidade: 1 },
      { produto: POSTAIS, quantidade: 2 },
    ]);
    abrir("/guia/carrinho");

    clicar("Remover Mini espada longa");
    expect(screen.queryByText("Mini espada longa")).not.toBeInTheDocument();
    expect(within(resumo()).getAllByText("13,00 €")).toHaveLength(2);

    clicar("Remover Pack de 6 postais");
    expect(screen.getByText("O carrinho está vazio.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Carrinho" })).toBeInTheDocument();
  });
});

describe("Guardar o carrinho durante a visita (T50)", () => {
  it("continua lá depois de recarregar a página", async () => {
    const { unmount } = abrir("/guia/loja");
    await screen.findByText("Mini espada longa");
    clicar("Adicionar Mini espada longa ao carrinho");
    unmount();

    abrir("/guia/carrinho");
    expect(screen.getByRole("link", { name: "Mini espada longa" })).toBeInTheDocument();
  });

  it("dura 12 horas, como a visita", () => {
    guardarCarrinho([{ produto: ESPADA, quantidade: 1 }], 11);
    const { unmount } = abrir("/guia/carrinho");
    expect(screen.getByRole("link", { name: "Mini espada longa" })).toBeInTheDocument();
    unmount();

    guardarCarrinho([{ produto: ESPADA, quantidade: 1 }], 13);
    abrir("/guia/carrinho");
    expect(screen.getByText("O carrinho está vazio.")).toBeInTheDocument();
  });

  it.each(["isto não é JSON", "null", "[]", '{"itens":5}'])("guardado estragado (%s): começa vazio", (texto) => {
    localStorage.setItem(CHAVE_CARRINHO, texto);
    abrir("/guia/carrinho");
    expect(screen.getByText("O carrinho está vazio.")).toBeInTheDocument();
  });

  it("atualiza quando o carrinho muda noutro separador", () => {
    abrir("/guia/carrinho");
    guardarCarrinho([{ produto: ESPADA, quantidade: 2 }]);
    fireEvent(window, new StorageEvent("storage", { key: CHAVE_CARRINHO }));

    expect(screen.getByRole("link", { name: "Carrinho, 2 artigos" })).toBeInTheDocument();
  });
});

describe("totalDoCarrinho", () => {
  it("soma em cêntimos, sem erros de arredondamento", () => {
    const itens = [
      { produto: { ...ESPADA, preco: 0.1 }, quantidade: 1 },
      { produto: { ...POSTAIS, preco: 0.2 }, quantidade: 1 },
    ];
    expect(totalDoCarrinho(itens)).toBe(0.3);
    expect(totalDoCarrinho([])).toBe(0);
  });
});