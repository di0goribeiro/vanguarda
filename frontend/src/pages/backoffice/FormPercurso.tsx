import { useId, useState, type SubmitEvent } from "react";
import Campo from "../../components/Campo";
import CampoTexto from "../../components/CampoTexto";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { useEnvio } from "../../hooks/useEnvio";
import { criarPercurso, guardarPercurso } from "../../api/percursos";
import { URL_PONTOS } from "../../api/pontos";
import type { ListaPontos } from "../../types/ponto";
import {
  DURACAO_MAXIMA,
  DURACAO_MINIMA,
  MAX_PONTOS,
  type DadosPercurso,
  type Percurso,
} from "../../types/percurso";

interface Props {
  percurso: Percurso | null; // null = novo percurso
  focar: boolean; // põe o cursor no nome ao abrir (ex.: depois de carregar em "Editar")
  aoGuardar: () => void; // a lista volta a ser pedida à API
  aoFechar: () => void; // volta a "Novo percurso"
}

// Ponto na lista ordenada do formulário (só o que é preciso mostrar)
interface PontoEscolhido {
  _id: string;
  titulo: string;
  sala: string; // nome da sala
  publicado: boolean;
}

// Campos do formulário (a duração fica em texto, como o input a devolve)
interface Formulario {
  nome: string;
  descricao: string;
  duracao: string;
  pontos: PontoEscolhido[]; // pela ordem do percurso
}

// Todos os pontos para a lista "Ponto a adicionar" (a API dá no máximo 50 por página)
const URL_TODOS_PONTOS = `${URL_PONTOS}?limit=50&sort=titulo`;

function paraFormulario(percurso: Percurso | null): Formulario {
  return {
    nome: percurso?.nome ?? "",
    descricao: percurso?.descricao ?? "",
    duracao: percurso ? String(percurso.duracaoMin) : "",
    pontos: (percurso?.pontos ?? []).map((ponto) => ({
      _id: ponto._id,
      titulo: ponto.titulo,
      sala: ponto.sala?.nome ?? "",
      publicado: ponto.publicado,
    })),
  };
}

// Formato que a API espera no POST e no PUT: os ids dos pontos, por ordem
function paraPercurso(form: Formulario): DadosPercurso {
  return {
    nome: form.nome,
    descricao: form.descricao,
    duracaoMin: Number(form.duracao),
    pontos: form.pontos.map((ponto) => ponto._id),
  };
}

// Validação no browser com as mesmas regras e mensagens da API (RNF04)
function validar(form: Formulario): { campo: string; mensagem: string } | null {
  if (form.nome.trim().length < 2) {
    return { campo: "nome", mensagem: "O nome tem de ter pelo menos 2 letras." };
  }
  if (form.descricao.trim().length < 10) {
    return { campo: "descricao", mensagem: "A descrição tem de ter pelo menos 10 caracteres." };
  }
  const duracao = Number(form.duracao);
  if (!form.duracao || !Number.isInteger(duracao)) {
    return { campo: "duracaoMin", mensagem: "A duração tem de ser um número inteiro de minutos." };
  }
  if (duracao < DURACAO_MINIMA || duracao > DURACAO_MAXIMA) {
    return { campo: "duracaoMin", mensagem: `A duração tem de ser entre ${DURACAO_MINIMA} e ${DURACAO_MAXIMA} minutos.` };
  }
  if (form.pontos.length === 0) {
    return { campo: "pontos", mensagem: "Escolhe pelo menos um ponto." };
  }
  return null;
}

// Formulário para criar ou editar um percurso e ordenar os pontos (mockup bo-percursos)
export default function FormPercurso({ percurso, focar, aoGuardar, aoFechar }: Props) {
  const [form, setForm] = useState(() => paraFormulario(percurso));
  // id do percurso a editar. Depois de criar, passa a ser o do percurso novo.
  const [id, setId] = useState(percurso?._id ?? null);
  const [escolhido, setEscolhido] = useState(""); // id do ponto na lista "Ponto a adicionar"
  const { enviar, aEnviar, erro, erros, sucesso, mostrarErroCampo } = useEnvio();
  const todos = useApi<ListaPontos>(URL_TODOS_PONTOS);
  const idSelect = useId();
  const idErroPontos = useId();

  function mudar(campo: "nome" | "descricao" | "duracao", valor: string) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  function mudarPontos(pontos: PontoEscolhido[]) {
    setForm((atual) => ({ ...atual, pontos }));
  }

  // Troca o ponto da posição "indice" com o de cima (-1) ou o de baixo (+1)
  function mover(indice: number, direcao: -1 | 1) {
    const pontos = [...form.pontos];
    const outro = indice + direcao;
    [pontos[indice], pontos[outro]] = [pontos[outro], pontos[indice]];
    mudarPontos(pontos);
  }

  function retirar(indice: number) {
    mudarPontos(form.pontos.filter((_, i) => i !== indice));
  }

  // Junta o ponto escolhido no fim do percurso
  function adicionar() {
    const ponto = todos.dados?.pontos.find((p) => p._id === escolhido);
    if (!ponto) return;
    mudarPontos([...form.pontos, { _id: ponto._id, titulo: ponto.titulo, sala: ponto.sala?.nome ?? "", publicado: ponto.publicado }]);
    setEscolhido("");
  }

  async function aoSubmeter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const problema = validar(form);
    if (problema) {
      mostrarErroCampo(problema.campo, problema.mensagem);
      return;
    }

    await enviar(async () => {
      const dados = paraPercurso(form);
      const resposta = id ? await guardarPercurso(id, dados) : await criarPercurso(dados);
      // Fica igual ao que a API gravou (a ordem dos pontos também)
      setForm(paraFormulario(resposta.percurso));
      setId(resposta.percurso._id);
      aoGuardar();
      return id ? "Percurso guardado." : "Percurso criado em rascunho. Um Gestor pode publicá-lo na lista.";
    });
  }

  // Na lista "Ponto a adicionar" só aparecem os que ainda não estão no percurso
  const jaEscolhidos = new Set(form.pontos.map((ponto) => ponto._id));
  const disponiveis = (todos.dados?.pontos ?? []).filter((ponto) => !jaEscolhidos.has(ponto._id));
  const cheio = form.pontos.length >= MAX_PONTOS;

  return (
    <form className="cartao formulario lista-painel percurso-form" onSubmit={aoSubmeter} noValidate>
      <h2>{id ? "Editar percurso" : "Novo percurso"}</h2>

      <Mensagem tipo="erro" texto={erro} />
      <Mensagem tipo="sucesso" texto={sucesso} />

      <div className="grelha-2">
        <Campo
          rotulo="Nome"
          required
          maxLength={100}
          autoFocus={focar}
          value={form.nome}
          onChange={(e) => mudar("nome", e.target.value)}
          erro={erros.nome}
        />
        <Campo
          rotulo="Duração estimada (min)"
          type="number"
          inputMode="numeric"
          required
          min={DURACAO_MINIMA}
          max={DURACAO_MAXIMA}
          step={1}
          value={form.duracao}
          onChange={(e) => mudar("duracao", e.target.value)}
          erro={erros.duracaoMin}
        />
      </div>
      <CampoTexto
        rotulo="Descrição"
        required
        rows={3}
        maxLength={2000}
        value={form.descricao}
        onChange={(e) => mudar("descricao", e.target.value)}
        erro={erros.descricao}
      />

      <fieldset className="percurso-pontos" aria-describedby={erros.pontos ? idErroPontos : undefined}>
        <legend>Pontos do percurso (por ordem)</legend>

        {form.pontos.length === 0 && <p className="mut">Ainda não há pontos. Escolhe-os na lista em baixo.</p>}

        <ol className="lista-ordem">
          {form.pontos.map((ponto, indice) => (
            <li key={ponto._id} className="item-ordem">
              <b aria-hidden="true">{indice + 1}</b>
              <span className="ocupa">
                {ponto.titulo}
                {ponto.sala && ` · ${ponto.sala}`}
                {!ponto.publicado && <span className="etiqueta">Rascunho</span>}
              </span>
              <button
                type="button"
                className="botao-icone"
                aria-label={`Subir ${ponto.titulo}`}
                disabled={indice === 0}
                onClick={() => mover(indice, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="botao-icone"
                aria-label={`Descer ${ponto.titulo}`}
                disabled={indice === form.pontos.length - 1}
                onClick={() => mover(indice, 1)}
              >
                ↓
              </button>
              <button type="button" className="chip" aria-label={`Retirar ${ponto.titulo}`} onClick={() => retirar(indice)}>
                Retirar
              </button>
            </li>
          ))}
        </ol>

        {erros.pontos && (
          <span id={idErroPontos} className="erro-campo">
            {erros.pontos}
          </span>
        )}

        {todos.erro && <Mensagem tipo="erro" texto={todos.erro} aoTentarOutraVez={todos.recarregar} />}

        <div className="linha">
          <label htmlFor={idSelect} className="so-leitor">
            Ponto a adicionar
          </label>
          <select
            id={idSelect}
            className="entrada ocupa"
            value={escolhido}
            disabled={cheio || todos.aCarregar}
            onChange={(e) => setEscolhido(e.target.value)}
          >
            <option value="">{todos.aCarregar ? "A carregar pontos…" : "Escolher ponto…"}</option>
            {disponiveis.map((ponto) => (
              <option key={ponto._id} value={ponto._id}>
                {ponto.titulo}
                {ponto.sala ? ` · ${ponto.sala.nome}` : ""}
                {ponto.publicado ? "" : " (rascunho)"}
              </option>
            ))}
          </select>
          <button type="button" className="chip" disabled={!escolhido} onClick={adicionar}>
            Adicionar
          </button>
        </div>
        <span className="mut">
          {cheio
            ? `Um percurso pode ter no máximo ${MAX_PONTOS} pontos.`
            : "No guia só aparecem os pontos publicados, pela ordem desta lista."}
        </span>
      </fieldset>

      <div className="linha">
        <button className="botao pequeno" type="submit" disabled={aEnviar}>
          {aEnviar ? "A guardar…" : id ? "Guardar" : "Criar percurso"}
        </button>
        <button className="chip" type="button" onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
