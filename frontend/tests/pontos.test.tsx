import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Ponto } from "../src/types/ponto";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const SALA_1 = { _id: "s1", nome: "Sala 1 · Idade Média", piso: 0 };
const SALA_2 = { _id: "s2", nome: "Sala 2 · Armaduras", piso: 1 };

const PONTOS: Ponto[] = [
  {
    _id: "p1",
    titulo: "Espada longa",
    descricao: "Espada de duas mãos do século XIV.",
    categoria: "armas-brancas",
    sala: SALA_1,
    imagem: { url: "/uploads/espada.jpg", creditos: "Wikimedia Commons, CC BY-SA 4.0" },
    publicado: true,
  },
  {
    _id: "p2",
    titulo: "Elmo de cavaleiro",
    descricao: "Elmo fechado do século XV.",
    categoria: "armaduras",
    sala: SALA_2,
    imagem: { url: "", creditos: "" },
    publicado: false,
  },
];

function resposta(status: number, corpo: object | null) {
  return new Response(corpo === null ? null : JSON.stringify(corpo), { status });
}

// API falsa com os pontos em memória: listar (com filtros), publicar, remover e a lista de salas.
// totalPaginas: para testar a paginação. erros: resposta de erro forçada para um método (ex.: "DELETE").
function apiDosPontos(iniciais: Ponto[], opcoes: { totalPaginas?: number; erros?: Record<string, [number, object]> } = {}) {
  let pontos = iniciais.map((p) => ({ ...p }));

  const fetchFalso = vi.fn(async (url: string, pedido?: RequestInit) => {
    const metodo = pedido?.method ?? "GET";
    const { pathname, searchParams } = new URL(url, "http://localhost");
    const corpo = typeof pedido?.body === "string" ? JSON.parse(pedido.body) : null;
    const forcado = opcoes.erros?.[metodo];
    if (forcado && pathname.startsWith("/api/pontos")) return resposta(...forcado);

    if (metodo === "GET" && pathname === "/api/salas") {
      return resposta(200, { salas: [SALA_1, SALA_2], total: 2, pagina: 1, limite: 50, totalPaginas: 1 });
    }
    if (metodo === "GET" && pathname === "/api/pontos") {
      const q = searchParams.get("q")?.toLowerCase() ?? "";
      const sala = searchParams.get("sala");
      const categoria = searchParams.get("categoria");
      const publicado = searchParams.get("publicado");
      const lista = pontos.filter(
        (p) =>
          p.titulo.toLowerCase().includes(q) &&
          (sala === null || p.sala?._id === sala) &&
          (categoria === null || p.categoria === categoria) &&
          (publicado === null || String(p.publicado) === publicado),
      );
      return resposta(200, {
        pontos: lista,
        total: lista.length,
        pagina: Number(searchParams.get("page")),
        limite: 10,
        totalPaginas: opcoes.totalPaginas ?? 1,
      });
    }
    const id = pathname.split("/")[3];
    const ponto = pontos.find((p) => p._id === id);
    if (ponto && metodo === "PATCH") {
      ponto.publicado = corpo.publicado;
      return resposta(200, { ponto });
    }
    if (ponto && metodo === "DELETE") {
      pontos = pontos.filter((p) => p._id !== id);
      return resposta(204, null);
    }
    return resposta(404, { erro: "Não encontrado." });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Pedidos feitos com um método a /api/pontos
function pedidos(fetchFalso: ReturnType<typeof apiDosPontos>, metodo: string) {
  return fetchFalso.mock.calls.filter(([u, o]) => (o?.method ?? "GET") === metodo && u.startsWith("/api/pontos"));
}

const ultimoGet = (fetchFalso: ReturnType<typeof apiDosPontos>) => pedidos(fetchFalso, "GET").at(-1)?.[0];

function abrir(perfil: Perfil = "gestor") {
  const user = {
    _id: "1",
    nome: "Marta Gomes",
    username: "gestor.demo",
    email: "g@example.com",
    perfil,
    estado: "ativa" as const,
  };
  render(
    <MemoryRouter initialEntries={["/backoffice/pontos"]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

// Linha da tabela com o título do ponto
const linha = async (titulo: string) => (await screen.findByRole("cell", { name: titulo })).closest("tr") as HTMLElement;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Backoffice: lista de pontos", () => {
  it("mostra título, sala, categoria, estado e o link do QR Code de cada ponto", async () => {
    const fetchFalso = apiDosPontos(PONTOS);
    abrir();

    const primeira = within(await linha("Espada longa"));
    expect(primeira.getByText("Sala 1 · Idade Média")).toBeInTheDocument();
    expect(primeira.getByText("Armas brancas")).toBeInTheDocument();
    expect(primeira.getByText("Publicado")).toBeInTheDocument();
    expect(primeira.getByRole("link", { name: "Descarregar QR Code de Espada longa" })).toHaveAttribute(
      "href",
      "/api/pontos/p1/qrcode",
    );

    const segunda = within(await linha("Elmo de cavaleiro"));
    expect(segunda.getByText("Armaduras")).toBeInTheDocument();
    expect(segunda.getByText("Rascunho")).toBeInTheDocument();
    expect(segunda.getByRole("img", { name: "Sem imagem" })).toBeInTheDocument();

    expect(screen.getByText(/A mostrar 1–2 de 2 pontos/)).toBeInTheDocument();
    // Ordem por defeito: título A-Z
    expect(ultimoGet(fetchFalso)).toContain("sort=titulo");
  });

  it("imagem que não carrega mostra 'Sem imagem' em vez da imagem partida", async () => {
    apiDosPontos(PONTOS);
    abrir();

    const primeira = within(await linha("Espada longa"));
    const imagem = document.querySelector('img[src="/uploads/espada.jpg"]');
    expect(imagem).not.toBeNull();

    fireEvent.error(imagem!); // o browser não encontrou o ficheiro
    expect(primeira.getByRole("img", { name: "Sem imagem" })).toBeInTheDocument();
    expect(document.querySelector('img[src="/uploads/espada.jpg"]')).toBeNull();
  });
  
  it("filtro 'Sala' tem as salas da API e vai no pedido", async () => {
    const fetchFalso = apiDosPontos(PONTOS);
    abrir();
    await linha("Espada longa");

    const sala = screen.getByLabelText("Sala");
    expect(await within(sala).findByRole("option", { name: "Sala 2 · Armaduras" })).toBeInTheDocument();

    fireEvent.change(sala, { target: { value: "s2" } });

    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: "Espada longa" })).not.toBeInTheDocument());
    expect(await screen.findByRole("cell", { name: "Elmo de cavaleiro" })).toBeInTheDocument();
    expect(ultimoGet(fetchFalso)).toContain("sala=s2");
  });

  it("filtro 'Categoria' vai no pedido", async () => {
    const fetchFalso = apiDosPontos(PONTOS);
    abrir();
    await linha("Espada longa");

    fireEvent.change(screen.getByLabelText("Categoria"), { target: { value: "armas-brancas" } });

    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: "Elmo de cavaleiro" })).not.toBeInTheDocument());
    expect(ultimoGet(fetchFalso)).toContain("categoria=armas-brancas");
  });

  it("filtro 'Estado' e ordenação vão no pedido", async () => {
    const fetchFalso = apiDosPontos(PONTOS);
    abrir();
    await linha("Espada longa");

    fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "false" } });
    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: "Espada longa" })).not.toBeInTheDocument());

    fireEvent.change(screen.getByLabelText("Ordenar por"), { target: { value: "-updatedAt" } });
    await vi.waitFor(() => {
      expect(ultimoGet(fetchFalso)).toContain("publicado=false");
      expect(ultimoGet(fetchFalso)).toContain("sort=-updatedAt");
    });
  });

  it("pesquisa (pede à API com q) e 'Limpar filtros' quando não há resultados", async () => {
    const fetchFalso = apiDosPontos(PONTOS);
    abrir();
    await linha("Espada longa");

    fireEvent.change(screen.getByLabelText("Pesquisar"), { target: { value: "lança" } });

    expect(await screen.findByText("Nenhum ponto encontrado.")).toBeInTheDocument();
    expect(ultimoGet(fetchFalso)).toContain("q=lan%C3%A7a");

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(await screen.findByRole("cell", { name: "Espada longa" })).toBeInTheDocument();
    expect(screen.getByLabelText("Pesquisar")).toHaveValue("");
  });

  it("mudar um filtro volta à página 1", async () => {
    const fetchFalso = apiDosPontos(PONTOS, { totalPaginas: 2 });
    abrir();
    await linha("Espada longa");

    fireEvent.click(screen.getByRole("button", { name: "Seguinte" }));
    expect(await screen.findByText("Página 2 de 2")).toBeInTheDocument();
    expect(ultimoGet(fetchFalso)).toContain("page=2");

    fireEvent.change(screen.getByLabelText("Categoria"), { target: { value: "armaduras" } });
    expect(await screen.findByText("Página 1 de 2")).toBeInTheDocument();
    expect(ultimoGet(fetchFalso)).toContain("page=1");
  });

  it("sem pontos mostra 'Ainda não há pontos.'", async () => {
    apiDosPontos([]);
    abrir();

    expect(await screen.findByText("Ainda não há pontos.")).toBeInTheDocument();
  });

  it("erro ao carregar mostra 'Tentar outra vez'", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => resposta(500, { erro: "Erro interno do servidor" })),
    );
    abrir();

    expect(await screen.findByText("Erro interno do servidor")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar outra vez" })).toBeInTheDocument();
  });

  it("'Novo ponto' e 'Editar' levam ao formulário do ponto", async () => {
    apiDosPontos(PONTOS);
    abrir();

    expect(screen.getByRole("link", { name: "Novo ponto" })).toHaveAttribute("href", "/backoffice/pontos/novo");
    expect(await screen.findByRole("link", { name: "Editar Espada longa" })).toHaveAttribute(
      "href",
      "/backoffice/pontos/p1",
    );
  });
});

describe("Backoffice: publicar e remover pontos", () => {
  it("Gestor publica um rascunho", async () => {
    const fetchFalso = apiDosPontos(PONTOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Publicar Elmo de cavaleiro" }));

    expect(await screen.findByText("“Elmo de cavaleiro” publicado.")).toBeInTheDocument();
    const [url, patch] = pedidos(fetchFalso, "PATCH")[0];
    expect(url).toBe("/api/pontos/p2/publicacao");
    expect(JSON.parse(String(patch?.body))).toEqual({ publicado: true });
    expect(within(await linha("Elmo de cavaleiro")).getByText("Publicado")).toBeInTheDocument();
  });

  it("remover pede confirmação: Cancelar e Esc não apagam", async () => {
    const fetchFalso = apiDosPontos(PONTOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Remover Espada longa" }));
    const caixa = screen.getByRole("alertdialog", { name: "Remover o ponto “Espada longa”?" });
    expect(within(caixa).getByRole("button", { name: "Cancelar" })).toHaveFocus();

    fireEvent.click(within(caixa).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remover Espada longa" }));
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    expect(pedidos(fetchFalso, "DELETE")).toHaveLength(0);
  });

  it("remover com 'Sim, remover': DELETE, mensagem e o ponto sai da lista", async () => {
    const fetchFalso = apiDosPontos(PONTOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Remover Espada longa" }));
    fireEvent.click(screen.getByRole("button", { name: "Sim, remover" }));

    expect(await screen.findByText("Ponto “Espada longa” removido.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "DELETE")[0][0]).toBe("/api/pontos/p1");
    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: "Espada longa" })).not.toBeInTheDocument());
  });

  it("se a API recusar, a mensagem de erro aparece", async () => {
    apiDosPontos(PONTOS, { erros: { DELETE: [403, { erro: "Não tens permissão." }] } });
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: "Remover Espada longa" }));
    fireEvent.click(screen.getByRole("button", { name: "Sim, remover" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não tens permissão.");
    expect(screen.getByRole("cell", { name: "Espada longa" })).toBeInTheDocument();
  });
});

describe("Backoffice: pontos com o perfil Utilizador", () => {
  it("não vê Publicar nem Remover, e só edita rascunhos", async () => {
    apiDosPontos(PONTOS);
    abrir("utilizador");

    const publicado = within(await linha("Espada longa"));
    expect(publicado.queryByRole("link", { name: "Editar Espada longa" })).not.toBeInTheDocument();
    expect(publicado.getByText("Só um Gestor edita")).toBeInTheDocument();

    const rascunho = within(await linha("Elmo de cavaleiro"));
    expect(rascunho.getByRole("link", { name: "Editar Elmo de cavaleiro" })).toBeInTheDocument();
    // Pode descarregar o QR Code (Utilizador+, RF13)
    expect(rascunho.getByRole("link", { name: "Descarregar QR Code de Elmo de cavaleiro" })).toBeInTheDocument();

    expect(screen.queryByRole("button", { name: /^Publicar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Remover/ })).not.toBeInTheDocument();
  });
});