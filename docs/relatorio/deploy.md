# Deploy da aplicação

Registo da publicação do Vanguarda, seguindo a Aula 11 (SEO e publicação de aplicações web).

## 1. Endereços

| Parte | Onde | Endereço |
| --- | --- | --- |
| Interface (guia e backoffice) | Vercel | https://vanguarda-museu.vercel.app |
| API | Render (Web Service, plano Free, Frankfurt) | https://vanguarda-api.onrender.com |
| Documentação da API | Swagger | https://vanguarda-api.onrender.com/api/docs |
| Base de dados | MongoDB Atlas (M0) | BD `vanguarda` |

**Commit publicado:** `__________` (hash em Render → Events e Vercel → Deployments, ou `git log -1 --oneline` no `main`).
**Data:** 21/12/2026.

## 2. Arquitetura

```
Browser ──► https://vanguarda-museu.vercel.app          (React + Vite)
              ├─ /api/...      ──proxy──► Render (Express)  ──► Atlas
              └─ /uploads/...  ──proxy──► Render (Express)  ──► Atlas
```

- O frontend chama a API pelo próprio endereço da Vercel (`/api/...`). O `frontend/vercel.json` reencaminha esses pedidos para o Render.
- Qualquer outra rota (ex.: `/guia/salas`) devolve o `index.html` e o React Router trata dela.
- A cadeia de ligação ao Atlas (`MONGODB_URI`) e o `JWT_SECRET` só existem no Render.

## 3. Configuração

### Render
| Campo | Valor |
| --- | --- |
| Root Directory | `backend` |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Auto-Deploy | ligado, branch `main` |
| Node.js | 24.x (`engines` no `package.json`) |

Variáveis de ambiente (só os nomes): `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, `TRUST_PROXY=4`.

### Vercel
| Campo | Valor |
| --- | --- |
| Root Directory | `frontend` |
| Preset | Vite (build `npm run build`, saída `dist`) |
| Branch de produção | `main` |
| Node.js | 24.x (`engines` no `package.json`) |

### MongoDB Atlas
- Utilizador próprio da API (`vanguarda-api`) só com `readWrite` na BD `vanguarda`.
- Network Access: intervalos de IP de saída do Render (Connect → Outbound) + IP de casa para o Compass. *(Se se usou `0.0.0.0/0`, escrever aqui porquê.)*
- A BD deixou de ser a `test` (por defeito, sem nome na URI) e passou a ser `vanguarda`. Os dados foram copiados no Compass (Export/Import em JSON, que mantém os `ObjectId`).

## 4. Decisões e diferenças em relação à Aula 11

| Aula 11 | Vanguarda | Porquê |
| --- | --- | --- |
| O frontend chama a API diretamente com `VITE_API_URL` | A Vercel faz de proxy para o Render | A sessão usa um cookie `httpOnly`. Com a API noutro domínio o cookie seria de outro site, e o próprio PDF avisa que esses cookies podem ser bloqueados (o Safari bloqueia-os por defeito). Com o proxy o cookie fica `SameSite=Lax`, `Secure` e `httpOnly`, e o código do React não muda. |
| `MONGO_URI` | `MONGODB_URI` | Só o nome. O projeto usa este desde o início. |
| Ficheiros no disco do servidor | Imagens e PDFs guardados no MongoDB (modelo `Ficheiro`) | O disco do Render grátis apaga-se em cada deploy, reinício ou quando o serviço adormece. Os ficheiros têm no máximo 5 MB e um documento pode ter 16 MB. Os URLs continuam `/uploads/<nome>`. |
| — | `app.set("trust proxy", 4)` | Há 4 saltos entre o browser e o Express (Vercel, Cloudflare, proxy interno do Render). Sem isto, o limite de 5 logins falhados por minuto apanhava todos os utilizadores ao mesmo tempo. O valor foi medido (secção 6). |
| — | `Cache-Control: no-store` nas respostas da API | A Vercel pode guardar em cache respostas do proxy. Isto garante que a resposta de `/api/me` de uma pessoa nunca é servida a outra. |
| Escuta em `0.0.0.0` com `process.env.PORT` | Igual (`server.ts`) | Exigido pelo Render. |

## 5. Validação online

| Teste | Resultado |
| --- | --- |
| `GET /api/health` pela Vercel | ☐ `{"status":"ok"}` |
| Rota de dados: `GET /api/salas` | ☐ |
| `/guia` abre; F5 em `/guia/salas` não dá 404 | ☐ |
| Login com `admin.demo` (F12 → Network: `POST /api/auth/login` 200, `Set-Cookie` com `HttpOnly; Secure; SameSite=Lax`) | ☐ |
| F5 numa página protegida (`/backoffice/pontos`) mantém a sessão | ☐ |
| Terminar sessão | ☐ |
| Login no telemóvel (Safari ou Chrome) | ☐ |
| Enviar uma imagem, guardar, fazer novo deploy e a imagem continua lá | ☐ |
| QR de um ponto abre `https://vanguarda-museu.vercel.app/guia/pontos/<id>` | ☐ |
| Swagger em `/api/docs` | ☐ |

## 6. Problemas encontrados e como foram resolvidos

| Sintoma | Onde procurei | Causa | Correção | Como confirmei |
| --- | --- | --- | --- | --- |
| O build no Render mostrou "9 vulnerabilities (5 moderate, 4 critical)" | Logs do Render e `npm audit` | O `mongoose` 9.12 usava uma versão do driver `mongodb` com falhas críticas | `npm install mongoose@9.13.6`, `npm uninstall nodemon` (não era usado), `npm audit fix`. O que sobra é só de desenvolvimento (`mongodb-memory-server`, `swagger-jsdoc`) e não vai para produção | `npm audit` já não lista o `mongodb` do `mongoose`; testes passam |
| Não era possível usar a BD `vanguarda` | Compass | Já existia uma BD de teste chamada `Vanguarda` e o MongoDB não aceita duas BDs que só diferem nas maiúsculas | Apaguei a `Vanguarda` de teste e criei a `vanguarda` com os dados da `test` | Backoffice no PC mostra as salas e pontos com a BD nova |
| Os comandos `npm` criaram `package.json` e `node_modules` na raiz do repositório | `git status` | Os comandos foram corridos na pasta `vanguarda` em vez de `vanguarda/backend` | Apaguei os 3 ficheiros da raiz (não estavam no git) e repeti os comandos em `backend` | `git status` sem ficheiros novos na raiz |
| O backend publicado não tinha as alterações do deploy | `git log` e `git status` | O 1.º PR (#106) só levou o `vercel.json` e o README; as alterações do backend estavam por commitar | Novo PR (#107) com o backend | Deploy novo no Render |
| O `/api/health` não mostrava a cadeia de IPs | `git log origin/main` | A alteração temporária estava só no PC | Commit, PR e merge para o `main` | `/api/health` passou a mostrar `x-forwarded-for` |
| Valor de `TRUST_PROXY` desconhecido | `x-forwarded-for` mostrado temporariamente no `/api/health` | A cadeia tinha o IP do cliente e mais 3 (Vercel, Cloudflare, Render) | `TRUST_PROXY=4` no Render e `/api/health` reposto | |

## 7. Integração e deploy contínuos

- Cada merge para o `main` publica automaticamente no Render (API) e na Vercel (interface).
- Antes do merge: `npm test` e `npm run build` no backend e no frontend.

## 8. Limitações do plano grátis

- O Render adormece ao fim de 15 minutos sem pedidos e demora cerca de 1 minuto a acordar. Antes de uma demonstração, abrir `/api/health` uns minutos antes.
- O Render dá 750 horas grátis por mês, partilhadas pelos serviços grátis da conta.
- O Atlas M0 tem 512 MB, o que chega para os dados e imagens de demonstração.
- O proxy da Vercel não passa WebSockets: o chat (Socket.io) vai ligar-se diretamente ao Render.
