import { useId, useState, type SubmitEvent } from "react";
import Campo from "../../components/Campo";
import CampoTexto from "../../components/CampoTexto";
import Mensagem from "../../components/Mensagem";
import { useEnvio } from "../../hooks/useEnvio";
import { criarDesafio, guardarDesafio } from "../../api/desafios";
import type { Ponto } from "../../types/ponto";
import {
  MAX_OPCOES,
  MIN_OPCOES,
  PONTUACAO_MAXIMA,
  PONTUACAO_MINIMA,
  type DadosDesafio,
  type Desafio,
} from "../../types/desafio";

interface Props {
  desafio: Desafio | null; // null = novo desafio
  pontos: Ponto[]; // para a lista "Ponto de interesse"
  aCarregarPontos: boolean;
  focar: boolean; // põe o cursor na lista do ponto ao abrir (ex.: depois de carregar em "Editar")
  aoGuardar: () => void; // a lista volta a ser pedida à API
  aoFechar: () => void; // volta a "Novo desafio"
}

// Campos do formulário (texto, como os inputs os devolvem)
interface Formulario {
  ponto: string;
  pergunta: string;
  opcoes: string[];
  correta: number; // posição da opção marcada (-1 = nenhuma)
  pontuacao: string;
}

function paraFormulario(desafio: Desafio | null): Formulario {
  return {
    ponto: desafio?.ponto?._id ?? "",
    pergunta: desafio?.pergunta ?? "",
    opcoes: desafio ? [...desafio.opcoes] : ["", ""],
    correta: desafio?.indiceCorreto ?? -1,
    pontuacao: desafio ? String(desafio.pontuacao) : "10",
  };
}

// Formato que a API espera no POST e no PUT
function paraDesafio(form: Formulario): DadosDesafio {
  return {
    ponto: form.ponto,
    pergunta: form.pergunta,
    opcoes: form.opcoes,
    indiceCorreto: form.correta,
    pontuacao: Number(form.pontuacao),
  };
}

// Validação no browser com as mesmas regras e mensagens da API.
function validar(form: Formulario): { campo: string; mensagem: string } | null {
  if (!form.ponto) {
    return { campo: "ponto", mensagem: "Escolhe um ponto de interesse." };
  }
  if (form.pergunta.trim().length < 5) {
    return { campo: "pergunta", mensagem: "A pergunta tem de ter pelo menos 5 caracteres." };
  }
  const opcoes = form.opcoes.map((opcao) => opcao.trim().toLowerCase());
  if (opcoes.some((opcao) => opcao === "")) {
    return { campo: "opcoes", mensagem: "As opções não podem ficar vazias." };
  }
  if (new Set(opcoes).size !== opcoes.length) {
    return { campo: "opcoes", mensagem: "As opções não podem ser repetidas." };
  }
  if (form.correta < 0) {
    return { campo: "indiceCorreto", mensagem: "Marca a opção correta." };
  }
  const pontuacao = Number(form.pontuacao);
  if (!form.pontuacao || !Number.isInteger(pontuacao)) {
    return { campo: "pontuacao", mensagem: "A pontuação tem de ser um número inteiro." };
  }
  if (pontuacao < PONTUACAO_MINIMA || pontuacao > PONTUACAO_MAXIMA) {
    return { campo: "pontuacao", mensagem: `A pontuação tem de ser entre ${PONTUACAO_MINIMA} e ${PONTUACAO_MAXIMA}.` };
  }
  return null;
}

// Formulário para criar ou editar um desafio
export default function FormDesafio({ desafio, pontos, aCarregarPontos, focar, aoGuardar, aoFechar }: Props) {
  const [form, setForm] = useState(() => paraFormulario(desafio));
  // id do desafio a editar. Depois de criar, passa a ser o do desafio novo.
  const [id, setId] = useState(desafio?._id ?? null);
  const { enviar, aEnviar, erro, erros, sucesso, mostrarErroCampo } = useEnvio();
  const idPonto = useId(); // também dá o nome ao grupo das opções (só deste formulário)
  const idErroOpcoes = useId();

  function mudar(campo: "ponto" | "pergunta" | "pontuacao", valor: string) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  function mudarOpcao(indice: number, texto: string) {
    setForm((atual) => ({ ...atual, opcoes: atual.opcoes.map((opcao, i) => (i === indice ? texto : opcao)) }));
  }

  function marcarCorreta(indice: number) {
    setForm((atual) => ({ ...atual, correta: indice }));
  }

  function adicionarOpcao() {
    setForm((atual) => ({ ...atual, opcoes: [...atual.opcoes, ""] }));
  }

  // Tira a opção e acerta a marcada: se era esta, fica nenhuma; se estava abaixo, sobe uma posição
  function retirarOpcao(indice: number) {
    setForm((atual) => {
      let correta = atual.correta;
      if (correta === indice) correta = -1;
      else if (correta > indice) correta = correta - 1;
      return { ...atual, opcoes: atual.opcoes.filter((_, i) => i !== indice), correta };
    });
  }

  async function aoSubmeter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const problema = validar(form);
    if (problema) {
      mostrarErroCampo(problema.campo, problema.mensagem);
      return;
    }

    await enviar(async () => {
      const dados = paraDesafio(form);
      const resposta = id ? await guardarDesafio(id, dados) : await criarDesafio(dados);
      // Fica igual ao que a API gravou (ex.: sem espaços a mais)
      setForm(paraFormulario(resposta.desafio));
      setId(resposta.desafio._id);
      aoGuardar();
      return id ? "Desafio guardado." : "Desafio criado em rascunho. Um Gestor pode publicá-lo na lista.";
    });
  }

  // Erros das opções: da lista toda ("opcoes"), de uma opção ("opcoes.1") ou da opção correta
  const erroOpcoes =
    erros.opcoes ?? Object.entries(erros).find(([campo]) => campo.startsWith("opcoes."))?.[1] ?? erros.indiceCorreto;

  // Se o ponto do desafio não vier na lista (ex.: mais de 50 pontos), junta-o para não se perder
  const pontoAtual = desafio?.ponto;
  const semPontoAtual = !!pontoAtual && !pontos.some((ponto) => ponto._id === pontoAtual._id);

  return (
    <form className="cartao formulario lista-painel" onSubmit={aoSubmeter} noValidate>
      <h2>{id ? "Editar desafio" : "Novo desafio"}</h2>

      <Mensagem tipo="erro" texto={erro} />
      <Mensagem tipo="sucesso" texto={sucesso} />

      <div className="campo">
        <label htmlFor={idPonto}>Ponto de interesse</label>
        <select
          id={idPonto}
          className="entrada"
          required
          autoFocus={focar}
          disabled={aCarregarPontos}
          aria-invalid={erros.ponto ? true : undefined}
          value={form.ponto}
          onChange={(e) => mudar("ponto", e.target.value)}
        >
          <option value="">{aCarregarPontos ? "A carregar pontos…" : "Escolher ponto…"}</option>
          {semPontoAtual && <option value={pontoAtual._id}>{pontoAtual.titulo}</option>}
          {pontos.map((ponto) => (
            <option key={ponto._id} value={ponto._id}>
              {ponto.titulo}
              {ponto.publicado ? "" : " (rascunho)"}
            </option>
          ))}
        </select>
        {erros.ponto && <span className="erro-campo">{erros.ponto}</span>}
      </div>

      <CampoTexto
        rotulo="Pergunta"
        required
        rows={2}
        maxLength={300}
        value={form.pergunta}
        onChange={(e) => mudar("pergunta", e.target.value)}
        erro={erros.pergunta}
      />

      <fieldset className="desafio-opcoes" aria-describedby={erroOpcoes ? idErroOpcoes : undefined}>
        <legend>
          Opções ({MIN_OPCOES} a {MAX_OPCOES}) · marca a correta
        </legend>

        {form.opcoes.map((opcao, indice) => (
          <div key={indice} className="desafio-opcao">
            <input
              type="radio"
              name={`${idPonto}-correta`}
              aria-label={`Opção ${indice + 1} correta`}
              checked={form.correta === indice}
              onChange={() => marcarCorreta(indice)}
            />
            <input
              className="entrada ocupa"
              aria-label={`Opção ${indice + 1}`}
              maxLength={150}
              value={opcao}
              onChange={(e) => mudarOpcao(indice, e.target.value)}
            />
            {form.opcoes.length > MIN_OPCOES && (
              <button
                type="button"
                className="chip"
                aria-label={`Retirar opção ${indice + 1}`}
                onClick={() => retirarOpcao(indice)}
              >
                Retirar
              </button>
            )}
          </div>
        ))}

        {erroOpcoes && (
          <span id={idErroOpcoes} className="erro-campo">
            {erroOpcoes}
          </span>
        )}

        {form.opcoes.length < MAX_OPCOES && (
          <button type="button" className="chip" onClick={adicionarOpcao}>
            Adicionar opção
          </button>
        )}
      </fieldset>

      <Campo
        rotulo="Pontuação"
        type="number"
        inputMode="numeric"
        required
        min={PONTUACAO_MINIMA}
        max={PONTUACAO_MAXIMA}
        step={1}
        ajuda="Pontos ganhos por acertar à primeira."
        value={form.pontuacao}
        onChange={(e) => mudar("pontuacao", e.target.value)}
        erro={erros.pontuacao}
      />

      <div className="linha">
        <button className="botao pequeno" type="submit" disabled={aEnviar}>
          {aEnviar ? "A guardar…" : id ? "Guardar" : "Criar desafio"}
        </button>
        <button className="chip" type="button" onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}