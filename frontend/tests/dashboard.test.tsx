import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { DadosDashboard } from "../src/types/dashboard";
import type { Perfil, User } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";
import { receberEvento } from "./socketFalso";

// O jsdom não calcula tamanhos: aqui o gráfico tem sempre 600 × 260
vi.mock("recharts", async (original) => {
  const recharts = await original<typeof import("recharts")>();
  return {
    ...recharts,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <recharts.ResponsiveContainer width={600} height={260}>
        {children}
      </recharts.ResponsiveContainer>
    ),
  };
});

const TOTAIS = { visitas: 12, percursosConcluidos: 5, respostasSatisfacao: 4, encomendas: 3 };

// O que a API responde a cada agrupamento
const GRAFICOS: Record<string, DadosDashboard["grafico"]> = {
  dia: [
    { periodo: "2026-12-14", visitas: 1, percursosConcluidos: 0 },
    { periodo: "2026-12-15", visitas: 3, percursosConcluidos: 2 },
    { periodo: "2026-12-16", visitas: 8, percursosConcluidos: 3 },
  ],
  semana: [
    { periodo: "2026-12-14", visitas: 4, percursosConcluidos: 2 },
    { periodo: "2026-12-21", visitas: 8, percursosConcluidos: 3 },
  ],
  mes: [{ periodo: "2026-12-01", visitas: 12, percursosConcluidos: 5 }],
};

const ENCOMENDAS = [
  { _id: "6763c0f1a2b3c4d5e6f71101", nome: "Rui Costa", estado: "confirmada" },
  { _id: "6763c0f1a2b3c4d5e6f71102", nome: "Ana Silva", estado: "entregue" },
];

const VAZIO: DadosDashboard = {
  totais: { visitas: 0, percursosConcluidos: 0, respostasSatisfacao: 0, encomendas: 0 },
  mediaSatisfacao: null,
  grafico: [],
};

let pedidos: URL[]; // todos os pedidos feitos à API

// API falsa: o gráfico depende do agrupamento pedido, como na API a sério
function apiFalsa(dashboard?: object, status = 200, encomendas: object[] = ENCOMENDAS) {
  pedidos = [];
  vi.stubGlobal("fetch", async (caminho: string) => {
    const url = new URL(caminho, "http://localhost");
    pedidos.push(url);
    if (url.pathname === "/api/encomendas") return new Response(JSON.stringify({ encomendas }));

    const grafico = GRAFICOS[url.searchParams.get("agrupar") ?? ""];
    const resposta = dashboard ?? { totais: TOTAIS, mediaSatisfacao: 4.375, grafico };
    return new Response(JSON.stringify(resposta), { status });
  });
}

const pedidosA = (caminho: string) => pedidos.filter((url) => url.pathname === caminho);
// Parâmetros do último pedido, ex.: { agrupar: "semana" }
const ultimo = (caminho: string) => Object.fromEntries(pedidosA(caminho).at(-1)?.searchParams ?? []);

function abrir(perfil: Perfil = "gestor") {
  const user = { nome: "Marta", username: "marta", email: "marta@example.com", perfil } as User;
  return render(
    <MemoryRouter initialEntries={["/backoffice/dashboard"]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const mudar = (nome: string, valor: string) => fireEvent.change(screen.getByLabelText(nome), { target: { value: valor } });
const carregar = (nome: string) => fireEvent.click(screen.getByRole("button", { name: nome }));
const cartao = (texto: string) => screen.getByText(texto, { selector: "span" }).parentElement as HTMLElement;

// Linhas da tabela do gráfico (sem o cabeçalho), ex.: ["12/2026", "12"]
async function linhasDaTabela(titulo: string) {
  const tabela = await screen.findByRole("table", { name: titulo, hidden: true });
  return within(tabela)
    .getAllByRole("row", { hidden: true })
    .slice(1)
    .map((linha) => within(linha).getAllByRole("cell", { hidden: true }).map((celula) => celula.textContent));
}

beforeEach(() => apiFalsa());

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Totais", () => {
  it("mostra os quatro totais e a média de satisfação", async () => {
    abrir();

    await waitFor(() => expect(cartao("Visitas iniciadas")).toHaveTextContent("12"));
    expect(cartao("Percursos concluídos")).toHaveTextContent("5");
    expect(cartao("Respostas de satisfação")).toHaveTextContent("4");
    expect(within(cartao("Satisfação média (de 5)")).getByText("4,4")).toBeInTheDocument();
    expect(cartao("Encomendas")).toHaveTextContent("3");
  });

  it("sem dados: média com traço e aviso no lugar do gráfico", async () => {
    apiFalsa(VAZIO, 200, []);
    const { container } = abrir();

    expect(await screen.findByText("Ainda não há dados.")).toBeInTheDocument();
    expect(await screen.findByText("Ainda não há encomendas.")).toBeInTheDocument();
    expect(within(cartao("Satisfação média (de 5)")).getByText("—")).toBeInTheDocument();
    expect(container.querySelector(".grafico")).toBeNull();
  });
});

describe("Gráfico", () => {
  it("começa com as visitas por semana, uma barra por período", async () => {
    const { container } = abrir();

    expect(await linhasDaTabela("Visitas iniciadas por semana")).toEqual([
      ["Semana de 14/12/2026", "4"],
      ["Semana de 21/12/2026", "8"],
    ]);
    expect(ultimo("/api/dashboard")).toEqual({ agrupar: "semana" });
    await waitFor(() => expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(2));
  });

  // Critério de aceitação da T62
  it.each([
    ["Dia", "dia", 3, ["14/12/2026", "1"]],
    ["Mês", "mes", 1, ["12/2026", "12"]],
  ])("muda com o agrupamento escolhido: %s", async (botao, agrupar, barras, primeira) => {
    const { container } = abrir();
    await linhasDaTabela("Visitas iniciadas por semana");

    carregar(botao);

    const linhas = await linhasDaTabela(`Visitas iniciadas por ${botao.toLowerCase()}`);
    expect(linhas).toHaveLength(barras);
    expect(linhas[0]).toEqual(primeira);
    expect(ultimo("/api/dashboard")).toEqual({ agrupar });
    expect(screen.getByRole("button", { name: botao })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Semana" })).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(barras));
  });

  it("troca para os percursos concluídos sem fazer outro pedido", async () => {
    abrir();
    await linhasDaTabela("Visitas iniciadas por semana");

    carregar("Percursos");

    expect(await linhasDaTabela("Percursos concluídos por semana")).toEqual([
      ["Semana de 14/12/2026", "2"],
      ["Semana de 21/12/2026", "3"],
    ]);
    expect(pedidosA("/api/dashboard")).toHaveLength(1);
  });
});

describe("Filtro de datas", () => {
  it("vai no pedido do dashboard e no das encomendas, e dá para limpar", async () => {
    abrir();
    mudar("De", "2026-12-01");
    mudar("Até", "2026-12-31");

    await waitFor(() =>
      expect(ultimo("/api/dashboard")).toEqual({ agrupar: "semana", de: "2026-12-01", ate: "2026-12-31" }),
    );
    expect(ultimo("/api/encomendas")).toMatchObject({ de: "2026-12-01", ate: "2026-12-31" });

    carregar("Limpar datas");
    await waitFor(() => expect(ultimo("/api/dashboard")).toEqual({ agrupar: "semana" }));
    expect(screen.queryByRole("button", { name: "Limpar datas" })).not.toBeInTheDocument();
  });

  it("datas trocadas: explica o erro uma só vez", async () => {
    apiFalsa({ erro: "Dados inválidos." }, 400);
    abrir();
    mudar("De", "2026-12-31");
    mudar("Até", "2026-12-01");

    expect(await screen.findByText("A data final não pode ser antes da inicial.")).toBeInTheDocument();
    expect(screen.queryByText("Dados inválidos.")).not.toBeInTheDocument();
  });
});

describe("Últimas encomendas", () => {
  it("pede as 3 mais recentes e mostra o número, o nome e o estado", async () => {
    abrir();

    const linha = (await screen.findByText("N.º F71101 · Rui Costa")).closest("li");
    expect(linha).toHaveTextContent("Confirmada");
    expect(ultimo("/api/encomendas")).toEqual({ page: "1", sort: "-criadaEm", limit: "3" });
    expect(screen.getByRole("link", { name: "Ver todas" })).toHaveAttribute("href", "/backoffice/encomendas");
  });

  it("uma encomenda nova atualiza os totais e a lista", async () => {
    abrir();
    await screen.findByText("N.º F71101 · Rui Costa");

    act(() => receberEvento("encomenda-nova", { _id: "6763c0f1a2b3c4d5e6f71103", nome: "Inês Sá", total: 10 }));

    await waitFor(() => expect(pedidosA("/api/dashboard")).toHaveLength(2));
    expect(pedidosA("/api/encomendas")).toHaveLength(2);
  });
});

describe("Erros e permissões", () => {
  it("se a API falhar, mostra o erro e deixa tentar outra vez", async () => {
    apiFalsa({ erro: "Erro interno do servidor." }, 500);
    abrir();
    expect(await screen.findByText("Erro interno do servidor.")).toBeInTheDocument();

    apiFalsa();
    fireEvent.click(screen.getByRole("button", { name: /tentar outra vez/i }));
    await waitFor(() => expect(cartao("Visitas iniciadas")).toHaveTextContent("12"));
  });

  it("o Utilizador não abre o dashboard nem faz o pedido", () => {
    abrir("utilizador");

    expect(screen.queryByRole("heading", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(pedidosA("/api/dashboard")).toHaveLength(0);
  });
});