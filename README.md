<div align="center">

<img src="docs/img/logo.svg" alt="Logótipo Vanguarda" width="120" />

# Vanguarda · Museu das Armas Antigas

**Backoffice e guia de visita (PWA) para um museu de armas antigas**

![React](https://img.shields.io/badge/React-TypeScript-7A4A1E?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-frontend-7A4A1E?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-7A4A1E?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-7A4A1E?logo=mongodb&logoColor=white)
![Swagger](https://img.shields.io/badge/API-Swagger-7A4A1E?logo=swagger&logoColor=white)
![Estado](https://img.shields.io/badge/estado-em%20desenvolvimento-C9A86A)

</div>

---

## 🌐 Online

| | Endereço |
| --- | --- |
| Guia de visita | https://vanguarda-museu.vercel.app/guia |
| Backoffice | https://vanguarda-museu.vercel.app/backoffice |
| API (Swagger) | https://vanguarda-api.onrender.com/api/docs |

> O backend está no plano grátis do Render: depois de 15 minutos sem uso adormece e o primeiro pedido demora cerca de 1 minuto.

## 📜 Sobre o projeto

O **Vanguarda** é um museu fictício dedicado às armas antigas, com salas organizadas por época: Idade Média, Armaduras e Pólvora. A plataforma tem duas partes:

- **Guia de visita**: os visitantes leem QR codes nos pontos de interesse, seguem percursos, respondem a desafios, ganham distinções, compram na loja e deixam a sua avaliação.
- **Backoffice**: os administradores e gestores gerem o museu, as salas, os pontos, os percursos, os desafios, os produtos e as encomendas, e consultam os dashboards.

Projeto desenvolvido para a UC de **Programação Web Avançada** (CTeSP, ESTG-IPP, 2026/27).

## 🛠️ Tecnologias

| Parte | Tecnologias |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Recharts (gráficos), PWA |
| Backend | Node.js, Express (MVC), TypeScript (ES Modules), Zod, Multer |
| Base de dados | MongoDB Atlas e Mongoose (imagens e PDFs também ficam na BD) |
| Autenticação | JWT em cookie `httpOnly`, login por QR Code (qrcode e jsQR), perfis Administrador, Gestor, Utilizador e Visitante |
| Documentação da API | Swagger / OpenAPI em `/api/docs` |
| Tempo real | Socket.io (chat e avisos de encomendas) |
| Testes | Vitest, Supertest, mongodb-memory-server e Testing Library |
| Qualidade | ESLint |
| Alojamento | Render (backend) e Vercel (frontend) |

## 📁 Estrutura

```
vanguarda/
├── backend/          API Express (MVC)
│   ├── src/
│   │   ├── config/       configuração, ligação à BD e Swagger
│   │   ├── models/       esquemas Mongoose
│   │   ├── controllers/  lógica de cada pedido
│   │   ├── services/     regras usadas por vários controllers
│   │   ├── routes/       endpoints da API
│   │   ├── middlewares/  autenticação, perfis, validação, uploads e erros
│   │   ├── sockets/      ligações em tempo real (Socket.io)
│   │   ├── validators/   esquemas Zod
│   │   ├── utils/        paginação e erros
│   │   ├── scripts/      criar o administrador
│   │   └── seed/         dados de demonstração
│   └── tests/        testes da API
├── frontend/         aplicação React (guia e backoffice)
│   ├── public/       manifest, service worker, página offline e ícones
│   ├── src/
│   │   ├── api/          pedidos ao backend
│   │   ├── components/   componentes reutilizáveis e layouts
│   │   ├── contexts/     sessão, visita, carrinho e tema
│   │   ├── hooks/        useApi, useEnvio, useAuth, useSessao, useCarrinho, useTema, useLigacao, useConversa
│   │   ├── pages/        ecrãs do guia e do backoffice
│   │   ├── routes/       rotas e rotas protegidas
│   │   ├── styles/       CSS
│   │   └── types/        tipos TypeScript
│   ├── tests/        testes dos ecrãs
│   └── vercel.json   proxy para a API e rotas do React Router
└── docs/             relatório e imagens
```

## 🚀 Como correr no PC

### Requisitos
- Node.js 24
- Conta no MongoDB Atlas

### Backend
```bash
cd backend
npm install
cp .env.example .env    # preencher MONGODB_URI, JWT_SECRET, ADMIN_* e DEMO_PASSWORD
npm run criar-admin     # cria o administrador
npm run seed            # cria as contas de demonstração
npm run dev
```
A API fica em http://localhost:3000 e a documentação em http://localhost:3000/api/docs.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
A aplicação fica em http://localhost:5173. O Vite envia os pedidos de `/api`, `/uploads` e `/socket.io` para o backend.

### Testes
```bash
cd backend && npm test
cd frontend && npm test
```

Os testes do backend usam uma base de dados temporária em memória, sem tocar no Atlas. Cobrem a autenticação (incluindo o login por QR Code) e as permissões, os conteúdos publicados, a pontuação sem duplicação, a visita única a cada ponto, as encomendas (quantidades, stock e preços), as ligações em tempo real (só com sessão válida), o chat (histórico, permissões e entrega das mensagens), os avisos de encomendas (quem os recebe e quando) e o dashboard (totais, filtro de datas e agrupamento).

## 🔑 Login por QR Code

Quem já tem sessão no backoffice pode entrar noutro dispositivo sem escrever a password:

1. No dispositivo com sessão, abrir **O meu perfil** e carregar em **Gerar código**.
2. No outro dispositivo, abrir o login, carregar em **Ativar câmara** e ler o código.

| Pedido | Quem | O que faz |
| --- | --- | --- |
| `POST /api/auth/qr` | Equipa | Gera o QR Code (60 segundos, uso único) |
| `POST /api/auth/qr/login` | Sem sessão | Troca o token lido por uma sessão |

Um código expirado, já usado ou substituído por outro devolve 401. Na coleção `qrlogins` fica só o hash do token. A câmara só funciona em HTTPS ou em `localhost`.

## ⚡ Tempo real

O Socket.io corre no mesmo servidor e na mesma porta da API. A ligação usa os cookies da sessão e é recusada se não houver sessão válida.

| Sala | Quem entra |
| --- | --- |
| `staff` | Administradores, Gestores e Utilizadores com sessão no backoffice |
| `sessao:<id>` | O visitante dessa visita |
| `user:<id>` | A própria conta (serve para terminar as ligações no logout) |
| `gestao` | Só Administradores e Gestores (avisos de encomendas novas) |

### Chat de apoio

As mensagens são enviadas pela API, que as guarda na coleção `mensagens` e só depois as entrega em tempo real, com o evento `mensagem`. Cada visita tem uma conversa.

| Pedido | Quem | O que faz |
| --- | --- | --- |
| `POST /api/mensagens` | Visitante | Envia uma mensagem à equipa |
| `GET /api/mensagens/minhas` | Visitante | Histórico da sua conversa |
| `PATCH /api/mensagens/minhas/lidas` | Visitante | Marca as respostas como lidas |
| `GET /api/mensagens/conversas` | Equipa | Lista de conversas, com as mensagens por ler |
| `GET /api/mensagens/conversas/:id` | Equipa | Histórico de uma conversa |
| `POST /api/mensagens/conversas/:id` | Equipa | Responde ao visitante |
| `PATCH /api/mensagens/conversas/:id/lidas` | Equipa | Marca a conversa como lida |

Equipa são os Administradores, Gestores e Utilizadores.
Ecrãs: `/guia/chat` para o visitante e `/backoffice/chat` para a equipa. Em qualquer outra página, uma mensagem nova mostra um toast com o botão "Abrir".

### Avisos de encomendas

| Evento | Quando | Quem recebe |
| --- | --- | --- |
| `encomenda-nova` | O pagamento simulado é aceite | Administradores e Gestores (sala `gestao`) |
| `encomenda-pronta` | O Gestor marca a encomenda como pronta | O visitante que a fez (sala `sessao:<id>`) |

Os dois aparecem como toast com o botão "Abrir", e a lista de encomendas que estiver aberta atualiza-se sozinha.

## 📊 Dashboard

| Pedido | Quem | O que faz |
| --- | --- | --- |
| `GET /api/dashboard` | Gestores e Administradores | Totais, média de satisfação e dados do gráfico |

Parâmetros opcionais: `de` e `ate` (AAAA-MM-DD) e `agrupar` (`dia`, `semana` ou `mes`). O filtro de datas é aplicado a todos os valores. As encomendas pendentes não contam.

Ecrã: `/backoffice/dashboard`, com os totais, a média de satisfação, o gráfico de visitas ou de percursos concluídos (Recharts) e as 3 encomendas mais recentes. Os valores do gráfico também se podem ver em tabela.

## 📱 PWA

A aplicação pode ser instalada no telemóvel e no PC, e tem uma página própria para quando não há internet.

| Ficheiro (`frontend/public/`) | Para que serve |
| --- | --- |
| `manifest.json` | Nome, cores, ícones e página inicial da app instalada (`/guia`) |
| `sw.js` | Service worker: sem internet, mostra a página offline |
| `offline.html` | Página "Estás sem ligação", no tema claro ou escuro |
| `icons/` | Ícones para Android, PC e iPhone |

**Instalar:** no Android (Chrome), menu ⋮ e **Instalar app** ou **Adicionar ao ecrã principal**; no iPhone (Safari), **Partilhar** e **Adicionar ao ecrã principal**; no PC (Chrome ou Edge), ícone de instalar na barra de endereço.

O service worker só guarda a página offline e o logótipo. Os dados da API nunca ficam guardados no dispositivo. Só funciona em HTTPS ou em `localhost`, e não é ligado com `npm run dev`: para o experimentar no PC, usar `npm run build` e `npm run preview`.

## ☁️ Deploy

| Parte | Onde | Configuração |
| --- | --- | --- |
| Backend | Render (Web Service, plano Free) | Root Directory `backend`, Build `npm ci --include=dev && npm run build`, Start `npm start`, Health Check `/api/health` |
| Frontend | Vercel | Root Directory `frontend`, preset Vite |
| Base de dados | MongoDB Atlas | BD `vanguarda`, utilizador só com `readWrite` nessa BD, IPs de saída do Render na Network Access |

Variáveis de ambiente no Render: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL` (endereço da Vercel) e `TRUST_PROXY`.

O frontend chama a API pelo próprio endereço da Vercel (`/api/...`, `/uploads/...` e `/socket.io/`). Assim o cookie da sessão é do mesmo site e funciona em todos os browsers.

## 👤 Contas de demonstração

Criadas com `npm run seed` (pode correr-se várias vezes, não duplica contas).

| Perfil | Username | Password |
| --- | --- | --- |
| Administrador | `admin.demo` | valor de `DEMO_PASSWORD` no `.env` |
| Gestor | `gestor.demo` | valor de `DEMO_PASSWORD` no `.env` |
| Utilizador | `utilizador.demo` | valor de `DEMO_PASSWORD` no `.env` |

## 🗺️ Estado

- [x] Planeamento e mockups
- [x] Estrutura do projeto
- [x] Backend base e autenticação
- [x] Museu, salas e pontos de interesse
- [x] Percursos e layouts dos pontos
- [x] Guia: início, salas, página do ponto e percursos
- [x] Deploy (Render e Vercel)
- [x] Desafios, respostas e distinções (API e backoffice)
- [x] Guia: avaliação da visita (satisfação)
- [x] Backoffice: consultar as respostas de satisfação (pesquisa e filtros)
- [x] Loja: gestão de produtos (API e backoffice)
- [x] Guia: loja (pesquisa, filtros e página do produto)
- [x] Guia: carrinho (quantidades, remover e total)
- [x] Checkout (a API confirma preços e stock e cria a encomenda pendente)
- [x] Pagamento simulado (stock descontado numa transação, nunca vende acima do que há)
- [x] Backoffice: encomendas (pesquisa, filtros por data e estado, confirmada → pronta → entregue)
- [x] Guia: as minhas encomendas (só as da própria visita, com o estado)
- [x] Testes da API: encomendas, stock e preços
- [x] Tempo real: servidor Socket.io com autenticação
- [x] Chat de apoio: API, histórico e mensagens em tempo real
- [x] Chat de apoio: ecrãs do guia e do backoffice, com toasts
- [x] Avisos em tempo real: encomenda nova (Gestor e Administrador) e encomenda pronta (visitante)
- [x] Login por QR Code (gerar no perfil e ler com a câmara no login)
- [x] API do dashboard (totais, filtro de datas, gráfico por dia, semana ou mês e média de satisfação)
- [x] Backoffice: dashboard com gráfico (visitas ou percursos por dia, semana ou mês)
- [x] PWA: aplicação instalável e página offline
- [ ] Testes, relatório e entrega

## ✍️ Autor

**Diogo** 8250875, CTeSP em Desenvolvimento Web e Dispositivos Móveis, ESTG-IPP

---

<div align="center"><sub>Vanguarda · Museu das Armas Antigas · 2026/27</sub></div>
