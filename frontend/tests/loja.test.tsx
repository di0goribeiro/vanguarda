import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import { textoStock, type Produto } from "../src/types/produto";
import { sessaoFalsa } from "./sessaoFalsa";

const ELMO: Produto = {
  _id: "p1",
  nome: "Mini elmo",
  descricao: "Réplica em metal, 12 cm.",
  categoria: "replicas",
  imagem: { url: "/uploads/elmo.jpg", creditos: "Foto do museu" },
  preco: 29.9,
  stock: 2,
  publicado: true,
};

const CATALOGO: Produto = {
  _id: "p2",
  nome: "Catálogo do museu",
  descricao: "Livro ilustrado com 120 páginas.",
  categoria: "livros",
  preco: 18,
  stock: 30,
  publicado: true,
};

const POSTER: Produto = {
  _id: "p3",
  nome: "Poster da besta",
  descricao: "Ainda não está à venda.",
  categoria: "postais",
  preco: 9,
  stock: 10,
  publicado: false,
};

function resposta(status: number, corpo: object) {
  return new Response(JSON.stringify(corpo), { status });
}

interface Opcoes {
  produtos?: Produto[];
  totalPaginas?: number;
  status?: number; // resposta forçada nos pedidos dos produtos (ex.: 500)
}

// API falsa como a de um Gestor com sessão: devolve rascunhos se a loja não pedir publicado=true
function apiFalsa(opcoes: Opcoes = {}) {
  const produtos = opcoes.produtos ?? [ELMO, CATALOGO, POSTER];

  const fetchFalso = vi.fn(async (url: string) => {
    const { pathname, searchParams } = new URL(url, "http://localhost");

    if (pathname.startsWith("/api/produtos") && opcoes.status) {
      return resposta(opcoes.status, { erro: "Erro interno do servidor" });
    }
    if (pathname === "/api/produtos") {
      const categoria = searchParams.get("categoria");
      const q = searchParams.get("q")?.toLowerCase() ?? "";
      const lista = produtos.filter(
        (p) =>
          (searchParams.get("publicado") !== "true" || p.publicado) &&
          (!categoria || p.categoria === categoria) &&
          p.nome.toLowerCase().includes(q),
      );
      return resposta(200, {
        produtos: lista,
        total: lista.length,
        pagina: Number(searchParams.get("page")),
        limite: 12,
        totalPaginas: opcoes.totalPaginas ?? 1,
      });
    }
    const produto = produtos.find((p) => pathname === `/api/produtos/${p._id}`);
    if (produto) return resposta(200, { produto });
    return resposta(404, { erro: "Não encontrado." });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

type FetchFalso = ReturnType<typeof apiFalsa>;

// Pedidos feitos aos produtos (os outros são da visita)
function pedidos(fetchFalso: FetchFalso) {
  return fetchFalso.mock.calls
    .map(([url]) => new URL(url, "http://localhost"))
    .filter((url) => url.pathname.startsWith("/api/produtos"));
}

// Filtros do último pedido da lista
function ultimosFiltros(fetchFalso: FetchFalso) {
  return Object.fromEntries(pedidos(fetchFalso).at(-1)!.searchParams);
}

// Abre o endereço como visitante (sem sessão) ou com a sessão de um Gestor
function abrir(endereco: string, comSessao = false) {
  const user = comSessao
    ? { _id: "1", nome: "Gestor", username: "gestor.demo", email: "g@example.com", perfil: "gestor" as const, estado: "ativa" as const }
    : null;

  render(
    <MemoryRouter initialEntries={[endereco]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Guia: loja (T49)", () => {
  it("mostra os produtos com preço, descrição e link para a página do produto", async () => {
    const fetchFalso = apiFalsa();
    abrir("/guia/loja");

    const elmo = await screen.findByRole("link", { name: /Mini elmo/ });
    expect(elmo).toHaveAttribute("href", "/guia/loja/p1");
    expect(elmo).toHaveTextContent("29,90 €");
    expect(elmo).toHaveTextContent("Réplica em metal, 12 cm.");
    expect(screen.getByText("2 produtos")).toBeInTheDocument();
    expect(ultimosFiltros(fetchFalso)).toEqual({ publicado: "true", page: "1", limit: "12", sort: "preco" });
  });

  it("produtos em rascunho não aparecem, nem a um Gestor com sessão", async () => {
    apiFalsa();
    abrir("/guia/loja", true);

    expect(await screen.findByText("Mini elmo")).toBeInTheDocument();
    expect(screen.queryByText("Poster da besta")).not.toBeInTheDocument();
  });

  it("avisa quando há poucas unidades; com stock normal não diz nada", async () => {
    apiFalsa();
    abrir("/guia/loja");

    expect(await screen.findByRole("link", { name: /Mini elmo/ })).toHaveTextContent("Últimas 2 unidades");
    expect(screen.getByRole("link", { name: /Catálogo do museu/ })).not.toHaveTextContent("Disponível");
  });

  it("filtra por categoria", async () => {
    const fetchFalso = apiFalsa();
    abrir("/guia/loja");
    await screen.findByText("Mini elmo");

    fireEvent.change(screen.getByLabelText("Categoria"), { target: { value: "livros" } });

    expect(await screen.findByText("1 produto")).toBeInTheDocument();
    expect(screen.getByText("Catálogo do museu")).toBeInTheDocument();
    expect(screen.queryByText("Mini elmo")).not.toBeInTheDocument();
    expect(ultimosFiltros(fetchFalso).categoria).toBe("livros");
  });

  it("pesquisa depois de parar de escrever, com um só pedido", async () => {
    const fetchFalso = apiFalsa();
    abrir("/guia/loja");
    await screen.findByText("Mini elmo");

    const caixa = screen.getByLabelText("Pesquisar produtos");
    fireEvent.change(caixa, { target: { value: "catá" } });
    fireEvent.change(caixa, { target: { value: " catálogo " } });

    expect(await screen.findByText("1 produto")).toBeInTheDocument();
    expect(ultimosFiltros(fetchFalso).q).toBe("catálogo");
    expect(pedidos(fetchFalso)).toHaveLength(2); // o da abertura e o da pesquisa
  });

  it("ordena por preço e por nome", async () => {
    const fetchFalso = apiFalsa();
    abrir("/guia/loja");
    await screen.findByText("Mini elmo");

    for (const ordem of ["-preco", "nome"]) {
      fireEvent.change(screen.getByLabelText("Ordenar"), { target: { value: ordem } });
      await waitFor(() => expect(ultimosFiltros(fetchFalso).sort).toBe(ordem));
    }
  });

  it("muda de página, e um filtro novo volta à página 1", async () => {
    const fetchFalso = apiFalsa({ totalPaginas: 2 });
    abrir("/guia/loja");

    fireEvent.click(await screen.findByRole("button", { name: "Seguinte" }));
    expect(await screen.findByText("Página 2 de 2")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Categoria"), { target: { value: "replicas" } });
    await waitFor(() => expect(ultimosFiltros(fetchFalso)).toMatchObject({ page: "1", categoria: "replicas" }));
  });

  it("sem resultados: avisa e Limpar filtros mostra tudo outra vez", async () => {
    apiFalsa();
    abrir("/guia/loja");
    await screen.findByText("Mini elmo");

    fireEvent.change(screen.getByLabelText("Pesquisar produtos"), { target: { value: "canhão" } });
    expect(await screen.findByText("Nenhum produto encontrado.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(await screen.findByText("Mini elmo")).toBeInTheDocument();
    expect(screen.getByLabelText("Pesquisar produtos")).toHaveValue("");
  });

  it("loja vazia: avisa, sem botão de limpar filtros", async () => {
    apiFalsa({ produtos: [] });
    abrir("/guia/loja");

    expect(await screen.findByText("A loja ainda não tem produtos. Volta mais tarde.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
  });

  it("erro da API: mostra a mensagem e Tentar outra vez repete o pedido", async () => {
    const fetchFalso = apiFalsa({ status: 500 });
    abrir("/guia/loja");

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");
    fireEvent.click(screen.getByRole("button", { name: "Tentar outra vez" }));

    await waitFor(() => expect(pedidos(fetchFalso)).toHaveLength(2));
  });
});

describe("Guia: página do produto (T49)", () => {
  it("abre a partir do cartão e mostra os dados e a fonte da imagem (RNF14)", async () => {
    apiFalsa();
    abrir("/guia/loja");

    fireEvent.click(await screen.findByRole("link", { name: /Mini elmo/ }));

    expect(await screen.findByRole("heading", { level: 1, name: "Mini elmo" })).toBeInTheDocument();
    expect(screen.getByText("Réplicas")).toBeInTheDocument();
    expect(screen.getByText("29,90 €")).toBeInTheDocument();
    expect(screen.getByText("Últimas 2 unidades")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Imagem de Mini elmo" })).toHaveAttribute("src", "/uploads/elmo.jpg");
    expect(screen.getByText("Fonte: Foto do museu")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Loja" })).toHaveAttribute("href", "/guia/loja");
  });

  it("se a imagem não existir, esconde-a", async () => {
    apiFalsa();
    abrir("/guia/loja/p1");

    fireEvent.error(await screen.findByRole("img", { name: "Imagem de Mini elmo" }));
    expect(screen.queryByRole("img", { name: "Imagem de Mini elmo" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Mini elmo" })).toBeInTheDocument();
  });

  it("produto que não existe: Produto não encontrado", async () => {
    apiFalsa();
    abrir("/guia/loja/p9");

    expect(await screen.findByRole("heading", { level: 1, name: "Produto não encontrado" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a loja" })).toHaveAttribute("href", "/guia/loja");
  });

  it("um rascunho não abre, nem a um Gestor com sessão", async () => {
    apiFalsa();
    abrir("/guia/loja/p3", true);

    expect(await screen.findByRole("heading", { level: 1, name: "Produto não encontrado" })).toBeInTheDocument();
    expect(screen.queryByText("Poster da besta")).not.toBeInTheDocument();
  });

  it("erro do servidor: mostra a mensagem", async () => {
    apiFalsa({ status: 500 });
    abrir("/guia/loja/p1");

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");
  });
});

describe("textoStock", () => {
  it.each([
    [0, "Esgotado"],
    [1, "Última unidade"],
    [5, "Últimas 5 unidades"],
    [6, "Disponível"],
  ])("stock %i: %s", (stock, texto) => {
    expect(textoStock(stock)).toBe(texto);
  });
});