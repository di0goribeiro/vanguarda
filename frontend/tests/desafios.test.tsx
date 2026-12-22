import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Desafio } from "../src/types/desafio";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const PONTOS = [
  { _id: "p1", titulo: "Espada longa", publicado: true, sala: null },
  { _id: "p2", titulo: "Elmo de cavaleiro", publicado: false, sala: null },
];

const ESPADA = "Em que período a espada longa foi mais usada?";
const ELMO = "Para que servia a viseira do elmo?";

const DESAFIOS: Desafio[] = [
  {
    _id: "d1",
    ponto: { _id: "p1", titulo: "Espada longa", sala: "s1", publicado: true },
    pergunta: ESPADA,
    opcoes: ["Séculos X a XII", "Séculos XIV a XVI", "Século XVIII", "Século XIX"],
    indiceCorreto: 1,
    pontuacao: 10,
    publicado: true,
  },
  {
    _id: "d2",
    ponto: { _id: "p2", titulo: "Elmo de cavaleiro", sala: "s1", publicado: false },
    pergunta: ELMO,
    opcoes: ["Proteger os olhos", "Ouvir melhor"],
    indiceCorreto: 0,
    pontuacao: 15,
    publicado: false,
  },
];

function resposta(status: number, corpo: object | null) {
  return new Response(corpo === null ? null : JSON.stringify(corpo), { status });
}

// API falsa com os desafios em memória: listar, criar, editar, publicar e remover.
// erros: resposta de erro forçada para um método (ex.: "PUT").
function apiDosDesafios(iniciais: Desafio[], erros: Record<string, [number, object]> = {}) {
  let desafios = iniciais.map((d) => ({ ...d }));
  let novos = 0;

  const fetchFalso = vi.fn(async (url: string, pedido?: RequestInit) => {
    const metodo = pedido?.method ?? "GET";
    const { pathname, searchParams } = new URL(url, "http://localhost");
    const corpo = typeof pedido?.body === "string" ? JSON.parse(pedido.body) : null;

    if (pathname === "/api/pontos") {
      return resposta(200, { pontos: PONTOS, total: 2, pagina: 1, limite: 50, totalPaginas: 1 });
    }
    if (erros[metodo] && pathname.startsWith("/api/desafios")) return resposta(...erros[metodo]);

    const ponto = (id: string) => ({ _id: id, titulo: PONTOS.find((p) => p._id === id)?.titulo ?? "" });

    if (metodo === "GET" && pathname === "/api/desafios") {
      const q = searchParams.get("q")?.toLowerCase() ?? "";
      const lista = desafios.filter(
        (d) =>
          d.pergunta.toLowerCase().includes(q) &&
          (!searchParams.get("ponto") || d.ponto?._id === searchParams.get("ponto")) &&
          (!searchParams.get("publicado") || String(d.publicado) === searchParams.get("publicado")),
      );
      return resposta(200, { desafios: lista, total: lista.length, pagina: 1, limite: 10, totalPaginas: 1 });
    }
    if (metodo === "POST" && pathname === "/api/desafios") {
      novos++;
      const desafio = { ...corpo, ponto: ponto(corpo.ponto), _id: `novo${novos}`, publicado: false };
      desafios.push(desafio);
      return resposta(201, { desafio });
    }
    const id = pathname.split("/")[3];
    const desafio = desafios.find((d) => d._id === id);
    if (desafio && metodo === "PUT") {
      Object.assign(desafio, corpo, { ponto: ponto(corpo.ponto) });
      return resposta(200, { desafio });
    }
    if (desafio && metodo === "PATCH") {
      desafio.publicado = corpo.publicado;
      return resposta(200, { desafio });
    }
    if (desafio && metodo === "DELETE") {
      desafios = desafios.filter((d) => d._id !== id);
      return resposta(204, null);
    }
    return resposta(404, { erro: "Não encontrado." });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Pedidos feitos com um método aos desafios
function pedidos(fetchFalso: ReturnType<typeof apiDosDesafios>, metodo: string) {
  return fetchFalso.mock.calls.filter(([u, o]) => (o?.method ?? "GET") === metodo && u.startsWith("/api/desafios"));
}

const corpoDe = (pedido: RequestInit | undefined) => JSON.parse(String(pedido?.body));

function abrir(perfil: Perfil = "gestor") {
  const user = { _id: "1", nome: "Marta Gomes", username: "x", email: "x@example.com", perfil, estado: "ativa" as const };
  render(
    <MemoryRouter initialEntries={["/backoffice/desafios"]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

// Linha da tabela com a pergunta
const linha = async (pergunta: string) => (await screen.findByRole("cell", { name: pergunta })).closest("tr") as HTMLElement;

// Formulário do painel (à direita)
const formulario = () => screen.getByRole("heading", { name: /desafio$/ }).closest("form") as HTMLElement;

// Espera que a lista de pontos chegue ao formulário
async function esperarPontos() {
  await within(formulario()).findByRole("option", { name: "Espada longa" });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Backoffice: lista de desafios", () => {
  it("mostra pergunta, ponto, pontos e estado (mockup bo-desafios)", async () => {
    apiDosDesafios(DESAFIOS);
    abrir();

    const primeira = within(await linha(ESPADA));
    expect(primeira.getByText("Espada longa")).toBeInTheDocument();
    expect(primeira.getByText("10")).toBeInTheDocument();
    expect(primeira.getByText("Publicado")).toBeInTheDocument();
    expect(within(await linha(ELMO)).getByText("Rascunho")).toBeInTheDocument();
    expect(screen.getByText("2 desafios")).toBeInTheDocument();
  });

  it("pesquisa, ponto, estado e ordenação vão no pedido", async () => {
    const fetchFalso = apiDosDesafios(DESAFIOS);
    abrir();
    await linha(ESPADA);

    fireEvent.change(screen.getByLabelText("Pesquisar"), { target: { value: "viseira" } });
    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: ESPADA })).not.toBeInTheDocument());

    fireEvent.change(screen.getByLabelText("Ponto"), { target: { value: "p2" } });
    fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "false" } });
    fireEvent.change(screen.getByLabelText("Ordenar por"), { target: { value: "-pontuacao" } });

    await vi.waitFor(() => {
      const ultimo = pedidos(fetchFalso, "GET").at(-1)?.[0];
      expect(ultimo).toContain("q=viseira");
      expect(ultimo).toContain("ponto=p2");
      expect(ultimo).toContain("publicado=false");
      expect(ultimo).toContain("sort=-pontuacao");
    });
  });

  it("sem desafios mostra 'Ainda não há desafios.'", async () => {
    apiDosDesafios([]);
    abrir();

    expect(await screen.findByText("Ainda não há desafios.")).toBeInTheDocument();
  });

  it("o menu tem a opção Desafios ativa", async () => {
    apiDosDesafios(DESAFIOS);
    abrir("utilizador");

    expect(await screen.findByRole("link", { name: "Desafios" })).toHaveAttribute("aria-current", "page");
  });
});

describe("Backoffice: criar e editar desafios", () => {
  it("criar: envia ponto, pergunta, opções, correta e pontuação; fica em rascunho", async () => {
    const fetchFalso = apiDosDesafios(DESAFIOS);
    abrir("utilizador");
    await esperarPontos();
    const form = within(formulario());

    fireEvent.change(form.getByLabelText("Ponto de interesse"), { target: { value: "p2" } });
    fireEvent.change(form.getByLabelText("Pergunta"), { target: { value: "De que era feito o elmo?" } });
    fireEvent.change(form.getByLabelText("Opção 1"), { target: { value: "Aço" } });
    fireEvent.change(form.getByLabelText("Opção 2"), { target: { value: "Madeira" } });
    fireEvent.click(form.getByRole("button", { name: "Adicionar opção" }));
    fireEvent.change(form.getByLabelText("Opção 3"), { target: { value: "Couro" } });
    fireEvent.click(form.getByLabelText("Opção 1 correta"));
    fireEvent.change(form.getByLabelText("Pontuação"), { target: { value: "20" } });
    fireEvent.click(form.getByRole("button", { name: "Criar desafio" }));

    expect(await screen.findByText(/Desafio criado em rascunho/)).toBeInTheDocument();
    expect(corpoDe(pedidos(fetchFalso, "POST")[0][1])).toEqual({
      ponto: "p2",
      pergunta: "De que era feito o elmo?",
      opcoes: ["Aço", "Madeira", "Couro"],
      indiceCorreto: 0,
      pontuacao: 20,
    });
    expect(within(await linha("De que era feito o elmo?")).getByText("Rascunho")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Editar desafio" })).toBeInTheDocument();
  });

  it("2 a 4 opções: só adiciona até 4 e só retira até ficarem 2", async () => {
    apiDosDesafios(DESAFIOS);
    abrir();
    await esperarPontos();
    const form = within(formulario());

    expect(form.queryByRole("button", { name: /Retirar opção/ })).not.toBeInTheDocument();
    fireEvent.click(form.getByRole("button", { name: "Adicionar opção" }));
    fireEvent.click(form.getByRole("button", { name: "Adicionar opção" }));
    expect(form.getByLabelText("Opção 4")).toBeInTheDocument();
    expect(form.queryByRole("button", { name: "Adicionar opção" })).not.toBeInTheDocument();

    fireEvent.click(form.getByRole("button", { name: "Retirar opção 4" }));
    fireEvent.click(form.getByRole("button", { name: "Retirar opção 3" }));
    expect(form.queryByLabelText("Opção 3")).not.toBeInTheDocument();
    expect(form.queryByRole("button", { name: /Retirar opção/ })).not.toBeInTheDocument();
  });

  it("retirar uma opção acima da correta mantém a mesma opção marcada", async () => {
    apiDosDesafios(DESAFIOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: `Editar desafio: ${ESPADA}` }));
    const form = within(formulario());
    expect(form.getByLabelText("Opção 2 correta")).toBeChecked();

    fireEvent.click(form.getByRole("button", { name: "Retirar opção 1" }));

    expect(form.getByLabelText("Opção 1")).toHaveValue("Séculos XIV a XVI");
    expect(form.getByLabelText("Opção 1 correta")).toBeChecked();
  });

  it.each([
    ["sem ponto", {}, "Escolhe um ponto de interesse."],
    ["opção vazia", { ponto: "p1", pergunta: "Pergunta de teste?" }, "As opções não podem ficar vazias."],
    ["opções repetidas", { ponto: "p1", pergunta: "Pergunta de teste?", opcoes: ["Sim", "sim"] }, "As opções não podem ser repetidas."],
    ["sem correta", { ponto: "p1", pergunta: "Pergunta de teste?", opcoes: ["Sim", "Não"] }, "Marca a opção correta."],
  ])("validação no browser (%s): não chega à API", async (_nome, valores: { ponto?: string; pergunta?: string; opcoes?: string[] }, mensagem) => {
    const fetchFalso = apiDosDesafios(DESAFIOS);
    abrir();
    await esperarPontos();
    const form = within(formulario());

    if (valores.ponto) fireEvent.change(form.getByLabelText("Ponto de interesse"), { target: { value: valores.ponto } });
    if (valores.pergunta) fireEvent.change(form.getByLabelText("Pergunta"), { target: { value: valores.pergunta } });
    valores.opcoes?.forEach((texto, i) => {
      fireEvent.change(form.getByLabelText(`Opção ${i + 1}`), { target: { value: texto } });
    });
    fireEvent.click(form.getByRole("button", { name: "Criar desafio" }));

    expect(form.getByText(mensagem)).toBeInTheDocument();
    expect(pedidos(fetchFalso, "POST")).toHaveLength(0);
  });

  it("pontuação fora de 1 a 100 não chega à API", async () => {
    const fetchFalso = apiDosDesafios(DESAFIOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: `Editar desafio: ${ESPADA}` }));
    const form = within(formulario());
    fireEvent.change(form.getByLabelText("Pontuação"), { target: { value: "0" } });
    fireEvent.click(form.getByRole("button", { name: "Guardar" }));

    expect(form.getByText("A pontuação tem de ser entre 1 e 100.")).toBeInTheDocument();
    expect(form.getByLabelText("Pontuação")).toHaveAttribute("aria-invalid", "true");
    expect(pedidos(fetchFalso, "PUT")).toHaveLength(0);
  });

  it("editar: abre o desafio com a correta marcada e guarda com PUT", async () => {
    const fetchFalso = apiDosDesafios(DESAFIOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: `Editar desafio: ${ESPADA}` }));
    const form = within(formulario());
    expect(form.getByLabelText("Ponto de interesse")).toHaveFocus();
    expect(form.getByLabelText("Pergunta")).toHaveValue(ESPADA);
    expect(form.getByLabelText("Opção 4")).toHaveValue("Século XIX");
    expect(form.getByLabelText("Pontuação")).toHaveValue(10);

    fireEvent.change(form.getByLabelText("Pontuação"), { target: { value: "25" } });
    fireEvent.click(form.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Desafio guardado.")).toBeInTheDocument();
    const [url, pedido] = pedidos(fetchFalso, "PUT")[0];
    expect(url).toBe("/api/desafios/d1");
    expect(corpoDe(pedido)).toMatchObject({ indiceCorreto: 1, pontuacao: 25 });
  });

  it("erros da API aparecem nas opções", async () => {
    apiDosDesafios(DESAFIOS, {
      PUT: [400, { erro: "Dados inválidos.", erros: [{ campo: "opcoes.1", mensagem: "Cada opção pode ter no máximo 150 caracteres." }] }],
    });
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: `Editar desafio: ${ESPADA}` }));
    fireEvent.click(within(formulario()).getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Cada opção pode ter no máximo 150 caracteres.")).toBeInTheDocument();
  });
});

describe("Backoffice: permissões, publicar e remover desafios", () => {
  it("Utilizador: sem Publicar/Remover e só edita rascunhos", async () => {
    apiDosDesafios(DESAFIOS);
    abrir("utilizador");

    const publicado = within(await linha(ESPADA));
    expect(publicado.queryByRole("button")).not.toBeInTheDocument();
    expect(publicado.getByText("Só um Gestor edita")).toBeInTheDocument();
    expect(within(await linha(ELMO)).getByRole("button", { name: `Editar desafio: ${ELMO}` })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Publicar/ })).not.toBeInTheDocument();
  });

  it("Gestor publica: PATCH e a etiqueta muda", async () => {
    const fetchFalso = apiDosDesafios(DESAFIOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: `Publicar desafio: ${ELMO}` }));

    expect(await screen.findByText("Desafio publicado. Já aparece no guia.")).toBeInTheDocument();
    const [url, pedido] = pedidos(fetchFalso, "PATCH")[0];
    expect(url).toBe("/api/desafios/d2/publicacao");
    expect(corpoDe(pedido)).toEqual({ publicado: true });
    await vi.waitFor(() => expect(within(screen.getByRole("cell", { name: ELMO }).closest("tr") as HTMLElement).getByText("Publicado")).toBeInTheDocument());
  });

  it("remover pede confirmação e só apaga depois do 'Sim'", async () => {
    const fetchFalso = apiDosDesafios(DESAFIOS);
    abrir();

    fireEvent.click(await screen.findByRole("button", { name: `Remover desafio: ${ELMO}` }));
    expect(screen.getByRole("alertdialog", { name: "Remover este desafio?" })).toBeInTheDocument();
    expect(pedidos(fetchFalso, "DELETE")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Sim, remover" }));

    expect(await screen.findByText("Desafio removido.")).toBeInTheDocument();
    expect(pedidos(fetchFalso, "DELETE")[0][0]).toBe("/api/desafios/d2");
    await vi.waitFor(() => expect(screen.queryByRole("cell", { name: ELMO })).not.toBeInTheDocument());
  });
});