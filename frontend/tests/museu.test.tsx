import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Museu } from "../src/types/museu";
import type { Perfil } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

const MUSEU: Museu = {
  nome: "Vanguarda · Museu das Armas Antigas",
  descricao: "Uma viagem pela história das armas, da Idade Média à pólvora.",
  contactos: { email: "geral@vanguarda.pt", telefone: "+351 220 000 000", morada: "Rua das Armas, 12" },
  horario: "Terça a domingo, 10h às 18h",
  imagem: { url: "/uploads/museu.jpg", creditos: "Wikimedia Commons, CC BY-SA 4.0" },
};

function resposta(status: number, corpo: object) {
  return new Response(JSON.stringify(corpo), { status });
}

// API falsa com o museu guardado em memória: GET e PUT /api/museu e upload de imagens.
// erroPut: resposta de erro para o PUT (ex.: 400 com erros por campo).
function apiDoMuseu(inicial: Museu | null, erroPut?: [number, object]) {
  let museu = inicial;

  const fetchFalso = vi.fn(async (url: string, opcoes?: RequestInit) => {
    const pedido = `${opcoes?.method ?? "GET"} ${url}`;

    if (pedido === "GET /api/museu") {
      return museu
        ? resposta(200, { museu })
        : resposta(404, { erro: "Os dados do museu ainda não foram configurados." });
    }
    if (pedido === "PUT /api/museu") {
      if (erroPut) return resposta(...erroPut);
      museu = JSON.parse(String(opcoes?.body));
      return resposta(200, { museu });
    }
    if (pedido === "POST /api/uploads/imagens") {
      return resposta(201, { url: "/uploads/nova.png", tipo: "image/png", tamanho: 4 });
    }
    return resposta(404, { erro: "Rota não encontrada" });
  });

  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Pedidos feitos com um método e url
function pedidosFeitos(fetchFalso: ReturnType<typeof apiDoMuseu>, metodo: string, url: string) {
  return fetchFalso.mock.calls.filter(([u, o]) => u === url && (o?.method ?? "GET") === metodo);
}

function abrir(endereco: string, perfil: Perfil | null = "admin") {
  const user = perfil
    ? {
        _id: "1",
        nome: "Carlos Dias",
        username: "admin.demo",
        email: "a@example.com",
        perfil,
        estado: "ativa" as const,
      }
    : null;

  render(
    <MemoryRouter initialEntries={[endereco]}>
      <AuthContext value={sessaoFalsa(user)}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>,
  );
}

const ficheiro = (nome: string, tipo: string, tamanho = 4) => new File([new Uint8Array(tamanho)], nome, { type: tipo });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Backoffice: dados do museu", () => {
  it("abre com os dados atuais do museu", async () => {
    apiDoMuseu(MUSEU);
    abrir("/backoffice/museu");

    expect(await screen.findByLabelText("Nome")).toHaveValue(MUSEU.nome);
    expect(screen.getByLabelText("Descrição")).toHaveValue(MUSEU.descricao);
    expect(screen.getByLabelText("Email")).toHaveValue("geral@vanguarda.pt");
    expect(screen.getByLabelText("Horário")).toHaveValue("Terça a domingo, 10h às 18h");
    expect(screen.getByLabelText("Fonte e licença")).toHaveValue("Wikimedia Commons, CC BY-SA 4.0");
    expect(screen.getByRole("img", { name: "Imagem de apresentação do museu" })).toHaveAttribute(
      "src",
      "/uploads/museu.jpg",
    );
  });

  it("museu por configurar (404): formulário vazio com aviso", async () => {
    apiDoMuseu(null);
    abrir("/backoffice/museu");

    expect(await screen.findByLabelText("Nome")).toHaveValue("");
    expect(screen.getByRole("status")).toHaveTextContent("O museu ainda não tem dados.");
    expect(screen.getByText("Sem imagem")).toBeInTheDocument();
  });

  it("alterações guardadas aparecem no guia (critério de aceitação)", async () => {
    const fetchFalso = apiDoMuseu(MUSEU);
    abrir("/backoffice/museu");

    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "Vanguarda Renovado" } });
    fireEvent.change(screen.getByLabelText("Horário"), { target: { value: "Todos os dias, 9h às 17h" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));

    expect(await screen.findByText("Dados do museu guardados. Já aparecem no guia.")).toBeInTheDocument();
    const [, opcoes] = pedidosFeitos(fetchFalso, "PUT", "/api/museu")[0];
    expect(JSON.parse(String(opcoes?.body))).toMatchObject({
      nome: "Vanguarda Renovado",
      horario: "Todos os dias, 9h às 17h",
    });

    // Abre o guia pelo link e vê os dados novos
    fireEvent.click(screen.getByRole("link", { name: "Ver no guia" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Vanguarda Renovado" })).toBeInTheDocument();
    expect(screen.getByText("Todos os dias, 9h às 17h")).toBeInTheDocument();
  });

  it("validação no browser: nome curto e imagem sem créditos não chegam à API", async () => {
    const fetchFalso = apiDoMuseu(MUSEU);
    abrir("/backoffice/museu");

    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "V" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));
    expect(screen.getByText("O nome tem de ter pelo menos 2 letras.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Vanguarda" } });
    fireEvent.change(screen.getByLabelText("Fonte e licença"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));
    expect(screen.getByText("Indica a fonte e a licença da imagem.")).toBeInTheDocument();

    expect(pedidosFeitos(fetchFalso, "PUT", "/api/museu")).toHaveLength(0);
  });

  it("erros da API aparecem no campo certo", async () => {
    apiDoMuseu(MUSEU, [
      400,
      { erro: "Dados inválidos.", erros: [{ campo: "contactos.email", mensagem: "Email inválido." }] },
    ]);
    abrir("/backoffice/museu");

    fireEvent.click(await screen.findByRole("button", { name: "Guardar alterações" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Dados inválidos.");
    expect(screen.getByText("Email inválido.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("erro ao carregar mostra 'Tentar outra vez'", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => resposta(500, { erro: "Erro interno do servidor" })),
    );
    abrir("/backoffice/museu");

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");
    expect(screen.getByRole("button", { name: "Tentar outra vez" })).toBeInTheDocument();
  });

  it("Gestor não abre a página do museu nem a vê no menu", () => {
    apiDoMuseu(MUSEU);
    abrir("/backoffice/museu", "gestor");

    expect(screen.getByRole("heading", { name: "Sem permissão" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Museu" })).not.toBeInTheDocument();
  });
});

describe("Backoffice: imagem do museu", () => {
  it("escolher uma imagem envia-a (FormData) e mostra a nova pré-visualização", async () => {
    const fetchFalso = apiDoMuseu(MUSEU);
    abrir("/backoffice/museu");

    const entrada = await screen.findByLabelText(/escolhe um ficheiro/);
    fireEvent.change(entrada, { target: { files: [ficheiro("espada.png", "image/png")] } });

    expect(await screen.findByText(/Imagem enviada/)).toBeInTheDocument();
    const [, opcoes] = pedidosFeitos(fetchFalso, "POST", "/api/uploads/imagens")[0];
    expect(opcoes?.body).toBeInstanceOf(FormData);
    expect(screen.getByRole("img", { name: "Imagem de apresentação do museu" })).toHaveAttribute(
      "src",
      "/uploads/nova.png",
    );

    // Só fica gravada ao guardar
    fireEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));
    await screen.findByText("Dados do museu guardados. Já aparecem no guia.");
    const [, put] = pedidosFeitos(fetchFalso, "PUT", "/api/museu")[0];
    expect(JSON.parse(String(put?.body)).imagem.url).toBe("/uploads/nova.png");
  });

  it("arrastar uma imagem para a zona também a envia", async () => {
    const fetchFalso = apiDoMuseu(MUSEU);
    abrir("/backoffice/museu");

    const zona = await screen.findByText(/Arrasta uma nova imagem/);
    fireEvent.drop(zona, { dataTransfer: { files: [ficheiro("elmo.webp", "image/webp")] } });

    expect(await screen.findByText(/Imagem enviada/)).toBeInTheDocument();
    expect(pedidosFeitos(fetchFalso, "POST", "/api/uploads/imagens")).toHaveLength(1);
  });

  it.each([
    ["um .exe", ficheiro("virus.exe", "application/x-msdownload"), "Só são aceites imagens JPG, PNG ou WebP."],
    [
      "uma imagem com mais de 5 MB",
      ficheiro("grande.png", "image/png", 5 * 1024 * 1024 + 1),
      "A imagem pode ter no máximo 5 MB.",
    ],
  ])("%s não é enviado", async (_nome, mau, mensagem) => {
    const fetchFalso = apiDoMuseu(MUSEU);
    abrir("/backoffice/museu");

    fireEvent.change(await screen.findByLabelText(/escolhe um ficheiro/), { target: { files: [mau] } });

    expect(screen.getByRole("alert")).toHaveTextContent(mensagem);
    expect(pedidosFeitos(fetchFalso, "POST", "/api/uploads/imagens")).toHaveLength(0);
  });

  it("erro da API no upload aparece ao utilizador", async () => {
    const fetchFalso = apiDoMuseu(MUSEU);
    fetchFalso.mockImplementationOnce(async () => resposta(200, { museu: MUSEU })); // GET
    fetchFalso.mockImplementationOnce(async () =>
      resposta(400, {
        erro: "Ficheiro inválido.",
        erros: [{ campo: "ficheiro", mensagem: "O ficheiro não é uma imagem válida." }],
      }),
    );
    abrir("/backoffice/museu");

    fireEvent.change(await screen.findByLabelText(/escolhe um ficheiro/), {
      target: { files: [ficheiro("falso.png", "image/png")] },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("O ficheiro não é uma imagem válida.");
    expect(screen.getByRole("img", { name: "Imagem de apresentação do museu" })).toHaveAttribute(
      "src",
      "/uploads/museu.jpg",
    );
  });

  it("imagem que já não existe mostra 'Imagem não encontrada'", async () => {
    apiDoMuseu(MUSEU);
    abrir("/backoffice/museu");

    fireEvent.error(await screen.findByRole("img", { name: "Imagem de apresentação do museu" }));

    expect(screen.getByText(/Imagem não encontrada/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("remover a imagem grava o museu sem imagem", async () => {
    const fetchFalso = apiDoMuseu(MUSEU);
    abrir("/backoffice/museu");

    fireEvent.click(await screen.findByRole("button", { name: "Remover imagem" }));
    expect(screen.getByText("Sem imagem")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));
    await screen.findByText("Dados do museu guardados. Já aparecem no guia.");
    const [, put] = pedidosFeitos(fetchFalso, "PUT", "/api/museu")[0];
    expect(JSON.parse(String(put?.body)).imagem.url).toBe("");
  });
});

describe("Guia: início", () => {
  it("mostra o nome, a descrição, o horário, os contactos e a fonte da imagem (sem sessão)", async () => {
    apiDoMuseu(MUSEU);
    abrir("/guia", null);

    expect(await screen.findByRole("heading", { level: 1, name: MUSEU.nome })).toBeInTheDocument();
    expect(screen.getByText(MUSEU.descricao)).toBeInTheDocument();
    expect(screen.getByText("Terça a domingo, 10h às 18h")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "geral@vanguarda.pt" })).toHaveAttribute(
      "href",
      "mailto:geral@vanguarda.pt",
    );
    expect(screen.getByRole("link", { name: "+351 220 000 000" })).toHaveAttribute("href", "tel:+351220000000");
    expect(screen.getByText("Fonte: Wikimedia Commons, CC BY-SA 4.0")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: `Imagem de apresentação do ${MUSEU.nome}` })).toHaveAttribute(
      "src",
      "/uploads/museu.jpg",
    );
  });

  it("imagem que já não existe não aparece partida no guia", async () => {
    apiDoMuseu(MUSEU);
    abrir("/guia", null);

    fireEvent.error(await screen.findByRole("img", { name: `Imagem de apresentação do ${MUSEU.nome}` }));

    expect(screen.queryByRole("img", { name: `Imagem de apresentação do ${MUSEU.nome}` })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: MUSEU.nome })).toBeInTheDocument();
  });

  it("museu por configurar (404): mensagem simpática, sem erro", async () => {
    apiDoMuseu(null);
    abrir("/guia", null);

    expect(await screen.findByRole("heading", { name: "Bem-vindo" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});