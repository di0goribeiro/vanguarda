import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { ListaSatisfacao } from "../src/types/satisfacao";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const LISTA: ListaSatisfacao = {
  respostas: [
    { _id: "r1", global: 5, clareza: 4, comentario: "Os desafios foram ótimos.", data: "2026-12-18T15:40:00.000Z" },
    { _id: "r2", global: 3, clareza: 2, comentario: "", data: "2026-12-17T17:02:00.000Z" },
  ],
  mediaGlobal: 4.375,
  mediaClareza: 4,
  total: 12,
  pagina: 1,
  limite: 10,
  totalPaginas: 2,
};

const VAZIA: ListaSatisfacao = {
  ...LISTA,
  respostas: [],
  mediaGlobal: null,
  mediaClareza: null,
  total: 0,
  totalPaginas: 0,
};

// API falsa: responde sempre o mesmo e guarda os pedidos feitos
function apiFalsa(corpo: object, status = 200) {
  const fetchFalso = vi.fn<(url: string) => Promise<Response>>(async () => new Response(JSON.stringify(corpo), { status }));
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Parâmetros do último pedido, ex.: { page: "1", sort: "-data" }
function ultimoPedido(fetchFalso: ReturnType<typeof apiFalsa>) {
  const url = new URL(fetchFalso.mock.lastCall?.[0] ?? "", "http://localhost");
  return Object.fromEntries(url.searchParams);
}

function abrir(perfil: Perfil = "gestor") {
  const user = { _id: "1", nome: "Marta Gomes", username: "x", email: "x@example.com", perfil, estado: "ativa" as const };
  render(
    <MemoryRouter initialEntries={["/backoffice/satisfacao"]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const mudar = (nome: string, valor: string) => fireEvent.change(screen.getByLabelText(nome), { target: { value: valor } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Backoffice: respostas de satisfação", () => {
  it("mostra as respostas, o total e as médias (mockup bo-satisfacao)", async () => {
    apiFalsa(LISTA);
    abrir();

    const linha = (await screen.findByRole("cell", { name: "Os desafios foram ótimos." })).closest("tr") as HTMLElement;
    expect(within(linha).getByRole("cell", { name: "5" })).toBeInTheDocument();
    expect(within(linha).getByRole("cell", { name: /18\/12\/26/ })).toBeInTheDocument();
    expect(screen.getByText("Sem comentário")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("4,4")).toBeInTheDocument();
    expect(screen.getByText("4,0")).toBeInTheDocument();
    expect(screen.getByText("A mostrar 1–2 de 12")).toBeInTheDocument();
  });

  it("ao abrir pede as mais recentes, sem filtros", async () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir();

    await screen.findByRole("table");
    expect(ultimoPedido(fetchFalso)).toEqual({ page: "1", sort: "-data" });
  });

  it("os filtros combinados vão todos no mesmo pedido", async () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir();
    await screen.findByRole("table");

    mudar("Pesquisar comentários", "  desafios ");
    mudar("De", "2026-12-01");
    mudar("Até", "2026-12-18");
    mudar("Classificação global", "5");
    mudar("Ordenar por", "data");

    await waitFor(() =>
      expect(ultimoPedido(fetchFalso)).toEqual({
        page: "1",
        sort: "data",
        q: "desafios",
        de: "2026-12-01",
        ate: "2026-12-18",
        classificacao: "5",
      }),
    );
  });

  it("muda de página e volta à primeira quando um filtro muda", async () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Seguinte" }));
    await waitFor(() => expect(ultimoPedido(fetchFalso).page).toBe("2"));

    mudar("Classificação global", "5");
    await waitFor(() => expect(ultimoPedido(fetchFalso)).toMatchObject({ page: "1", classificacao: "5" }));
  });

  it("sem respostas: diz que ainda não há, ou que os filtros não encontraram nada", async () => {
    apiFalsa(VAZIA);
    abrir();
    expect(await screen.findByText("Ainda não há respostas.")).toBeInTheDocument();

    mudar("Classificação global", "1");
    expect(await screen.findByText("Nenhuma resposta encontrada.")).toBeInTheDocument();
  });

  it("data final antes da inicial: explica o erro", async () => {
    apiFalsa({ erro: "Dados inválidos." }, 400);
    abrir();

    mudar("De", "2026-12-18");
    mudar("Até", "2026-12-01");

    expect(await screen.findByText("A data final não pode ser antes da inicial.")).toBeInTheDocument();
  });

  it("se a API falhar mostra o erro e deixa tentar outra vez", async () => {
    apiFalsa({ erro: "Erro interno." }, 500);
    abrir();
    expect(await screen.findByText("Erro interno.")).toBeInTheDocument();

    apiFalsa(LISTA);
    fireEvent.click(screen.getByRole("button", { name: /tentar/i }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("o Utilizador não abre este ecrã", () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir("utilizador");

    expect(screen.getByRole("heading", { name: "Sem permissão" })).toBeInTheDocument();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});