import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import { CHAVE_CARRINHO } from "../src/contexts/CartProvider";
import AppRoutes from "../src/routes/AppRoutes";
import type { ItemCarrinho } from "../src/types/carrinho";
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

const POSTAIS: Produto = { ...ESPADA, _id: "p2", nome: "Pack de 6 postais", categoria: "postais", preco: 6.5 };

const ENCOMENDA = {
  _id: "6763c0f1a2b3c4d5e6f71101",
  nome: "Ana Silva",
  email: "ana@example.com",
  itens: [
    { produto: "p1", nome: "Mini espada longa", precoUnit: 24.9, qtd: 1 },
    { produto: "p2", nome: "Pack de 6 postais", precoUnit: 6.5, qtd: 2 },
  ],
  total: 37.9,
  estado: "pendente",
  criadaEm: "2026-12-22T20:00:00.000Z",
};

interface Pedido {
  metodo: string;
  url: string;
  corpo: unknown;
}

let pedidos: Pedido[];

// API falsa. "encomenda" é a resposta de POST /api/encomendas.
function apiFalsa(encomenda: { status: number; corpo: object }, visitaIniciada = false) {
  let iniciada = visitaIniciada;
  pedidos = [];
  const json = (status: number, corpo: object) => new Response(JSON.stringify(corpo), { status });

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, opcoes?: RequestInit) => {
      const metodo = opcoes?.method ?? "GET";
      pedidos.push({ metodo, url, corpo: opcoes?.body ? JSON.parse(String(opcoes.body)) : undefined });

      if (metodo === "POST" && url === "/api/encomendas") {
        if (encomenda.status === 401) iniciada = false; // a visita expirou
        return json(encomenda.status, encomenda.corpo);
      }
      if (metodo === "POST" && url === "/api/sessoes") {
        iniciada = true;
        return json(201, {});
      }
      if (!iniciada) return json(401, { erro: "Visita não iniciada ou expirada. Inicia a visita." });
        return json(200, { sessao: { _id: "v1" }, visitas: [], respostas: [], pontuacao: 0, progresso: [], distincoes: [], satisfacao: null });
    }),
  );
}

const posts = () => pedidos.filter((p) => p.metodo === "POST").map((p) => p.url);

function guardarCarrinho(itens: ItemCarrinho[]) {
  localStorage.setItem(CHAVE_CARRINHO, JSON.stringify({ data: Date.now(), itens }));
}

function abrir() {
  render(
    <MemoryRouter initialEntries={["/guia/checkout"]}>
      <AuthContext value={sessaoFalsa(null)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

function preencherEEnviar() {
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana Silva" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ana@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Criar encomenda" }));
}

beforeEach(() => {
  localStorage.clear();
  guardarCarrinho([
    { produto: ESPADA, quantidade: 1 },
    { produto: POSTAIS, quantidade: 2 },
  ]);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Checkout (T51)", () => {
  it("carrinho vazio: avisa e tem link para a loja", () => {
    localStorage.clear();
    apiFalsa({ status: 201, corpo: {} });
    abrir();

    expect(screen.getByText("O carrinho está vazio.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Criar encomenda" })).not.toBeInTheDocument();
  });

  it("mostra os produtos, as quantidades e o total do carrinho", () => {
    apiFalsa({ status: 201, corpo: {} });
    abrir();

    const resumo = screen.getByRole("region", { name: "Resumo da compra" });
    expect(resumo).toHaveTextContent("1 × Mini espada longa");
    expect(resumo).toHaveTextContent("2 × Pack de 6 postais");
    expect(within(resumo).getByText("37,90 €")).toBeInTheDocument();
  });

  it("envia nome, email, ids e quantidades, sem preços, e mostra a encomenda pendente", async () => {
    apiFalsa({ status: 201, corpo: { encomenda: ENCOMENDA } });
    abrir();
    preencherEEnviar();

    expect(await screen.findByText("Encomenda n.º F71101 criada")).toBeInTheDocument();
    expect(screen.getByText("Pendente de pagamento")).toBeInTheDocument();
    expect(screen.getByText("37,90 €")).toBeInTheDocument();
    expect(screen.queryByText(/O preço de um produto mudou/)).not.toBeInTheDocument();

    expect(pedidos.find((p) => p.url === "/api/encomendas")?.corpo).toEqual({
      nome: "Ana Silva",
      email: "ana@example.com",
      itens: [
        { produto: "p1", qtd: 1 },
        { produto: "p2", qtd: 2 },
      ],
    });
  });

  it("sem visita iniciada, inicia-a antes de encomendar", async () => {
    apiFalsa({ status: 201, corpo: { encomenda: ENCOMENDA } });
    abrir();
    preencherEEnviar();

    await screen.findByText("Encomenda n.º F71101 criada");
    expect(posts()).toEqual(["/api/sessoes", "/api/encomendas"]);
  });

  it("se o preço mudou, mostra o total da API e avisa", async () => {
    apiFalsa({ status: 201, corpo: { encomenda: { ...ENCOMENDA, total: 42.9 } } });
    abrir();
    preencherEEnviar();

    expect(await screen.findByText(/O preço de um produto mudou/)).toBeInTheDocument();
    expect(screen.getByText("42,90 €")).toBeInTheDocument();
  });

  it("sem stock: mostra o erro na linha do produto e mantém o formulário", async () => {
    const mensagem = 'Só há 1 unidade de "Pack de 6 postais" em stock. Ajusta a quantidade.';
    apiFalsa({
      status: 409,
      corpo: {
        erro: "Há produtos que não podem ser encomendados. Corrige o carrinho.",
        erros: [{ campo: "itens.1", mensagem }],
      },
    });
    abrir();
    preencherEEnviar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Corrige o carrinho.");
    const [espada, postais] = within(screen.getByRole("region", { name: "Resumo da compra" })).getAllByRole("listitem");
    expect(postais).toHaveTextContent(mensagem);
    expect(espada).not.toHaveTextContent("Só há");
    expect(screen.getByLabelText("Nome")).toHaveValue("Ana Silva");
  });

  it("email inválido: o erro aparece no campo", async () => {
    apiFalsa({
      status: 400,
      corpo: { erro: "Dados inválidos.", erros: [{ campo: "email", mensagem: "Email inválido." }] },
    });
    abrir();
    preencherEEnviar();

    expect(await screen.findByText("Email inválido.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("se a visita expirou, a tentativa seguinte inicia outra", async () => {
    apiFalsa({ status: 401, corpo: { erro: "Visita não iniciada ou expirada. Inicia a visita." } }, true);
    abrir();
    // Espera que a visita esteja carregada (o último pedido é o da satisfação)
    await vi.waitFor(() => expect(pedidos.some((p) => p.url === "/api/satisfacao/minha")).toBe(true));
    await screen.findByRole("button", { name: "Criar encomenda" });
    preencherEEnviar();
    await screen.findByRole("alert");
    await vi.waitFor(() => expect(pedidos.at(-1)?.url).toBe("/api/sessoes/atual"));

    fireEvent.click(screen.getByRole("button", { name: "Criar encomenda" }));
    await vi.waitFor(() => expect(posts()).toContain("/api/sessoes"));
  });
});