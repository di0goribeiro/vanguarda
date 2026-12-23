import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Encomenda, EstadoEncomenda, ListaEncomendas } from "../src/types/encomenda";
import type { Perfil, User } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

function encomenda(id: string, nome: string, estado: EstadoEncomenda): Encomenda {
  return {
    _id: `6763c0f1a2b3c4d5e6${id}`, // o número são os últimos 6 caracteres
    nome,
    email: "cliente@example.com",
    itens: [
      { produto: "p1", nome: "Mini espada longa", precoUnit: 24.9, qtd: 2 },
      { produto: "p2", nome: "Pack de 6 postais", precoUnit: 6.5, qtd: 1 },
    ],
    total: 56.3,
    estado,
    pagamento: { metodo: "mbway", simulado: true },
    criadaEm: "2026-12-18T15:40:00.000Z",
  };
}

const LISTA: ListaEncomendas = {
  encomendas: [
    encomenda("f71101", "Rui Costa", "confirmada"),
    encomenda("f71102", "Ana Silva", "pronta"),
    encomenda("f71103", "Inês Sá", "entregue"),
  ],
  total: 13,
  pagina: 1,
  limite: 10,
  totalPaginas: 2,
};

const VAZIA: ListaEncomendas = { ...LISTA, encomendas: [], total: 0, totalPaginas: 0 };

// API falsa: a lista responde sempre o mesmo e a mudança de estado responde o que o teste pedir
function apiFalsa(lista: object, statusLista = 200, patch: object = { mensagem: "ok" }, statusPatch = 200) {
  const fetchFalso = vi.fn<(url: string, opcoes?: RequestInit) => Promise<Response>>(async (_url, opcoes) =>
    opcoes?.method === "PATCH"
      ? new Response(JSON.stringify(patch), { status: statusPatch })
      : new Response(JSON.stringify(lista), { status: statusLista }),
  );
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

type FetchFalso = ReturnType<typeof apiFalsa>;

const pedidosPatch = (fetchFalso: FetchFalso) => fetchFalso.mock.calls.filter(([, opcoes]) => opcoes?.method === "PATCH");
const pedidosLista = (fetchFalso: FetchFalso) => fetchFalso.mock.calls.filter(([, opcoes]) => opcoes?.method !== "PATCH");

// Parâmetros do último pedido da lista, ex.: { page: "1", sort: "-criadaEm" }
function ultimaLista(fetchFalso: FetchFalso) {
  const url = new URL(pedidosLista(fetchFalso).at(-1)?.[0] ?? "", "http://localhost");
  return Object.fromEntries(url.searchParams);
}

function abrir(perfil: Perfil = "gestor") {
  const user = { nome: "Marta", username: "marta", email: "marta@example.com", perfil } as User;
  render(
    <MemoryRouter initialEntries={["/backoffice/encomendas"]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const mudar = (nome: string, valor: string) => fireEvent.change(screen.getByLabelText(nome), { target: { value: valor } });
const linhaDe = async (nome: string) =>
  (await screen.findByRole("cell", { name: new RegExp(nome) })).closest("tr") as HTMLElement;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Backoffice: encomendas", () => {
  it("mostra o número, a data, o cliente, os artigos, o total e o estado", async () => {
    apiFalsa(LISTA);
    abrir();

    const linha = within(await linhaDe("Rui Costa"));
    expect(linha.getByRole("cell", { name: "F71101" })).toBeInTheDocument();
    expect(linha.getByRole("cell", { name: /18\/12\/26/ })).toBeInTheDocument();
    expect(linha.getByText("cliente@example.com")).toBeInTheDocument();
    expect(linha.getByText("2 × Mini espada longa")).toBeInTheDocument();
    expect(linha.getByText("1 × Pack de 6 postais")).toBeInTheDocument();
    expect(linha.getByRole("cell", { name: /56,30/ })).toBeInTheDocument();
    expect(linha.getByText("Confirmada")).toBeInTheDocument();
    expect(screen.getByText("A mostrar 1–3 de 13")).toBeInTheDocument();
  });

  it("cada estado só deixa avançar para o seguinte", async () => {
    apiFalsa(LISTA);
    abrir();

    expect(within(await linhaDe("Rui Costa")).getByRole("button")).toHaveTextContent("Marcar pronta");
    expect(within(await linhaDe("Ana Silva")).getByRole("button")).toHaveTextContent("Marcar entregue");
    const entregue = within(await linhaDe("Inês Sá"));
    expect(entregue.queryByRole("button")).not.toBeInTheDocument();
    expect(entregue.getByText("Concluída")).toBeInTheDocument();
  });

  it.each([
    ["Rui Costa", "Marcar pronta", "Sim, está pronta", "f71101", "pronta", "Encomenda n.º F71101: pronta para levantamento."],
    ["Ana Silva", "Marcar entregue", "Sim, foi entregue", "f71102", "entregue", "Encomenda n.º F71102: entregue."],
  ])("%s: %s pede confirmação, muda o estado e atualiza a lista", async (nome, botao, sim, id, estado, mensagem) => {
    const fetchFalso = apiFalsa(LISTA);
    abrir();

    fireEvent.click(within(await linhaDe(nome)).getByRole("button", { name: botao }));
    expect(pedidosPatch(fetchFalso)).toHaveLength(0); // ainda só perguntou
    fireEvent.click(screen.getByRole("button", { name: sim }));

    expect(await screen.findByText(mensagem)).toBeInTheDocument();
    const [url, opcoes] = pedidosPatch(fetchFalso)[0];
    expect(url).toBe(`/api/encomendas/6763c0f1a2b3c4d5e6${id}/estado`);
    expect(JSON.parse(String(opcoes?.body))).toEqual({ estado });
    await waitFor(() => expect(pedidosLista(fetchFalso)).toHaveLength(2));
  });

  it("cancelar não muda nada", async () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir();

    fireEvent.click(within(await linhaDe("Rui Costa")).getByRole("button"));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(pedidosPatch(fetchFalso)).toHaveLength(0);
  });

  it("se outro gestor já mudou o estado, mostra o erro e atualiza a lista", async () => {
    const erro = "A encomenda está pronta: não pode passar a pronta.";
    const fetchFalso = apiFalsa(LISTA, 200, { erro }, 409);
    abrir();

    fireEvent.click(within(await linhaDe("Rui Costa")).getByRole("button"));
    fireEvent.click(screen.getByRole("button", { name: "Sim, está pronta" }));

    expect(await screen.findByText(erro)).toBeInTheDocument();
    await waitFor(() => expect(pedidosLista(fetchFalso)).toHaveLength(2));
  });

  it("ao abrir pede as mais recentes, sem filtros", async () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir();

    await screen.findByRole("table");
    expect(ultimaLista(fetchFalso)).toEqual({ page: "1", sort: "-criadaEm" });
  });

  it("os filtros combinados vão todos no mesmo pedido", async () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir();
    await screen.findByRole("table");

    mudar("Pesquisar", "  ana ");
    mudar("De", "2026-12-01");
    mudar("Até", "2026-12-18");
    mudar("Estado", "pronta");
    mudar("Ordenar por", "-total");

    await waitFor(() =>
      expect(ultimaLista(fetchFalso)).toEqual({
        page: "1",
        sort: "-total",
        q: "ana",
        de: "2026-12-01",
        ate: "2026-12-18",
        estado: "pronta",
      }),
    );
  });

  it("muda de página e volta à primeira quando um filtro muda", async () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Seguinte" }));
    await waitFor(() => expect(ultimaLista(fetchFalso).page).toBe("2"));

    mudar("Estado", "confirmada");
    await waitFor(() => expect(ultimaLista(fetchFalso)).toMatchObject({ page: "1", estado: "confirmada" }));
  });

  it("com filtro de estado, mudar a única encomenda da página 2 volta à página 1", async () => {
    const fetchFalso = apiFalsa({ ...LISTA, encomendas: [LISTA.encomendas[0]] });
    abrir();
    await screen.findByRole("table");
    mudar("Estado", "confirmada");
    fireEvent.click(await screen.findByRole("button", { name: "Seguinte" }));
    await waitFor(() => expect(ultimaLista(fetchFalso).page).toBe("2"));

    fireEvent.click(within(await linhaDe("Rui Costa")).getByRole("button"));
    fireEvent.click(screen.getByRole("button", { name: "Sim, está pronta" }));

    await waitFor(() => expect(ultimaLista(fetchFalso)).toMatchObject({ page: "1", estado: "confirmada" }));
  });

  it("sem encomendas: diz que ainda não há, ou que os filtros não encontraram nada e deixa limpá-los", async () => {
    const fetchFalso = apiFalsa(VAZIA);
    abrir();
    expect(await screen.findByText("Ainda não há encomendas.")).toBeInTheDocument();

    mudar("Estado", "pronta");
    expect(await screen.findByText("Nenhuma encomenda encontrada.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    await waitFor(() => expect(ultimaLista(fetchFalso)).toEqual({ page: "1", sort: "-criadaEm" }));
  });

  it("data final antes da inicial: explica o erro", async () => {
    apiFalsa({ erro: "Dados inválidos." }, 400);
    abrir();

    mudar("De", "2026-12-18");
    mudar("Até", "2026-12-01");

    expect(await screen.findByText("A data final não pode ser antes da inicial.")).toBeInTheDocument();
  });

  it("o Utilizador não abre este ecrã", () => {
    const fetchFalso = apiFalsa(LISTA);
    abrir("utilizador");

    expect(screen.getByRole("heading", { name: "Sem permissão" })).toBeInTheDocument();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});