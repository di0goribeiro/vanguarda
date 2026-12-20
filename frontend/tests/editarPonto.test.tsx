import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { DadosPonto, Ponto } from "../src/types/ponto";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const SALA_1 = { _id: "s1", nome: "Sala 1 · Idade Média", piso: 0 };
const SALA_2 = { _id: "s2", nome: "Sala 2 · Armaduras", piso: 1 };

const ESPADA: Ponto = {
  _id: "p1",
  titulo: "Espada longa",
  descricao: "Espada de lâmina reta e dois gumes, com punho comprido.",
  categoria: "armas-brancas",
  sala: SALA_1,
  imagem: { url: "/uploads/espada.jpg", creditos: "Wikimedia Commons, domínio público" },
  galeria: [{ url: "/uploads/punho.jpg", creditos: "Foto de Ana Silva, CC BY 4.0" }],
  videoUrl: "https://www.youtube.com/watch?v=abc",
  documentos: [{ nome: "Ficha da espada", url: "/uploads/ficha.pdf" }],
  publicado: false,
};

function resposta(status: number, corpo: object | null) {
  return new Response(corpo === null ? null : JSON.stringify(corpo), { status });
}

// API falsa: salas, um ponto em memória (GET, POST, PUT, PATCH) e uploads.
// erros: resposta de erro forçada para um método de /api/pontos (ex.: "PUT").
function apiFalsa(inicial: Ponto | null, opcoes: { erros?: Record<string, [number, object]> } = {}) {
  let ponto = inicial ? { ...inicial } : null;

  const fetchFalso = vi.fn(async (url: string, pedido?: RequestInit) => {
    const metodo = pedido?.method ?? "GET";
    const { pathname } = new URL(url, "http://localhost");
    const corpo = typeof pedido?.body === "string" ? JSON.parse(pedido.body) : null;
    const forcado = opcoes.erros?.[metodo];
    if (forcado && pathname.startsWith("/api/pontos")) return resposta(...forcado);

    if (pathname === "/api/salas") {
      return resposta(200, { salas: [SALA_1, SALA_2], total: 2, pagina: 1, limite: 50, totalPaginas: 1 });
    }
    if (pathname === "/api/uploads/imagens") return resposta(201, { url: "/uploads/nova.jpg" });
    if (pathname === "/api/uploads/documentos") return resposta(201, { url: "/uploads/novo.pdf" });

    // A API devolve a sala com nome e piso
    const comSala = (dados: DadosPonto) => ({ ...dados, sala: dados.sala === "s2" ? SALA_2 : SALA_1 });

    if (metodo === "POST" && pathname === "/api/pontos") {
      ponto = { ...comSala(corpo), _id: "p9", publicado: false };
      return resposta(201, { ponto });
    }
    if (ponto && pathname === `/api/pontos/${ponto._id}`) {
      if (metodo === "GET") return resposta(200, { ponto });
      if (metodo === "PUT") {
        ponto = { ...ponto, ...comSala(corpo) };
        return resposta(200, { ponto });
      }
    }
    if (ponto && metodo === "PATCH" && pathname === `/api/pontos/${ponto._id}/publicacao`) {
      ponto = { ...ponto, publicado: corpo.publicado };
      return resposta(200, { ponto });
    }
    return resposta(404, { erro: "Ponto não encontrado." });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Pedidos feitos com um método a um url que começa por "inicio"
function pedidos(fetchFalso: ReturnType<typeof apiFalsa>, metodo: string, inicio = "/api/pontos") {
  return fetchFalso.mock.calls.filter(([u, o]) => (o?.method ?? "GET") === metodo && u.startsWith(inicio));
}

const corpoDe = (chamada: [string, RequestInit?]) => JSON.parse(chamada[1]?.body as string);

function abrir(caminho: string, perfil: Perfil = "gestor") {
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

const escrever = (rotulo: string, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });

// Espera que o formulário e a lista de salas estejam prontos
async function esperarFormulario() {
  await screen.findByRole("option", { name: SALA_2.nome });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Novo ponto", () => {
  it("abre vazio, sem QR Code nem Publicar", async () => {
    apiFalsa(null);
    abrir("/backoffice/pontos/novo");
    await esperarFormulario();

    expect(screen.getByRole("heading", { name: "Novo ponto" })).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveValue("");
    expect(screen.queryByText("QR Code do ponto")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publicar" })).not.toBeInTheDocument();
  });

  it("valida no browser e não envia com dados em falta", async () => {
    const fetchFalso = apiFalsa(null);
    abrir("/backoffice/pontos/novo");
    await esperarFormulario();

    escrever("Título", "Espada longa");
    fireEvent.click(screen.getByRole("button", { name: "Criar ponto" }));

    expect(await screen.findByText("Escolhe a sala.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "POST")).toHaveLength(0);
  });

  it("cria o ponto e passa para o modo editar com o QR Code", async () => {
    const fetchFalso = apiFalsa(null);
    abrir("/backoffice/pontos/novo");
    await esperarFormulario();

    escrever("Título", "Elmo de cavaleiro");
    escrever("Sala", "s2");
    escrever("Categoria", "armaduras");
    escrever("Descrição", "Elmo fechado do século XV.");
    fireEvent.click(screen.getByRole("button", { name: "Criar ponto" }));

    expect(await screen.findByText("Ponto criado em rascunho.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Editar: Elmo de cavaleiro" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "QR Code de Elmo de cavaleiro" })).toHaveAttribute("src", "/api/pontos/p9/qrcode");
    expect(corpoDe(pedidos(fetchFalso, "POST")[0])).toMatchObject({
      titulo: "Elmo de cavaleiro",
      sala: "s2",
      categoria: "armaduras",
      imagem: { url: "", creditos: "" },
      galeria: [],
      videoUrl: "",
      documentos: [],
    });
  });
});

describe("Editar ponto", () => {
  it("carrega os dados do ponto", async () => {
    apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    expect(screen.getByRole("heading", { name: "Editar: Espada longa" })).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveValue("Espada longa");
    expect(screen.getByLabelText("Sala")).toHaveValue("s1");
    expect(screen.getByLabelText("Categoria")).toHaveValue("armas-brancas");
    expect(screen.getByLabelText("Link de vídeo (YouTube)")).toHaveValue("https://www.youtube.com/watch?v=abc");
    expect(screen.getByLabelText("Nome do documento 1")).toHaveValue("Ficha da espada");
    expect(screen.getByLabelText("Fonte e licença da imagem 1")).toHaveValue("Foto de Ana Silva, CC BY 4.0");
    expect(screen.getByText("Rascunho")).toBeInTheDocument();
  });

  it("guarda com PUT e mostra a confirmação", async () => {
    const fetchFalso = apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    escrever("Título", "Espada de duas mãos");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Ponto guardado.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Editar: Espada de duas mãos" })).toBeInTheDocument();
    const corpo = corpoDe(pedidos(fetchFalso, "PUT")[0]);
    expect(corpo).toMatchObject({ titulo: "Espada de duas mãos", sala: "s1", documentos: ESPADA.documentos });
    expect(corpo).not.toHaveProperty("publicado");
  });

  it("imagem sem fonte e licença não é enviada (RNF14)", async () => {
    const fetchFalso = apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    escrever("Fonte e licença da imagem", "");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Indica a fonte e a licença da imagem.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "PUT")).toHaveLength(0);
  });

  it("recusa vídeo que não é do YouTube", async () => {
    const fetchFalso = apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    escrever("Link de vídeo (YouTube)", "http://exemplo.com/video");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("O vídeo tem de ser um link https do YouTube")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "PUT")).toHaveLength(0);
  });

  it("mostra os erros da API em cada campo", async () => {
    apiFalsa(ESPADA, {
      erros: { PUT: [400, { erro: "Dados inválidos.", erros: [{ campo: "titulo", mensagem: "Título repetido." }] }] },
    });
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Título repetido.")).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveAttribute("aria-invalid", "true");
  });

  it("ponto que não existe mostra erro", async () => {
    apiFalsa(null);
    abrir("/backoffice/pontos/nao-existe");

    expect(await screen.findByText("Este ponto não existe ou foi removido.")).toBeInTheDocument();
  });
});

describe("Uploads do ponto", () => {
  it("adiciona um PDF com o nome do ficheiro", async () => {
    const fetchFalso = apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    const pdf = new File(["%PDF-1.4"], "historia-da-espada.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Adicionar documento PDF"), { target: { files: [pdf] } });

    expect(await screen.findByLabelText("Nome do documento 2")).toHaveValue("historia-da-espada");
    expect(pedidos(fetchFalso, "POST", "/api/uploads/documentos")).toHaveLength(1);
  });

  it("recusa um ficheiro que não é PDF sem o enviar", async () => {
    const fetchFalso = apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    const imagem = new File(["x"], "foto.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Adicionar documento PDF"), { target: { files: [imagem] } });

    expect(await screen.findByText("Só são aceites documentos PDF.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "POST", "/api/uploads")).toHaveLength(0);
  });

  it("adiciona e remove imagens da galeria; sem créditos não guarda (RNF14)", async () => {
    const fetchFalso = apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    const foto = new File(["x"], "bainha.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Adicionar imagem à galeria"), { target: { files: [foto] } });
    expect(await screen.findByLabelText("Fonte e licença da imagem 2")).toHaveValue("");

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Indica a fonte e a licença da imagem.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "PUT")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Remover imagem 2 da galeria" }));
    expect(screen.queryByLabelText("Fonte e licença da imagem 2")).not.toBeInTheDocument();
  });

  it("imagem da galeria que não carrega mostra 'Sem imagem'", async () => {
    apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    fireEvent.error(screen.getByRole("img", { name: "Imagem 1 da galeria" })); // o browser não encontrou o ficheiro
    expect(screen.queryByRole("img", { name: "Imagem 1 da galeria" })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Sem imagem" })).toBeInTheDocument();
    // Os créditos e o botão Remover continuam lá
    expect(screen.getByLabelText("Fonte e licença da imagem 1")).toHaveValue("Foto de Ana Silva, CC BY 4.0");
    expect(screen.getByRole("button", { name: "Remover imagem 1 da galeria" })).toBeInTheDocument();
  });
});

describe("QR Code e publicar", () => {
  it("link para descarregar o QR Code em PNG", async () => {
    apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    const lado = screen.getByRole("complementary", { name: "QR Code do ponto" });
    expect(within(lado).getByRole("link", { name: "Descarregar PNG" })).toHaveAttribute("href", "/api/pontos/p1/qrcode");
    expect(within(lado).getByText("Abre /guia/pontos/p1")).toBeInTheDocument();
  });

  it("Gestor publica e o estado muda", async () => {
    const fetchFalso = apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1");
    await esperarFormulario();

    fireEvent.click(screen.getByRole("button", { name: "Publicar" }));

    expect(await screen.findByRole("button", { name: "Despublicar" })).toBeInTheDocument();
    expect(screen.getByText("Publicado")).toBeInTheDocument();
    expect(corpoDe(pedidos(fetchFalso, "PATCH")[0])).toEqual({ publicado: true });
  });

  it("Utilizador não vê o botão Publicar", async () => {
    apiFalsa(ESPADA);
    abrir("/backoffice/pontos/p1", "utilizador");
    await esperarFormulario();

    expect(screen.queryByRole("button", { name: "Publicar" })).not.toBeInTheDocument();
    expect(screen.getByText("O ponto fica em rascunho até um Gestor o publicar.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar" })).toBeInTheDocument();
  });

  it("Utilizador num ponto publicado: só consulta", async () => {
    apiFalsa({ ...ESPADA, publicado: true });
    abrir("/backoffice/pontos/p1", "utilizador");
    await esperarFormulario();

    expect(screen.getByText("Este ponto está publicado. Só um Gestor ou Administrador o pode alterar.")).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Guardar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Despublicar" })).not.toBeInTheDocument();
  });
});