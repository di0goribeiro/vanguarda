import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Layout, Ponto } from "../src/types/ponto";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const PUBLICADO: Layout = {
  modelo: "destaque",
  seccoes: [
    { tipo: "descricao", visivel: true },
    { tipo: "galeria", visivel: true },
    { tipo: "video", visivel: true },
    { tipo: "documentos", visivel: true },
  ],
};

// Rascunho diferente do publicado: lado a lado e documentos ocultos
const RASCUNHO: Layout = {
  modelo: "lado-a-lado",
  seccoes: [
    { tipo: "descricao", visivel: true },
    { tipo: "galeria", visivel: true },
    { tipo: "video", visivel: true },
    { tipo: "documentos", visivel: false },
  ],
};

const ESPADA: Ponto = {
  _id: "p1",
  titulo: "Espada longa",
  descricao: "Espada de lâmina reta e dois gumes, com punho comprido.",
  categoria: "armas-brancas",
  sala: { _id: "s1", nome: "Sala 1 · Idade Média", piso: 0 },
  imagem: { url: "/uploads/espada.jpg", creditos: "Wikimedia Commons, domínio público" },
  galeria: [{ url: "/uploads/punho.jpg", creditos: "Foto de Ana Silva, CC BY 4.0" }],
  videoUrl: "https://www.youtube.com/watch?v=abc",
  documentos: [{ nome: "Ficha da espada", url: "/uploads/ficha.pdf" }],
  publicado: true,
  layoutPublicado: PUBLICADO,
};

function resposta(status: number, corpo: object) {
  return new Response(JSON.stringify(corpo), { status });
}

const igual = (a: Layout, b: Layout) => JSON.stringify(a) === JSON.stringify(b);

// API falsa: o ponto e os dois layouts em memória (GET, PUT, POST publicar).
// erros: resposta de erro forçada para um método das rotas do layout (ex.: "PUT").
function apiFalsa(
  opcoes: { ponto?: Ponto; rascunho?: Layout; erros?: Record<string, [number, object]> } = {},
) {
  const ponto = opcoes.ponto ?? ESPADA;
  let rascunho = opcoes.rascunho ?? RASCUNHO;
  let publicado = ponto.layoutPublicado ?? PUBLICADO;
  const layouts = () => ({ layoutRascunho: rascunho, layoutPublicado: publicado, porPublicar: !igual(rascunho, publicado) });

  const fetchFalso = vi.fn(async (url: string, pedido?: RequestInit) => {
    const metodo = pedido?.method ?? "GET";
    const { pathname } = new URL(url, "http://localhost");
    const corpo = typeof pedido?.body === "string" ? JSON.parse(pedido.body) : null;

    const forcado = opcoes.erros?.[metodo];
    if (forcado && pathname.includes("/layout")) return resposta(...forcado);

    if (pathname === `/api/pontos/${ponto._id}` && metodo === "GET") return resposta(200, { ponto });
    if (pathname === `/api/pontos/${ponto._id}/layout`) {
      if (metodo === "GET") return resposta(200, layouts());
      if (metodo === "PUT") {
        rascunho = corpo;
        return resposta(200, layouts());
      }
    }
    if (pathname === `/api/pontos/${ponto._id}/layout/publicar` && metodo === "POST") {
      publicado = rascunho;
      return resposta(200, layouts());
    }
    return resposta(404, { erro: "Ponto não encontrado." });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Pedidos feitos com um método a um url que acaba em "fim"
function pedidos(fetchFalso: ReturnType<typeof apiFalsa>, metodo: string, fim: string) {
  return fetchFalso.mock.calls.filter(([u, o]) => (o?.method ?? "GET") === metodo && u.endsWith(fim));
}

function abrir(caminho = "/backoffice/pontos/p1/layout", perfil: Perfil = "gestor") {
  const user = {
    _id: "1",
    nome: "Marta Gomes",
    username: `${perfil}.demo`,
    email: "m@example.com",
    perfil,
    estado: "ativa" as const,
  };
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

// Espera que o ecrã esteja pronto
async function esperarEcra() {
  await screen.findByRole("heading", { name: "Layout da página" });
}

// Nomes das secções na lista, pela ordem (ex.: "1. Descrição")
function ordemDaLista() {
  return within(screen.getByRole("list", { name: "Secções (ordem e visibilidade)" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent?.match(/^\d\. \p{L}+/u)?.[0]);
}

// Títulos das secções na pré-visualização, pela ordem
function titulosNaPrevia() {
  const previa = screen.getByRole("region", { name: "Pré-visualização" });
  return within(previa)
    .getAllByRole("heading", { level: 2 })
    .map((h) => h.textContent)
    .filter((t) => t !== "Pré-visualização");
}

const pagina = () => screen.getByRole("article");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Ecrã do layout: abrir", () => {
  it("mostra o rascunho: modelo, secções por ordem e aviso de rascunho por publicar", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    expect(screen.getByRole("link", { name: "← Espada longa" })).toHaveAttribute("href", "/backoffice/pontos/p1");
    expect(screen.getByRole("radio", { name: "Imagem e texto lado a lado" })).toBeChecked();
    expect(ordemDaLista()).toEqual(["1. Descrição", "2. Galeria", "3. Vídeo", "4. Documentos"]);
    expect(screen.getByText("Rascunho por publicar")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Mostrar Documentos" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Mostrar Galeria" })).toBeChecked();
  });

  it("a descrição é fixa: não tem botão para ocultar", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    expect(screen.getByText("Fixa")).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Mostrar Descrição" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("switch")).toHaveLength(3);
  });

  it("sem alterações ao publicado mostra 'Publicado' e o Publicar fica desativado", async () => {
    apiFalsa({ rascunho: PUBLICADO });
    abrir();
    await esperarEcra();

    expect(screen.getByText("Publicado")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publicar layout" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Guardar rascunho" })).toBeDisabled();
    expect(screen.getByText("É assim que o visitante vê a página.")).toBeInTheDocument();
  });

  it("ponto que não existe mostra erro", async () => {
    apiFalsa();
    abrir("/backoffice/pontos/nao-existe/layout");

    expect(await screen.findByText("Este ponto não existe ou foi removido.")).toBeInTheDocument();
  });
});

describe("Ecrã do layout: pré-visualização (RF18)", () => {
  it("mostra o ponto com o modelo e as secções visíveis do rascunho", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    expect(pagina()).toHaveClass("lado-a-lado");
    expect(within(pagina()).getByRole("heading", { level: 1, name: "Espada longa" })).toBeInTheDocument();
    expect(within(pagina()).getByText("Fonte: Wikimedia Commons, domínio público")).toBeInTheDocument();
    // Documentos estão ocultos no rascunho
    expect(titulosNaPrevia()).toEqual(["Descrição", "Galeria", "Vídeo"]);
    expect(within(pagina()).getByRole("link", { name: "Ver vídeo no YouTube" })).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("imagem da galeria que não carrega fica escondida", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    const imagem = within(pagina()).getByRole("img", { name: "Espada longa, imagem 1 da galeria" });
    fireEvent.error(imagem); // o browser não encontrou o ficheiro
    expect(within(pagina()).queryByRole("img", { name: "Espada longa, imagem 1 da galeria" })).not.toBeInTheDocument();
  });
  
  it("muda logo ao escolher o modelo, antes de guardar", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    fireEvent.click(screen.getByRole("radio", { name: "Imagem em destaque" }));

    expect(pagina()).toHaveClass("destaque");
    expect(screen.getByText("Alterações por guardar")).toBeInTheDocument();
  });

  it("descer e subir mudam a ordem na lista e na pré-visualização", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    fireEvent.click(screen.getByRole("button", { name: "Descer Descrição" }));
    expect(ordemDaLista()).toEqual(["1. Galeria", "2. Descrição", "3. Vídeo", "4. Documentos"]);
    expect(titulosNaPrevia()).toEqual(["Galeria", "Descrição", "Vídeo"]);

    fireEvent.click(screen.getByRole("button", { name: "Subir Vídeo" }));
    expect(ordemDaLista()).toEqual(["1. Galeria", "2. Vídeo", "3. Descrição", "4. Documentos"]);
  });

  it("a primeira secção não sobe e a última não desce", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    expect(screen.getByRole("button", { name: "Subir Descrição" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Descer Documentos" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Descer Descrição" })).toBeEnabled();
  });

  it("ocultar e mostrar secções muda a pré-visualização", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    fireEvent.click(screen.getByRole("switch", { name: "Mostrar Vídeo" }));
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar Documentos" }));

    expect(titulosNaPrevia()).toEqual(["Descrição", "Galeria", "Documentos"]);
    expect(within(pagina()).getByRole("link", { name: "Ficha da espada (PDF)" })).toHaveAttribute("href", "/uploads/ficha.pdf");
  });

  it("secção sem conteúdo fica marcada e não aparece na pré-visualização", async () => {
    apiFalsa({ ponto: { ...ESPADA, galeria: [], videoUrl: "" } });
    abrir();
    await esperarEcra();

    expect(screen.getAllByText("· sem conteúdo")).toHaveLength(2);
    expect(titulosNaPrevia()).toEqual(["Descrição"]);
  });

  it("os botões Telemóvel e PC mudam a moldura", async () => {
    apiFalsa();
    abrir();
    await esperarEcra();

    const telemovel = screen.getByRole("button", { name: "Telemóvel" });
    const pc = screen.getByRole("button", { name: "PC" });
    expect(telemovel).toHaveAttribute("aria-pressed", "true");
    expect(pagina().closest(".previa")).toHaveClass("telemovel");

    fireEvent.click(pc);

    expect(pc).toHaveAttribute("aria-pressed", "true");
    expect(telemovel).toHaveAttribute("aria-pressed", "false");
    expect(pagina().closest(".previa")).toHaveClass("pc");
  });
});

describe("Ecrã do layout: guardar e publicar", () => {
  it("guardar envia só o rascunho (PUT) e não publica", async () => {
    const fetchFalso = apiFalsa({ rascunho: PUBLICADO });
    abrir();
    await esperarEcra();

    fireEvent.click(screen.getByRole("button", { name: "Descer Descrição" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar rascunho" }));

    expect(await screen.findByText(/Rascunho guardado/)).toBeInTheDocument();
    const [put] = pedidos(fetchFalso, "PUT", "/api/pontos/p1/layout");
    expect(JSON.parse(put[1]?.body as string)).toEqual({
      modelo: "destaque",
      seccoes: [
        { tipo: "galeria", visivel: true },
        { tipo: "descricao", visivel: true },
        { tipo: "video", visivel: true },
        { tipo: "documentos", visivel: true },
      ],
    });
    expect(pedidos(fetchFalso, "POST", "/layout/publicar")).toHaveLength(0);
    expect(screen.getByText("Rascunho por publicar")).toBeInTheDocument();
    expect(screen.getByText("Mostra o rascunho. O visitante ainda vê o layout publicado.")).toBeInTheDocument();
  });

  it("o gestor publica o rascunho guardado", async () => {
    const fetchFalso = apiFalsa();
    abrir();
    await esperarEcra();

    fireEvent.click(screen.getByRole("button", { name: "Publicar layout" }));

    expect(await screen.findByText("Layout publicado. O visitante já vê a página assim.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "POST", "/api/pontos/p1/layout/publicar")).toHaveLength(1);
    expect(pedidos(fetchFalso, "PUT", "/layout")).toHaveLength(0);
    expect(screen.getByText("Publicado")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publicar layout" })).toBeDisabled();
  });

  it("publicar com alterações por guardar guarda primeiro e depois publica", async () => {
    const fetchFalso = apiFalsa();
    abrir();
    await esperarEcra();

    fireEvent.click(screen.getByRole("radio", { name: "Imagem em destaque" }));
    fireEvent.click(screen.getByRole("button", { name: "Publicar layout" }));

    await screen.findByText("Layout publicado. O visitante já vê a página assim.");
    const metodos = fetchFalso.mock.calls.filter(([u]) => u.includes("/layout")).map(([, o]) => o?.method ?? "GET");
    expect(metodos).toEqual(["GET", "PUT", "POST"]);
    expect(screen.getByText("Publicado")).toBeInTheDocument();
  });

  it("o utilizador guarda o rascunho mas não vê o botão Publicar", async () => {
    const fetchFalso = apiFalsa();
    abrir(undefined, "utilizador");
    await esperarEcra();

    expect(screen.queryByRole("button", { name: "Publicar layout" })).not.toBeInTheDocument();
    expect(screen.getByText(/Um Gestor ou Administrador publica o layout/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: "Mostrar Galeria" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar rascunho" }));

    expect(await screen.findByText(/quando um Gestor publicar/)).toBeInTheDocument();
    expect(pedidos(fetchFalso, "PUT", "/layout")).toHaveLength(1);
  });

  it("mostra o erro da API e mantém as alterações", async () => {
    apiFalsa({ erros: { PUT: [400, { erro: "A descrição não pode ser ocultada." }] } });
    abrir();
    await esperarEcra();

    fireEvent.click(screen.getByRole("radio", { name: "Imagem em destaque" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar rascunho" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("A descrição não pode ser ocultada.");
    expect(screen.getByRole("radio", { name: "Imagem em destaque" })).toBeChecked();
    expect(screen.getByText("Alterações por guardar")).toBeInTheDocument();
  });
});

describe("Editar ponto", () => {
  it("tem o link 'Layout da página' que abre este ecrã", async () => {
    apiFalsa();
    abrir("/backoffice/pontos/p1");

    const link = await screen.findByRole("link", { name: "Layout da página" });
    expect(link).toHaveAttribute("href", "/backoffice/pontos/p1/layout");

    fireEvent.click(link);
    await esperarEcra();
    expect(screen.getByRole("radio", { name: "Imagem e texto lado a lado" })).toBeChecked();
  });
});