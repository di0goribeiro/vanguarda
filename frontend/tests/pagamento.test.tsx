import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import { CHAVE_CARRINHO } from "../src/contexts/CartProvider";
import AppRoutes from "../src/routes/AppRoutes";
import type { Encomenda } from "../src/types/encomenda";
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

const ENCOMENDA: Encomenda = {
  _id: "6763c0f1a2b3c4d5e6f71101",
  nome: "Ana Silva",
  email: "ana@example.com",
  itens: [{ produto: "p1", nome: "Mini espada longa", precoUnit: 24.9, qtd: 2 }],
  total: 49.8,
  estado: "pendente",
  pagamento: { simulado: true },
  criadaEm: "2026-12-22T20:00:00.000Z",
};

const PAGA: Encomenda = { ...ENCOMENDA, estado: "confirmada", pagamento: { metodo: "mbway", simulado: true } };

let pagamentos: { url: string; corpo: unknown }[];

// API falsa. "pagamento" é a resposta de POST /api/encomendas/:id/pagamento.
function apiFalsa(pagamento: { status: number; corpo: object }) {
  pagamentos = [];
  const json = (status: number, corpo: object) => new Response(JSON.stringify(corpo), { status });

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, opcoes?: RequestInit) => {
      if (url.endsWith("/pagamento")) {
        pagamentos.push({ url, corpo: JSON.parse(String(opcoes?.body)) });
        return json(pagamento.status, pagamento.corpo);
      }
      if (url === "/api/encomendas") return json(201, { encomenda: ENCOMENDA });
      return json(200, { visitas: [], respostas: [], pontuacao: 0, progresso: [], distincoes: [], satisfacao: null });
    }),
  );
}

// Abre o checkout, preenche os dados e chega ao passo do pagamento
async function irAteAoPagamento() {
  render(
    <MemoryRouter initialEntries={["/guia/checkout"]}>
      <AuthContext value={sessaoFalsa(null)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana Silva" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ana@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Criar encomenda" }));
  await screen.findByRole("button", { name: "Pagar e confirmar" });
}

const pagar = () => fireEvent.click(screen.getByRole("button", { name: "Pagar e confirmar" }));
const itensGuardados = () => JSON.parse(localStorage.getItem(CHAVE_CARRINHO) ?? "null").itens;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(
    CHAVE_CARRINHO,
    JSON.stringify({ data: Date.now(), itens: [{ produto: ESPADA, quantidade: 2 }] }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Pagamento simulado (T52)", () => {
  it("mostra os dois métodos, com o cartão escolhido, e avisa que nada é cobrado", async () => {
    apiFalsa({ status: 200, corpo: { encomenda: PAGA } });
    await irAteAoPagamento();

    expect(screen.getByLabelText("Cartão (simulação)")).toBeChecked();
    expect(screen.getByLabelText("MB Way (simulação)")).not.toBeChecked();
    expect(screen.getByText(/Nenhum valor é cobrado/)).toBeInTheDocument();
    expect(itensGuardados()).toHaveLength(1); // o carrinho só é esvaziado ao pagar
  });

  it("paga com o método escolhido, mostra a confirmação e esvazia o carrinho", async () => {
    apiFalsa({ status: 200, corpo: { encomenda: PAGA } });
    await irAteAoPagamento();
    fireEvent.click(screen.getByLabelText("MB Way (simulação)"));
    fireEvent.change(screen.getByLabelText("Telemóvel"), { target: { value: "912 345 678" } });
    pagar();

    expect(await screen.findByText("Encomenda n.º F71101 confirmada")).toBeInTheDocument();
    expect(screen.getByText("MB Way (simulação)")).toBeInTheDocument();
    expect(screen.getByText("49,80 €")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pagar e confirmar" })).not.toBeInTheDocument();
    expect(pagamentos).toEqual([
      { url: `/api/encomendas/${ENCOMENDA._id}/pagamento`, corpo: { metodo: "mbway", telemovel: "912 345 678" } },
    ]);
    expect(itensGuardados()).toEqual([]);
  });

  it("o telemóvel só aparece no MB Way e não é enviado com o cartão", async () => {
    apiFalsa({ status: 200, corpo: { encomenda: PAGA } });
    await irAteAoPagamento();
    expect(screen.queryByLabelText("Telemóvel")).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("MB Way (simulação)"));
    fireEvent.change(screen.getByLabelText("Telemóvel"), { target: { value: "912345678" } });
    fireEvent.click(screen.getByLabelText("Cartão (simulação)"));
    expect(screen.queryByLabelText("Telemóvel")).not.toBeInTheDocument();
    pagar();

    await screen.findByText("Encomenda n.º F71101 confirmada");
    expect(pagamentos[0].corpo).toEqual({ metodo: "cartao" });
  });

  it("telemóvel inválido: o erro aparece no campo e o carrinho fica como estava", async () => {
    const mensagem = "Indica um telemóvel português: 9 algarismos, começado por 91, 92, 93 ou 96.";
    apiFalsa({
      status: 400,
      corpo: { erro: "Dados inválidos.", erros: [{ campo: "telemovel", mensagem }] },
    });
    await irAteAoPagamento();
    fireEvent.click(screen.getByLabelText("MB Way (simulação)"));
    fireEvent.change(screen.getByLabelText("Telemóvel"), { target: { value: "123" } });
    pagar();

    expect(await screen.findByText(mensagem)).toBeInTheDocument();
    expect(screen.getByLabelText("Telemóvel")).toHaveAttribute("aria-invalid", "true");
    expect(itensGuardados()).toHaveLength(1);
  });

  it("sem stock: mostra o erro no produto e o carrinho fica como estava", async () => {
    const mensagem = 'Só há 1 unidade de "Mini espada longa" em stock. Ajusta a quantidade.';
    apiFalsa({
      status: 409,
      corpo: {
        erro: "O stock mudou entretanto. Nada foi pago: corrige o carrinho.",
        erros: [{ campo: "itens.0", mensagem }],
      },
    });
    await irAteAoPagamento();
    pagar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Nada foi pago");
    const encomenda = screen.getByRole("region", { name: "Encomenda" });
    expect(within(encomenda).getByRole("listitem")).toHaveTextContent(mensagem);
    expect(screen.getByText("Pendente de pagamento")).toBeInTheDocument();
    expect(itensGuardados()).toHaveLength(1);
  });

  it("enquanto paga, o botão fica bloqueado (não se paga duas vezes)", async () => {
    apiFalsa({ status: 200, corpo: { encomenda: PAGA } });
    await irAteAoPagamento();
    pagar();

    expect(screen.getByRole("button", { name: "A pagar…" })).toBeDisabled();
    await screen.findByText("Encomenda n.º F71101 confirmada");
    expect(pagamentos).toHaveLength(1);
  });
});