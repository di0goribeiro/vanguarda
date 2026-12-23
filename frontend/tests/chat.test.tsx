import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { quandoSessaoExpirar } from "../src/api/cliente";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import { juntarMensagens, nomeVisitante, type MensagemChat } from "../src/types/mensagem";
import type { User } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";
import { receberEvento, receberMensagem, socketFalso } from "./socketFalso";

const VISITA = "6763c0f1a2b3c4d5e6f7a3f2";
const OUTRA_VISITA = "6763c0f1a2b3c4d5e6f791bc";

const RITA: User = {
  _id: "u1",
  nome: "Rita Alves",
  username: "rita",
  email: "rita@example.com",
  perfil: "utilizador",
  estado: "ativa",
};

const PERGUNTA: MensagemChat = {
  _id: "m1",
  sessao: VISITA,
  autorTipo: "visitante",
  texto: "Onde fica a sala das armaduras?",
  data: "2026-12-23T14:58:00.000Z",
  lidaPeloStaff: false,
  lidaPeloVisitante: true,
};

const RESPOSTA: MensagemChat = {
  _id: "m2",
  sessao: VISITA,
  autorTipo: "staff",
  autor: { _id: RITA._id, nome: RITA.nome },
  texto: "Fica no primeiro andar.",
  data: "2026-12-23T14:59:00.000Z",
  lidaPeloStaff: true,
  lidaPeloVisitante: false,
};

interface Opcoes {
  mensagens?: MensagemChat[];
  semVisita?: boolean;
  visitaExpirada?: boolean; // no backoffice: a visita da conversa já terminou
  envio?: { status: number; corpo: object }; // resposta ao enviar
}

let pedidos: { metodo: string; url: string; corpo?: unknown }[];

function apiFalsa({ mensagens = [], semVisita = false, visitaExpirada = false, envio }: Opcoes = {}) {
  let iniciada = !semVisita;
  pedidos = [];
  const json = (status: number, corpo: object) => new Response(JSON.stringify(corpo), { status });
  const erroVisita = { erro: "Visita não iniciada ou expirada. Inicia a visita." };

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, opcoes?: RequestInit) => {
      const metodo = opcoes?.method ?? "GET";
      const corpo = opcoes?.body ? JSON.parse(String(opcoes.body)) : undefined;
      pedidos.push({ metodo, url, corpo });

      if (metodo === "PATCH") return json(200, {});
      if (metodo === "POST" && url === "/api/sessoes") {
        iniciada = true;
        return json(201, {});
      }
      if (metodo === "POST") {
        if (envio?.status === 401) iniciada = false;
        if (envio) return json(envio.status, envio.corpo);
        const daEquipa = url.includes("/conversas/");
        return json(201, {
          mensagem: { ...(daEquipa ? RESPOSTA : PERGUNTA), _id: "nova", texto: corpo.texto, data: new Date().toISOString() },
        });
      }

      if (url.startsWith("/api/mensagens/conversas?")) {
        const ultima = { ultimoAutorTipo: "visitante", data: PERGUNTA.data };
        return json(200, {
          conversas: [
            { _id: VISITA, ultimaMensagem: PERGUNTA.texto, porLer: 1, ...ultima },
            { _id: OUTRA_VISITA, ultimaMensagem: "Há cacifos?", porLer: 2, ...ultima },
          ],
          total: 2,
          pagina: 1,
          limite: 10,
          totalPaginas: 1,
        });
      }
      if (url === `/api/mensagens/conversas/${VISITA}`) {
        const expiraEm = new Date(Date.now() + (visitaExpirada ? -1000 : 3_600_000)).toISOString();
        return json(200, { sessao: { _id: VISITA, iniciadaEm: PERGUNTA.data, expiraEm }, mensagens });
      }
      if (url.startsWith("/api/mensagens/conversas/")) return json(404, { erro: "Conversa não encontrada." });

      if (!iniciada) return json(401, erroVisita);
      if (url === "/api/mensagens/minhas") return json(200, { mensagens });
      return json(200, {
        sessao: { _id: VISITA },
        visitas: [],
        respostas: [],
        pontuacao: 0,
        progresso: [],
        distincoes: [],
        satisfacao: null,
      });
    }),
  );
}

function abrir(caminho: string, user: User | null = null) {
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const receber = (mensagem: MensagemChat) => act(() => receberMensagem(mensagem));
const contarPedidos = (metodo: string, url: string) =>
  pedidos.filter((p) => p.metodo === metodo && p.url === url).length;

function escrever(nome: string, texto: string) {
  fireEvent.change(screen.getByRole("textbox", { name: nome }), { target: { value: texto } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
}

beforeEach(() => {
  socketFalso.connect.mockClear();
  socketFalso.disconnect.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  quandoSessaoExpirar(null);
});

describe("Mensagens (funções)", () => {
  it("junta sem repetir e por ordem de data", () => {
    expect(juntarMensagens([RESPOSTA], [PERGUNTA, RESPOSTA]).map((m) => m._id)).toEqual(["m1", "m2"]);
  });

  it("o nome do visitante são os 4 últimos caracteres da visita", () => {
    expect(nomeVisitante(VISITA)).toBe("Visitante #A3F2");
  });
});

describe("Chat no guia", () => {
  it("mostra o histórico e marca as respostas como lidas", async () => {
    apiFalsa({ mensagens: [PERGUNTA, RESPOSTA] });
    abrir("/guia/chat");

    expect(await screen.findByText(PERGUNTA.texto)).toHaveClass("meu");
    expect(screen.getByText(RESPOSTA.texto)).not.toHaveClass("meu");
    expect(screen.getByText(/^Rita · equipa · /)).toBeInTheDocument();
    await waitFor(() => expect(contarPedidos("PATCH", "/api/mensagens/minhas/lidas")).toBe(1));
  });

  it("envia a mensagem e limpa a caixa; o evento da mesma mensagem não a repete", async () => {
    apiFalsa();
    abrir("/guia/chat");
    await screen.findByText(/Ainda não há mensagens/);
    escrever("Mensagem", "  Olá!  ");

    expect(await screen.findByText("Olá!")).toBeInTheDocument();
    expect(pedidos.find((p) => p.metodo === "POST")).toMatchObject({ url: "/api/mensagens", corpo: { texto: "Olá!" } });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Mensagem" })).toHaveValue(""));

    receber({ ...PERGUNTA, _id: "nova", texto: "Olá!" });
    expect(screen.getAllByText("Olá!")).toHaveLength(1);
  });

  it("não deixa enviar uma mensagem vazia", async () => {
    apiFalsa();
    abrir("/guia/chat");
    fireEvent.change(await screen.findByRole("textbox", { name: "Mensagem" }), { target: { value: "   " } });

    expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled();
  });

  it("se a API recusar, mostra o erro e guarda o texto", async () => {
    apiFalsa({ envio: { status: 429, corpo: { erro: "Demasiadas mensagens seguidas. Espera um minuto." } } });
    abrir("/guia/chat");
    await screen.findByRole("textbox", { name: "Mensagem" });
    escrever("Mensagem", "Olá!");

    expect(await screen.findByRole("alert")).toHaveTextContent("Demasiadas mensagens seguidas.");
    expect(screen.getByRole("textbox", { name: "Mensagem" })).toHaveValue("Olá!");
  });

  it("a resposta da equipa aparece logo na conversa, sem toast (nem depois de sair)", async () => {
    apiFalsa({ mensagens: [PERGUNTA] });
    abrir("/guia/chat");
    await screen.findByText(PERGUNTA.texto);
    receber(RESPOSTA);

    expect(screen.getAllByText(RESPOSTA.texto)).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Abrir" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "A minha visita" }));
    expect(screen.queryByRole("link", { name: "Abrir" })).not.toBeInTheDocument();
  });

  it("ao voltar a ligar, vai buscar as mensagens que faltam", async () => {
    apiFalsa({ mensagens: [PERGUNTA] });
    abrir("/guia/chat");
    await screen.findByText(PERGUNTA.texto);
    act(() => receberEvento("connect"));

    await waitFor(() => expect(contarPedidos("GET", "/api/mensagens/minhas")).toBe(2));
  });

  it("sem visita: não liga, e ao iniciar a visita abre a conversa", async () => {
    apiFalsa({ semVisita: true });
    abrir("/guia/chat");
    const botao = await screen.findByRole("button", { name: "Iniciar visita" });
    expect(socketFalso.connect).not.toHaveBeenCalled();
    fireEvent.click(botao);

    expect(await screen.findByRole("textbox", { name: "Mensagem" })).toBeInTheDocument();
    expect(socketFalso.connect).toHaveBeenCalled();
  });

  it("se a visita expirou ao enviar, volta a pedir para iniciar a visita", async () => {
    apiFalsa({ envio: { status: 401, corpo: { erro: "Visita não iniciada ou expirada." } } });
    abrir("/guia/chat");
    await screen.findByRole("textbox", { name: "Mensagem" });
    escrever("Mensagem", "Olá!");

    expect(await screen.findByRole("button", { name: "Iniciar visita" })).toBeInTheDocument();
  });
});

describe("Chat no backoffice", () => {
  it("lista as conversas com as mensagens por ler", async () => {
    apiFalsa();
    abrir("/backoffice/chat", RITA);
    const conversa = await screen.findByRole("link", { name: /Visitante #A3F2/ });

    expect(conversa).toHaveAttribute("href", `/backoffice/chat/${VISITA}`);
    expect(conversa).toHaveTextContent("1 por ler");
    expect(screen.getByText("Escolhe uma conversa para a abrir.")).toBeInTheDocument();
  });

  it("abre a conversa, marca-a como lida e responde", async () => {
    apiFalsa({ mensagens: [PERGUNTA] });
    abrir(`/backoffice/chat/${VISITA}`, RITA);
    const log = await screen.findByRole("log", { name: "Mensagens" });
    expect(within(log).getByText(PERGUNTA.texto)).not.toHaveClass("meu");
    await waitFor(() => expect(contarPedidos("PATCH", `/api/mensagens/conversas/${VISITA}/lidas`)).toBe(1));

    escrever("Resposta", "Bom dia!");

    expect(await within(log).findByText("Bom dia!")).toHaveClass("meu");
    expect(within(log).getByText(/^Tu · /)).toBeInTheDocument();
    expect(contarPedidos("POST", `/api/mensagens/conversas/${VISITA}`)).toBe(1);
  });

  it("mensagem de outro visitante: atualiza a lista, mas não entra nesta conversa", async () => {
    apiFalsa({ mensagens: [PERGUNTA] });
    abrir(`/backoffice/chat/${VISITA}`, RITA);
    const log = await screen.findByRole("log", { name: "Mensagens" });
    const url = "/api/mensagens/conversas?page=1";
    await waitFor(() => expect(contarPedidos("GET", url)).toBe(2)); // ao abrir e depois de marcar como lida
    receber({ ...PERGUNTA, _id: "m9", sessao: OUTRA_VISITA, texto: "Têm bengaleiro?" });

    expect(within(log).queryByText("Têm bengaleiro?")).not.toBeInTheDocument();
    await waitFor(() => expect(contarPedidos("GET", url)).toBe(3));
  });

  it("visita terminada: mostra o histórico mas não deixa responder", async () => {
    apiFalsa({ mensagens: [PERGUNTA], visitaExpirada: true });
    abrir(`/backoffice/chat/${VISITA}`, RITA);

    expect(await screen.findByText(/Esta visita já terminou/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Resposta" })).not.toBeInTheDocument();
  });

  it("conversa que não existe: mostra o erro, sem caixa para escrever", async () => {
    apiFalsa();
    abrir("/backoffice/chat/nao-existe", RITA);

    expect(await screen.findByRole("alert")).toHaveTextContent("Conversa não encontrada.");
    expect(screen.queryByRole("textbox", { name: "Resposta" })).not.toBeInTheDocument();
  });
});

describe("Toast de mensagem nova", () => {
  it("equipa: aparece noutra página e o botão Abrir mostra a conversa", async () => {
    apiFalsa({ mensagens: [PERGUNTA] });
    abrir("/backoffice/perfil", RITA);
    receber(PERGUNTA);

    expect(screen.getByText("Visitante #A3F2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Abrir" }));

    expect(await screen.findByRole("log", { name: "Mensagens" })).toHaveTextContent(PERGUNTA.texto);
    expect(screen.queryByRole("link", { name: "Abrir" })).not.toBeInTheDocument();
  });

  it("visitante: aparece com a resposta da equipa e abre o chat", async () => {
    apiFalsa({ mensagens: [PERGUNTA, RESPOSTA] });
    abrir("/guia/visita");
    await waitFor(() => expect(socketFalso.connect).toHaveBeenCalled());
    receber(RESPOSTA);

    expect(screen.getByText("Nova mensagem da equipa")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Abrir" }));
    expect(await screen.findByRole("heading", { name: "Apoio ao visitante" })).toBeInTheDocument();
  });

  it("não aparece a quem enviou, nem com a resposta dada a outro visitante", async () => {
    apiFalsa();
    abrir("/guia/visita");
    await waitFor(() => expect(socketFalso.connect).toHaveBeenCalled());
    receber(PERGUNTA);
    receber({ ...RESPOSTA, sessao: OUTRA_VISITA });

    expect(screen.queryByRole("link", { name: "Abrir" })).not.toBeInTheDocument();
  });

  it("um toast por conversa, com a mensagem mais recente", () => {
    apiFalsa();
    abrir("/backoffice/perfil", RITA);
    receber(PERGUNTA);
    receber({ ...PERGUNTA, _id: "m3", texto: "Está aí alguém?" });
    receber({ ...PERGUNTA, _id: "m4", sessao: OUTRA_VISITA, texto: "Há cacifos?" });

    expect(screen.getAllByRole("link", { name: "Abrir" })).toHaveLength(2);
    expect(screen.queryByText(PERGUNTA.texto)).not.toBeInTheDocument();
    expect(screen.getByText("Está aí alguém?")).toBeInTheDocument();
  });

  it("fecha com o botão, ou sozinho ao fim de 8 segundos", () => {
    vi.useFakeTimers();
    apiFalsa();
    abrir("/backoffice/perfil", RITA);
    receber(PERGUNTA);
    fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
    expect(screen.queryByText(PERGUNTA.texto)).not.toBeInTheDocument();

    receber({ ...PERGUNTA, _id: "m3", texto: "Outra" });
    act(() => vi.advanceTimersByTime(7900));
    expect(screen.getByText("Outra")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByText("Outra")).not.toBeInTheDocument();
  });
});

describe("Ligação em tempo real", () => {
  it("mudar de página não desliga; fechar a app desliga", () => {
    apiFalsa();
    abrir("/backoffice/perfil", RITA);
    fireEvent.click(screen.getByRole("link", { name: "Salas" }));
    expect(socketFalso.connect).toHaveBeenCalledTimes(1);
    expect(socketFalso.disconnect).not.toHaveBeenCalled();

    cleanup();
    expect(socketFalso.disconnect).toHaveBeenCalledTimes(1);
  });

  it("volta a ligar se foi o servidor a desligar", () => {
    vi.useFakeTimers();
    apiFalsa();
    abrir("/backoffice/perfil", RITA);
    act(() => receberEvento("disconnect", "transport close")); // rede: o Socket.io trata disso sozinho
    act(() => vi.advanceTimersByTime(3000));
    expect(socketFalso.connect).toHaveBeenCalledTimes(1);

    act(() => receberEvento("disconnect", "io server disconnect"));
    act(() => vi.advanceTimersByTime(3000));
    expect(socketFalso.connect).toHaveBeenCalledTimes(2);
  });
});