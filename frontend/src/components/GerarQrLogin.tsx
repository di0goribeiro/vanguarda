import { useEffect, useState } from "react";
import { gerarQrLogin } from "../api/auth";
import { useEnvio } from "../hooks/useEnvio";
import Mensagem from "./Mensagem";

// 52 → "0:52"
function minutos(segundos: number): string {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

// Cartão "Entrar noutro dispositivo" do Perfil (mockup bo-perfil):
// mostra um QR Code que serve uma só vez e dura 60 segundos.
export default function GerarQrLogin() {
  const [imagem, setImagem] = useState("");
  const [fim, setFim] = useState(0); // momento em que o código expira
  const [restam, setRestam] = useState(0); // segundos que faltam
  const { enviar, aEnviar, erro } = useEnvio();

  // Conta os segundos enquanto houver um código no ecrã
  useEffect(() => {
    if (!imagem) return;
    const temporizador = setInterval(() => {
      setRestam(Math.max(0, Math.ceil((fim - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(temporizador);
  }, [imagem, fim]);

  async function gerar() {
    await enviar(async () => {
      const dados = await gerarQrLogin();
      setImagem(dados.imagem);
      setFim(Date.now() + dados.segundos * 1000);
      setRestam(dados.segundos);
    });
  }

  return (
    <section className="cartao gerar-qr" aria-labelledby="titulo-gerar-qr">
      <h2 id="titulo-gerar-qr">Entrar noutro dispositivo</h2>
      <p>Gera um QR Code e lê-o no ecrã de login do outro dispositivo.</p>

      {imagem && restam > 0 && (
        <>
          <img src={imagem} alt="QR Code de login temporário" width="200" height="200" />
          <span className="aviso">Expira em {minutos(restam)}</span>
        </>
      )}
      {imagem && restam === 0 && <Mensagem tipo="aviso" texto="O código expirou. Gera um novo." />}
      <Mensagem tipo="erro" texto={erro} />

      <button type="button" className="chip" disabled={aEnviar} onClick={gerar}>
        {aEnviar ? "A gerar…" : imagem ? "Gerar novo código" : "Gerar código"}
      </button>
      <p className="mut">Só funciona uma vez. Não partilhes este código.</p>
    </section>
  );
}