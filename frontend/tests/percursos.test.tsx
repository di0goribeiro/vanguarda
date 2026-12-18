import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { DadosPercurso, Percurso, PontoDoPercurso } from "../src/types/percurso";
import type { Ponto } from "../src/types/ponto";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const SALA = { _id: "s1", nome: "Sala 1", piso: 0, publicado: true };

// Pontos que existem no museu (a lista "Ponto a adicionar")
const PONTOS: Ponto[] = [
  { _id: "p1", titulo: "Espada longa", descricao: "…", categoria: "armas-brancas", sala: SALA, publicado: true },
  { _id: "p2", titulo: "Elmo de cavaleiro", descricao: "…", categoria: "armaduras", sala: SALA, publicado: true },
  { _id: "p3", titulo: "Armadura completa", descricao: "…", categoria: "armaduras", sala: SALA, publicado: true },
  { _id: "p4", titulo: "Arcabuz", descricao: "…", categoria: "armas-de-fogo", sala: SALA, publicado: false },
];

// Ponto como vem dentro de um percurso
const noPercurso = (id: string): PontoDoPercurso => {
  const ponto = PONTOS.find((p) => p._id === id)!;
  return { _id: ponto._id, titulo: ponto.titulo, categoria: ponto.categoria, publicado: ponto.publicado, sala: SALA };
};

const PERCURSOS: Percurso[] = [
  {
    _id: "c1",
    nome: "Cavaleiros medievais",
    descricao: "Conhece as armas e as proteções de um cavaleiro do século XV.",
    duracaoMin: 20,
    pontos: ["p1", "p2", "p3"].map(noPercurso),
    publicado: true,
  },
  {
    _id: "c2",
    nome: "Da espada à pólvora",
    descricao: "Da Idade Média às primeiras armas de fogo.",
    duracaoMin: 45,
    pontos: ["p1"].map(noPercurso),
    publicado: false,
  },
];

function resposta(status: number, corpo: object | null) {
  return new Response(corpo === null ? null : JSON.stringify(corpo), { status });
}

// API falsa com os percursos em memória. erros: resposta de erro forçada para um método (ex.: "PUT").
function apiDosPercursos(iniciais: Percurso[], erros: Record<string, [number, object]> = {}) {
  let percursos = iniciais.map((p) => ({ ...p }));

  // O PUT e o POST recebem ids: a API devolve os pontos completos, pela mesma ordem
  const comPontos = (corpo: DadosPercurso) => ({ ...corpo, pontos: corpo.pontos.map(noPercurso) });

  const fetchFalso = vi.fn(async (url: string, pedido?: RequestInit) => {
    const metodo = pedido?.method ?? "GET";
    const { pathname } = new URL(url, "http://localhost");
    const corpo = typeof pedido?.body === "string" ? JSON.parse(pedido.body) : null;
    if (erros[metodo] && pathname.startsWith("/api/percursos")) return resposta(...erros[metodo]);

    if (pathname === "/api/pontos") {
      return resposta(200, { pontos: PONTOS, total: PONTOS.length, pagina: 1, limite: 50, totalPaginas: 1 });
    }
    if (metodo === "GET" && pathname === "/api/percursos") {
      return resposta(200, { percursos, total: percursos.length, pagina: 1, limite: 10, totalPaginas: 1 });
    }
    if (metodo === "POST" && pathname === "/api/percursos") {
      const percurso = { ...comPontos(corpo), _id: "novo", publicado: false };
      percursos.push(percurso);
      return resposta(201, { percurso });
    }
    const id = pathname.split("/")[3];
    const percurso = percursos.find((p) => p._id === id);
    if (percurso && metodo === "PUT") {
      Object.assign(percurso, comPontos(corpo));
      return resposta(200, { percurso });
    }
    if (percurso && metodo === "PATCH") {
      percurso.publicado = corpo.publicado;
      return resposta(200, { percurso });
    }
    if (percurso && metodo === "DELETE") {
      percursos = percursos.filter((p) => p._id !== id);
      return resposta(204, null);
    }
    return resposta(404, { erro: "Não encontrado." });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Corpo (JSON) dos pedidos com um método
function corpos(fetchFalso: ReturnType<typeof apiDosPercursos>, metodo: string) {
  return fetchFalso.mock.calls
    .filter(([, o]) => o?.method === metodo)
    .map(([, o]) => JSON.parse(String(o?.body ?? "null")));
}

function abrir(perfil: Perfil = "gestor") {
  const user = { _id: "1", nome: "Marta Gomes", username: "demo", email: "d@example.com", perfil, estado: "ativa" as const };
  render(
    <MemoryRouter initialEntries={["/backoffice/percursos"]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

// Cartão do percurso com este nome
const cartao = async (nome: string) => (await screen.findByRole("heading", { name: nome })).closest("li") as HTMLElement;

// Títulos dos pontos do formulário, pela ordem do ecrã
function ordemNoEcra() {
  const lista = screen.getByRole("group", { name: "Pontos do percurso (por ordem)" });
  return within(lista)
    .queryAllByRole("listitem")
    .map((item) => within(item).getByRole("button", { name: /^Retirar / }).getAttribute("aria-label")!.replace("Retirar ", ""));
}

function preencher(rotulo: string, valor: string) {
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
}

// Escolhe um ponto na lista e carrega em "Adicionar"
async function adicionar(titulo: string) {
  const select = screen.getByLabelText("Ponto a adicionar");
  const opcao = await within(select).findByRole("option", { name: new RegExp(`^${titulo}`) });
  fireEvent.change(select, { target: { value: (opcao as HTMLOptionElement).value } });
  fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Backoffice: percursos", () => {
  it("mostra cada percurso com o nº de pontos, a duração e o estado", async () => {
    apiDosPercursos(PERCURSOS);
    abrir();

    const primeiro = within(await cartao("Cavaleiros medievais"));
    expect(primeiro.getByText("3 pontos · 20 min")).toBeInTheDocument();
    expect(primeiro.getByText("Publicado")).toBeInTheDocument();

    const segundo = within(await cartao("Da espada à pólvora"));
    expect(segundo.getByText("1 ponto · 45 min")).toBeInTheDocument();
    expect(segundo.getByText("Rascunho")).toBeInTheDocument();
  });

  it("Editar abre o formulário com os pontos pela ordem do percurso", async () => {
    apiDosPercursos(PERCURSOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Editar Cavaleiros medievais" }));

    expect(screen.getByRole("heading", { name: "Editar percurso" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Cavaleiros medievais");
    expect(ordemNoEcra()).toEqual(["Espada longa", "Elmo de cavaleiro", "Armadura completa"]);
    expect(screen.getByRole("button", { name: "Subir Espada longa" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Descer Armadura completa" })).toBeDisabled();
  });

  it("Subir e Descer mudam a ordem e Guardar envia os ids pela nova ordem", async () => {
    const fetchFalso = apiDosPercursos(PERCURSOS);
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar Cavaleiros medievais" }));

    fireEvent.click(screen.getByRole("button", { name: "Subir Armadura completa" }));
    fireEvent.click(screen.getByRole("button", { name: "Descer Espada longa" }));
    expect(ordemNoEcra()).toEqual(["Armadura completa", "Espada longa", "Elmo de cavaleiro"]);

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Percurso guardado.")).toBeInTheDocument();
    expect(corpos(fetchFalso, "PUT")[0].pontos).toEqual(["p3", "p1", "p2"]);
    expect(ordemNoEcra()).toEqual(["Armadura completa", "Espada longa", "Elmo de cavaleiro"]);
  });

  it("criar: adiciona pontos pela ordem escolhida e fica em rascunho", async () => {
    const fetchFalso = apiDosPercursos([]);
    abrir("utilizador");
    expect(await screen.findByText("Ainda não há percursos.")).toBeInTheDocument();

    preencher("Nome", "Armas de fogo");
    preencher("Duração estimada (min)", "15");
    preencher("Descrição", "Das primeiras armas de pólvora ao arcabuz.");
    await adicionar("Arcabuz");
    await adicionar("Espada longa");
    fireEvent.click(screen.getByRole("button", { name: "Criar percurso" }));

    expect(await screen.findByText(/Percurso criado em rascunho/)).toBeInTheDocument();
    expect(corpos(fetchFalso, "POST")[0]).toEqual({
      nome: "Armas de fogo",
      descricao: "Das primeiras armas de pólvora ao arcabuz.",
      duracaoMin: 15,
      pontos: ["p4", "p1"],
    });
    expect(await cartao("Armas de fogo")).toBeInTheDocument();
  });

  it("a lista 'Ponto a adicionar' não repete pontos que já estão no percurso; Retirar devolve-o", async () => {
    apiDosPercursos(PERCURSOS);
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar Cavaleiros medievais" }));

    const select = screen.getByLabelText("Ponto a adicionar");
    expect(await within(select).findByRole("option", { name: "Arcabuz · Sala 1 (rascunho)" })).toBeInTheDocument();
    expect(within(select).queryByRole("option", { name: /^Espada longa/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retirar Espada longa" }));

    expect(ordemNoEcra()).toEqual(["Elmo de cavaleiro", "Armadura completa"]);
    expect(within(select).getByRole("option", { name: /^Espada longa/ })).toBeInTheDocument();
  });

  it("validação no browser: sem pontos não envia nada", async () => {
    const fetchFalso = apiDosPercursos([]);
    abrir();
    await screen.findByText("Ainda não há percursos.");

    preencher("Nome", "Percurso vazio");
    preencher("Duração estimada (min)", "10");
    preencher("Descrição", "Um percurso sem pontos não serve.");
    fireEvent.click(screen.getByRole("button", { name: "Criar percurso" }));

    expect(await screen.findByText("Escolhe pelo menos um ponto.")).toBeInTheDocument();
    expect(corpos(fetchFalso, "POST")).toHaveLength(0);
  });

  it("mostra o erro da API no campo certo", async () => {
    apiDosPercursos(PERCURSOS, {
      PUT: [400, { erro: "Dados inválidos.", erros: [{ campo: "pontos", mensagem: "Há pontos que não existem." }] }],
    });
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Editar Cavaleiros medievais" }));

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Há pontos que não existem.")).toBeInTheDocument();
  });

  it("Utilizador: sem Publicar nem Remover, e não edita um percurso publicado", async () => {
    apiDosPercursos(PERCURSOS);
    abrir("utilizador");

    const publicado = within(await cartao("Cavaleiros medievais"));
    expect(publicado.getByText("Só um Gestor edita")).toBeInTheDocument();
    expect(publicado.queryByRole("button", { name: /^Editar/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar Da espada à pólvora" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(Publicar|Despublicar|Remover) / })).not.toBeInTheDocument();
  });

  it("Gestor publica um rascunho", async () => {
    const fetchFalso = apiDosPercursos(PERCURSOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Publicar Da espada à pólvora" }));

    expect(await screen.findByText("“Da espada à pólvora” publicado. Já aparece no guia.")).toBeInTheDocument();
    expect(corpos(fetchFalso, "PATCH")[0]).toEqual({ publicado: true });
  });

  it("Gestor remove depois de confirmar", async () => {
    const fetchFalso = apiDosPercursos(PERCURSOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Remover Da espada à pólvora" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Remover o percurso “Da espada à pólvora”?");
    fireEvent.click(screen.getByRole("button", { name: "Sim, remover" }));

    expect(await screen.findByText("Percurso “Da espada à pólvora” removido.")).toBeInTheDocument();
    expect(fetchFalso.mock.calls.some(([u, o]) => o?.method === "DELETE" && u === "/api/percursos/c2")).toBe(true);
    await vi.waitFor(() => expect(screen.queryByRole("heading", { name: "Da espada à pólvora" })).not.toBeInTheDocument());
  });
});
