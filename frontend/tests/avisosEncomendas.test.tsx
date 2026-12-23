import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { quandoSessaoExpirar } from "../src/api/cliente";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Encomenda } from "../src/types/encomenda";
import type { User } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";
import { receberEvento, socketFalso } from "./socketFalso";

const MARTA: User = {
  _id: "u1",
  nome: "Marta Lima",
  username: "marta",
  email: "marta@example.com",
  perfil: "gestor",
  estado: "ativa",
};

const ENCOMENDA: Encomenda = {
  _id: "6763c0f1a2b3c4d5e6f71101",
  nome: "Ana Silva",
  email: "ana@example.com",
  itens: [{ produto: "p1", nome: "Mini espada longa", precoUnit: 24.9, qtd: 1 }],
  total: 24.9,
  estado: "confirmada",
  pagamento: { metodo: "cartao", simulado: true },
  criadaEm: "2026-12-23T15:10:00.000Z",
};

// O que chega nos eventos do Socket.io
const NOVA = { _id: ENCOMENDA._id, nome: ENCOMENDA.nome, total: ENCOMENDA.total };
const PRONTA = { _id: ENCOMENDA._id };

let encomendas: Encomenda[]; // as que a API falsa devolve
let pedidos: string[];

beforeEach(() => {
  encomendas = [ENCOMENDA];
  pedidos = [];
  socketFalso.connect.mockClear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      pedidos.push(url);
      // Um só objeto com os campos da visita e das listas: cada ecrã usa os seus
      const corpo = {
        sessao: { _id: "v1" },
        visitas: [],
        respostas: [],
        pontuacao: 0,
        progresso: [],
        distincoes: [],
        satisfacao: null,
        encomendas,
        total: encomendas.length,
        pagina: 1,
        limite: 10,
        totalPaginas: 1,
      };
      return new Response(JSON.stringify(corpo), { status: 200 });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  quandoSessaoExpirar(null);
});

function abrir(caminho: string, user: User | null = null) {
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const receber = (evento: string, dados: object) => act(() => receberEvento(evento, dados));
const contarPedidos = (inicio: string) => pedidos.filter((url) => url.startsWith(inicio)).length;

describe("Toast de encomenda nova (backoffice)", () => {
  it("mostra o número, o nome e o total, e Abrir leva às encomendas", async () => {
    abrir("/backoffice/perfil", MARTA);
    receber("encomenda-nova", NOVA);

    expect(screen.getByText("Nova encomenda n.º F71101")).toBeInTheDocument();
    expect(screen.getByText(/^Ana Silva · 24,90/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Abrir" }));
    expect(await screen.findByRole("heading", { name: "Encomendas" })).toBeInTheDocument();
    expect(screen.queryByText("Nova encomenda n.º F71101")).not.toBeInTheDocument();
  });

  it("duas encomendas mostram dois toasts", () => {
    abrir("/backoffice/perfil", MARTA);
    receber("encomenda-nova", NOVA);
    receber("encomenda-nova", { ...NOVA, _id: "6763c0f1a2b3c4d5e6f71102" });

    expect(screen.getByText("Nova encomenda n.º F71101")).toBeInTheDocument();
    expect(screen.getByText("Nova encomenda n.º F71102")).toBeInTheDocument();
  });

  it("na página das encomendas mostra o toast e atualiza a lista", async () => {
    abrir("/backoffice/encomendas", MARTA);
    await screen.findByRole("cell", { name: "F71101" });

    encomendas = [{ ...ENCOMENDA, _id: "6763c0f1a2b3c4d5e6f71102", nome: "Rui Costa" }, ENCOMENDA];
    receber("encomenda-nova", { ...NOVA, _id: encomendas[0]._id });

    expect(screen.getByText("Nova encomenda n.º F71102")).toBeInTheDocument();
    expect(await screen.findByRole("cell", { name: "F71102" })).toBeInTheDocument();
    expect(contarPedidos("/api/encomendas?")).toBe(2);
  });

  it("desaparece sozinho ao fim de 8 segundos", () => {
    vi.useFakeTimers();
    abrir("/backoffice/perfil", MARTA);
    receber("encomenda-nova", NOVA);
    act(() => vi.advanceTimersByTime(8100));

    expect(screen.queryByText("Nova encomenda n.º F71101")).not.toBeInTheDocument();
  });
});

describe("Toast de encomenda pronta (guia)", () => {
  it("mostra o número e Abrir leva às encomendas da visita", async () => {
    abrir("/guia/visita");
    await waitFor(() => expect(socketFalso.connect).toHaveBeenCalled());
    receber("encomenda-pronta", PRONTA);

    expect(screen.getByText("Encomenda n.º F71101 pronta")).toBeInTheDocument();
    expect(screen.getByText("Levanta na receção do museu.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Abrir" }));
    expect(await screen.findByRole("heading", { name: "As minhas encomendas" })).toBeInTheDocument();
  });

  it("na página das encomendas mostra o toast e o estado muda sozinho", async () => {
    abrir("/guia/encomendas");
    expect(await screen.findByText("Estamos a preparar a encomenda.")).toBeInTheDocument();

    encomendas = [{ ...ENCOMENDA, estado: "pronta" }];
    receber("encomenda-pronta", PRONTA);

    expect(screen.getByText("Encomenda n.º F71101 pronta")).toBeInTheDocument();
    expect(await screen.findByText("Pronta para levantamento")).toBeInTheDocument();
  });
});

describe("Cada aviso só aparece no seu lado", () => {
  it("um Gestor com o guia aberto não vê o de encomenda nova", async () => {
    abrir("/guia/visita", MARTA);
    await waitFor(() => expect(socketFalso.connect).toHaveBeenCalled());
    receber("encomenda-nova", NOVA);

    expect(screen.queryByRole("link", { name: "Abrir" })).not.toBeInTheDocument();
  });

  it("o de encomenda pronta não aparece no backoffice", () => {
    abrir("/backoffice/perfil", MARTA);
    receber("encomenda-pronta", PRONTA);

    expect(screen.queryByRole("link", { name: "Abrir" })).not.toBeInTheDocument();
  });
});