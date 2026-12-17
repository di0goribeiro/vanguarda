import { useState, type SubmitEvent } from "react";
import { Link } from "react-router";
import Campo from "../../components/Campo";
import CampoTexto from "../../components/CampoTexto";
import Carregando from "../../components/Carregando";
import EscolherImagem from "../../components/EscolherImagem";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { useEnvio } from "../../hooks/useEnvio";
import { guardarMuseu, URL_MUSEU } from "../../api/museu";
import type { Museu } from "../../types/museu";

// Dados do museu, só o Administrador abre esta página (AppRoutes)
// e só ele pode guardar (a API confirma: 403 para os outros perfis).
export default function DadosMuseu() {
  const { dados, erro, status, aCarregar, recarregar } = useApi<{ museu: Museu }>(URL_MUSEU);

  if (aCarregar) return <Carregando />;

  // 404 = o museu ainda não foi configurado: o formulário abre vazio
  if (erro && status !== 404) {
    return (
      <section className="pagina">
        <h1>Dados do museu</h1>
        <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
      </section>
    );
  }

  return <FormMuseu inicial={dados?.museu ?? null} />;
}

// Campos do formulário (todos texto, mais fácil de ligar aos inputs)
interface Formulario {
  nome: string;
  descricao: string;
  email: string;
  telefone: string;
  morada: string;
  horario: string;
  imagemUrl: string;
  creditos: string;
}

function paraFormulario(museu: Museu | null): Formulario {
  return {
    nome: museu?.nome ?? "",
    descricao: museu?.descricao ?? "",
    email: museu?.contactos?.email ?? "",
    telefone: museu?.contactos?.telefone ?? "",
    morada: museu?.contactos?.morada ?? "",
    horario: museu?.horario ?? "",
    imagemUrl: museu?.imagem?.url ?? "",
    creditos: museu?.imagem?.creditos ?? "",
  };
}

// Formato que a API espera no PUT /api/museu
function paraMuseu(form: Formulario): Museu {
  return {
    nome: form.nome,
    descricao: form.descricao,
    contactos: { email: form.email, telefone: form.telefone, morada: form.morada },
    horario: form.horario,
    imagem: { url: form.imagemUrl, creditos: form.creditos },
  };
}

// Validação no browser com as mesmas regras e mensagens da API (RNF04).
// Devolve o primeiro erro encontrado ou null.
function validar(form: Formulario): { campo: string; mensagem: string } | null {
  if (form.nome.trim().length < 2) {
    return { campo: "nome", mensagem: "O nome tem de ter pelo menos 2 letras." };
  }
  if (form.descricao.trim().length < 10) {
    return { campo: "descricao", mensagem: "A descrição tem de ter pelo menos 10 caracteres." };
  }
  if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
    return { campo: "contactos.email", mensagem: "Email inválido." };
  }
  if (!/^[0-9+ ]{0,20}$/.test(form.telefone.trim())) {
    return { campo: "contactos.telefone", mensagem: "Telefone inválido (só números, espaços e +)." };
  }
  if (form.imagemUrl && !form.creditos.trim()) {
    return { campo: "imagem.creditos", mensagem: "Indica a fonte e a licença da imagem." };
  }
  return null;
}

function FormMuseu({ inicial }: { inicial: Museu | null }) {
  const [form, setForm] = useState(() => paraFormulario(inicial));
  const [configurado, setConfigurado] = useState(inicial !== null);
  const { enviar, aEnviar, erro, erros, sucesso, mostrarErroCampo } = useEnvio();

  // Muda um campo. Usa a versão mais recente do formulário
  // (o upload da imagem acaba depois de um await e o utilizador pode ter escrito entretanto).
  function mudar(campo: keyof Formulario, valor: string) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  async function aoSubmeter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const problema = validar(form);
    if (problema) {
      mostrarErroCampo(problema.campo, problema.mensagem);
      return;
    }

    await enviar(async () => {
      const resposta = await guardarMuseu(paraMuseu(form));
      // Fica igual ao que a API gravou (ex.: sem espaços a mais)
      setForm(paraFormulario(resposta.museu));
      setConfigurado(true);
      return "Dados do museu guardados. Já aparecem no guia.";
    });
  }

  return (
    <section className="pagina">
      <div className="linha entre">
        <h1>Dados do museu</h1>
        {/* O botão está fora do <form>: o atributo "form" liga-o ao formulário */}
        <button className="botao pequeno" type="submit" form="form-museu" disabled={aEnviar}>
          {aEnviar ? "A guardar…" : "Guardar alterações"}
        </button>
      </div>

      {!configurado && (
        <Mensagem tipo="aviso" texto="O museu ainda não tem dados. Preenche e guarda para aparecerem no guia." />
      )}
      <Mensagem tipo="erro" texto={erro} />
      <Mensagem tipo="sucesso" texto={sucesso} />
      {sucesso && (
        <p>
          <Link to="/guia">Ver no guia</Link>
        </p>
      )}

      <form id="form-museu" className="museu-grelha" onSubmit={aoSubmeter} noValidate>
        <div className="cartao formulario museu-dados">
          <Campo
            rotulo="Nome"
            required
            maxLength={100}
            value={form.nome}
            onChange={(e) => mudar("nome", e.target.value)}
            erro={erros.nome}
          />
          <CampoTexto
            rotulo="Descrição"
            required
            rows={5}
            maxLength={2000}
            value={form.descricao}
            onChange={(e) => mudar("descricao", e.target.value)}
            erro={erros.descricao}
          />
          <div className="grelha-2">
            <Campo
              rotulo="Email"
              type="email"
              autoComplete="off"
              value={form.email}
              onChange={(e) => mudar("email", e.target.value)}
              erro={erros["contactos.email"]}
            />
            <Campo
              rotulo="Telefone"
              type="tel"
              autoComplete="off"
              maxLength={20}
              value={form.telefone}
              onChange={(e) => mudar("telefone", e.target.value)}
              erro={erros["contactos.telefone"]}
            />
          </div>
          <Campo
            rotulo="Morada"
            maxLength={200}
            value={form.morada}
            onChange={(e) => mudar("morada", e.target.value)}
            erro={erros["contactos.morada"]}
          />
          <CampoTexto
            rotulo="Horário"
            rows={2}
            maxLength={300}
            ajuda="Ex.: Terça a domingo, 10h às 18h. Encerra a 25 de dezembro."
            value={form.horario}
            onChange={(e) => mudar("horario", e.target.value)}
            erro={erros.horario}
          />
        </div>

        <div className="cartao formulario museu-imagem">
          <h2>Imagem de apresentação</h2>
          <EscolherImagem
            url={form.imagemUrl}
            textoAlternativo="Imagem de apresentação do museu"
            aoMudar={(url) => mudar("imagemUrl", url)}
            erro={erros["imagem.url"]}
          />
          <Campo
            rotulo="Fonte e licença"
            maxLength={200}
            ajuda="Ex.: Wikimedia Commons, CC BY-SA 4.0. Obrigatório com imagem."
            value={form.creditos}
            onChange={(e) => mudar("creditos", e.target.value)}
            erro={erros["imagem.creditos"]}
          />
        </div>
      </form>
    </section>
  );
}