import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { quandoSessaoExpirar } from "../src/api/cliente";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Encomenda } from "../src/types/encomenda";
import { sessaoFalsa } from "./sessaoFalsa";

const PRONTA: Encomenda = {
  _id: "6763c0f1a2b3c4d5e6f71101",
  nome: "Ana Silva",
  email: "ana@example.com",
  itens: [
    { produto: "p1", nome: "Mini espada longa", precoUnit: 24.9, qtd: 1 },
    { produto: "p2", nome: "Pack de 6 postais", precoUnit: 6.5, qtd: 2 },
  ],
  total: 37.9,
  estado: "pronta",
  pagamento: { metodo: "cartao", simulado: true },
  criadaEm: "2026-12-23T15:10:00.000Z",
};

const PENDENTE: Encomenda = {
  ...PRONTA,
  _id: "6763c0f1a2b3c4d5e6f71102",
  itens: [PRONTA.itens[0]],
  total: 24.9,
  estado: "pendente",
  pagamento: { simulado: true },
};

const SEM_VISITA = { erro: "Visita não iniciada ou expirada. Inicia a visita." };

// API falsa: "respostas" são as de GET /api/encomendas/minhas, por ordem (a última repete-se)
function apiFalsa(...respostas: { status: number; corpo: object }[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url !== "/api/encomendas/minhas") return new Response(JSON.stringify(SEM_VISITA), { status: 401 });
      const { status, corpo } = respostas.length > 1 ? respostas.shift()! : respostas[0];
      return new Response(JSON.stringify(corpo), { status });
    }),
  );
}

function abrir() {
  render(
    <MemoryRouter initialEntries={["/guia/encomendas"]}>
      <AuthContext value={sessaoFalsa(null)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

// O cartão da encomenda com este número
async function cartao(numero: string) {
  const titulo = await screen.findByRole("heading", { name: `N.º ${numero}` });
  return within(titulo.closest("li")!);
}

afterEach(() => {
  vi.unstubAllGlobals();
  quandoSessaoExpirar(null);
});

describe("As minhas encomendas (T54)", () => {
  it("mostra o número, os artigos, o total e o estado", async () => {
    apiFalsa({ status: 200, corpo: { encomendas: [PRONTA] } });
    abrir();
    const encomenda = await cartao("F71101");

    expect(encomenda.getByText("Pronta para levantamento")).toBeInTheDocument();
    expect(encomenda.getByText(/3 artigos · 37,90 €/)).toBeInTheDocument();
    expect(encomenda.getByText("1 × Mini espada longa, 2 × Pack de 6 postais")).toBeInTheDocument();
    expect(encomenda.getByText(/Levanta na receção do museu/)).toBeInTheDocument();
  });

  it("os passos mostram até onde a encomenda chegou", async () => {
    apiFalsa({ status: 200, corpo: { encomendas: [PRONTA] } });
    abrir();
    const passos = (await cartao("F71101")).getByRole("list", { name: "Estado da encomenda" });
    const [confirmada, pronta, entregue] = within(passos).getAllByRole("listitem");

    expect(confirmada).toHaveClass("feito");
    expect(pronta).toHaveClass("feito");
    expect(pronta).toHaveAttribute("aria-current", "step");
    expect(entregue).not.toHaveClass("feito");
  });

  it("por pagar: sem passos e com link para o carrinho", async () => {
    apiFalsa({ status: 200, corpo: { encomendas: [PENDENTE] } });
    abrir();
    const encomenda = await cartao("F71102");

    expect(encomenda.getByText("Por pagar")).toBeInTheDocument();
    expect(encomenda.queryByRole("list", { name: "Estado da encomenda" })).not.toBeInTheDocument();
    expect(encomenda.getByRole("link", { name: "Ir para o carrinho" })).toHaveAttribute("href", "/guia/carrinho");
  });

  it("Atualizar volta a pedir a lista e mostra o novo estado", async () => {
    apiFalsa(
      { status: 200, corpo: { encomendas: [{ ...PRONTA, estado: "confirmada" }] } },
      { status: 200, corpo: { encomendas: [PRONTA] } },
    );
    abrir();
    expect((await cartao("F71101")).getByText("Estamos a preparar a encomenda.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));

    expect(await screen.findByText("Pronta para levantamento")).toBeInTheDocument();
  });

  it("sem encomendas: diz que não há e tem link para a loja", async () => {
    apiFalsa({ status: 200, corpo: { encomendas: [] } });
    abrir();

    expect(await screen.findByText("Ainda não fizeste nenhuma encomenda nesta visita.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a loja" })).toHaveAttribute("href", "/guia/loja");
    expect(screen.queryByRole("button", { name: "Atualizar" })).not.toBeInTheDocument();
  });

  it("sem visita: explica, sem erro, e não termina a sessão do backoffice", async () => {
    const aoExpirar = vi.fn();
    quandoSessaoExpirar(aoExpirar);
    apiFalsa({ status: 401, corpo: SEM_VISITA });
    abrir();

    expect(await screen.findByText(/Não tens nenhuma visita a decorrer/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a loja" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(aoExpirar).not.toHaveBeenCalled();
  });

  it("erro da API: mostra a mensagem e deixa tentar outra vez", async () => {
    apiFalsa({ status: 500, corpo: { erro: "Erro interno." } }, { status: 200, corpo: { encomendas: [PRONTA] } });
    abrir();
    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno.");

    fireEvent.click(screen.getByRole("button", { name: "Tentar outra vez" }));

    expect(await screen.findByRole("heading", { name: "N.º F71101" })).toBeInTheDocument();
  });
});