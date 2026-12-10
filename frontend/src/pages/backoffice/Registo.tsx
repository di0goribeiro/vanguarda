import { useState, type SubmitEvent } from "react";
import { Link } from "react-router";
import BotaoTema from "../../components/BotaoTema";
import Campo from "../../components/Campo";
import { errosPorCampo, mensagemDeErro, pedirRegisto } from "../../api/auth";

const VAZIO = { nome: "", email: "", username: "", password: "", confirmar: "" };

// Página "Pedir conta" (mockup bo-registo). A conta fica pendente até o Administrador aprovar.
export default function Registo() {
  const [dados, setDados] = useState(VAZIO);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  // Atualiza um campo do formulário
  function mudar(campo: keyof typeof VAZIO, valor: string) {
    setDados({ ...dados, [campo]: valor });
  }

  async function enviar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setErros({});
    setErro("");
    setSucesso("");

    // A confirmação só existe no formulário: a API não a recebe
    if (dados.password !== dados.confirmar) {
      setErros({ confirmar: "As passwords não são iguais." });
      return;
    }

    setAEnviar(true);
    try {
      await pedirRegisto({
        nome: dados.nome,
        email: dados.email,
        username: dados.username,
        password: dados.password,
      });
      setSucesso("Pedido enviado. Vais poder entrar quando o Administrador aprovar.");
      setDados(VAZIO);
    } catch (err) {
      setErros(errosPorCampo(err));
      setErro(mensagemDeErro(err));
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <main className="pagina-form">
      <div className="pagina-form-topo">
        <span className="logo">
          <img src="/logo.svg" alt="" width="32" height="32" />
          Vanguarda · Backoffice
        </span>
        <BotaoTema />
      </div>

      <form className="cartao formulario" onSubmit={enviar} noValidate>
        <h1>Pedir conta</h1>
        <p className="mut">
          A conta é criada com o perfil <b>Utilizador</b> e fica pendente até o Administrador aprovar.
        </p>

        <Campo
          rotulo="Nome"
          autoComplete="name"
          required
          maxLength={50}
          value={dados.nome}
          onChange={(e) => mudar("nome", e.target.value)}
          erro={erros.nome}
        />
        <Campo
          rotulo="Email"
          type="email"
          autoComplete="email"
          required
          value={dados.email}
          onChange={(e) => mudar("email", e.target.value)}
          erro={erros.email}
        />
        <Campo
          rotulo="Username"
          autoComplete="username"
          required
          maxLength={30}
          value={dados.username}
          onChange={(e) => mudar("username", e.target.value)}
          erro={erros.username}
        />
        <Campo
          rotulo="Password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={72}
          ajuda="Mínimo 8 caracteres, com letras e números."
          value={dados.password}
          onChange={(e) => mudar("password", e.target.value)}
          erro={erros.password}
        />
        <Campo
          rotulo="Confirmar password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={72}
          value={dados.confirmar}
          onChange={(e) => mudar("confirmar", e.target.value)}
          erro={erros.confirmar}
        />

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        {sucesso && (
          <p className="sucesso" role="status">
            {sucesso}
          </p>
        )}

        <button className="botao largo" type="submit" disabled={aEnviar}>
          {aEnviar ? "A enviar…" : "Enviar pedido"}
        </button>

        <Link to="/backoffice/login">Voltar ao login</Link>
      </form>
    </main>
  );
}
