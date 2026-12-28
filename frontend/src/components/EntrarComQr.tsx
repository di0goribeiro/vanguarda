import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useEnvio } from "../hooks/useEnvio";
import Mensagem from "./Mensagem";

// Tipo da função que lê o QR Code (é só o tipo: não descarrega a biblioteca)
type LerQr = typeof import("jsqr").default;

// Explica porque é que a câmara não abriu
function mensagemDaCamara(err: unknown): string {
  const nome = err instanceof Error ? err.name : "";
  if (nome === "NotAllowedError") return "Sem permissão para usar a câmara. Autoriza-a no browser e tenta outra vez.";
  if (nome === "NotFoundError") return "Não foi encontrada nenhuma câmara neste dispositivo.";
  return "Não foi possível abrir a câmara. Entra com username e password.";
}

// Cartão "Entrar com QR Code" do login (mockup bo-login):
// lê com a câmara o código gerado no Perfil de outro dispositivo.
export default function EntrarComQr() {
  const { entrarComQr } = useAuth();
  const { enviar, aEnviar, erro, erros } = useEnvio();
  const [ligada, setLigada] = useState(false);
  const [erroCamara, setErroCamara] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null); // imagem da câmara
  const temporizadorRef = useRef(0);

  const desligar = useCallback(() => {
    clearInterval(temporizadorRef.current);
    streamRef.current?.getTracks().forEach((faixa) => faixa.stop());
    streamRef.current = null;
    setLigada(false);
  }, []);

  // Ao sair da página, a câmara nunca fica ligada
  useEffect(() => desligar, [desligar]);

  async function ligar() {
    setErroCamara("");
    setLigada(true);
    try {
       // A biblioteca que lê o código só é descarregada aqui, quando é mesmo precisa
      const { default: lerQr } = await import("jsqr");

      // "environment" = câmara de trás no telemóvel. No PC usa a que houver.
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const video = videoRef.current;
      if (!video) {
        // A página fechou enquanto o browser pedia autorização
        stream.getTracks().forEach((faixa) => faixa.stop());
        return;
      }
      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();
      temporizadorRef.current = window.setInterval(() => procurarCodigo(lerQr), 250); // 4 vezes por segundo
    } catch (err) {
      desligar();
      setErroCamara(mensagemDaCamara(err));
    }
  }

  // Tira uma fotografia ao vídeo e procura nela um QR Code
  function procurarCodigo(lerQr: LerQr) {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return; // o vídeo ainda não começou

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const contexto = canvas.getContext("2d");
    if (!contexto) return;

    contexto.drawImage(video, 0, 0);
    const imagem = contexto.getImageData(0, 0, canvas.width, canvas.height);
    const codigo = lerQr(imagem.data, imagem.width, imagem.height);
    if (!codigo?.data) return;

    desligar(); // já temos o código: desliga a câmara e envia-o uma só vez
    enviar(() => entrarComQr(codigo.data));
  }

  return (
    <section className="cartao entrar-qr" aria-labelledby="titulo-entrar-qr">
      <h2 id="titulo-entrar-qr">Entrar com QR Code</h2>
      <p>Num dispositivo onde já tens sessão, abre o Perfil e gera um código. Depois lê-o aqui com a câmara.</p>

      <div className="camara">
        <video ref={videoRef} hidden={!ligada} muted playsInline aria-label="Imagem da câmara" />
        {!ligada && <span>{aEnviar ? "A entrar…" : "Pré-visualização da câmara"}</span>}
      </div>

      <Mensagem tipo="erro" texto={erroCamara || erros.token || erro} />

      <button type="button" className="chip" disabled={aEnviar} onClick={ligada ? desligar : ligar}>
        {ligada ? "Desligar câmara" : "Ativar câmara"}
      </button>
      <p className="mut">O código expira ao fim de 60 segundos.</p>
    </section>
  );
}