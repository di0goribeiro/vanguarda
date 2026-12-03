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

> ⚠️ **README provisório.** Vai ser atualizado ao longo dos sprints.

## 📜 Sobre o projeto

O **Vanguarda** é um museu fictício dedicado às armas antigas, com salas organizadas por época: Idade Média, Armaduras e Pólvora. A plataforma tem duas partes:

- **Guia de visita**: os visitantes leem QR codes nos pontos de interesse, seguem percursos, respondem a desafios, compram na loja e deixam a sua avaliação.
- **Backoffice**: os administradores e gestores gerem o museu, as salas, os pontos, os percursos, os desafios, os produtos e as encomendas, e consultam os dashboards.

Projeto desenvolvido para a UC de **Programação Web Avançada** (CTeSP, ESTG-IPP, 2026/27).

## 🛠️ Tecnologias

| Parte | Tecnologias |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, PWA |
| Backend | Node.js, Express (MVC), JavaScript (ES Modules) |
| Base de dados | MongoDB Atlas e Mongoose |
| Documentação da API | Swagger / OpenAPI em `/api/docs` |
| Tempo real | Socket.io (chat) |
| Testes | Vitest e Testing Library |
| Qualidade | ESLint e Prettier |

## 📁 Estrutura

```
vanguarda/
├── backend/          API Express (MVC)
│   └── src/
│       ├── config/       ligação à BD e Swagger
│       ├── models/       esquemas Mongoose
│       ├── controllers/  lógica de cada pedido
│       ├── routes/       endpoints da API
│       ├── middlewares/  autenticação, perfis, uploads e erros
│       ├── services/     QR e pagamento simulado
│       ├── sockets/      chat
│       └── seed/         dados de demonstração
├── frontend/         aplicação React (guia e backoffice)
│   └── src/
│       ├── api/          pedidos ao backend
│       ├── components/   componentes reutilizáveis
│       ├── contexts/     sessão, tema e carrinho
│       ├── pages/        ecrãs do guia e do backoffice
│       └── routes/       rotas protegidas
└── docs/             relatório e imagens
```

## 🚀 Como correr

### Requisitos
- Node.js 20 ou superior
- Conta no MongoDB Atlas

### Backend
```bash
cd backend
npm install
cp .env.example .env    # preencher MONGODB_URI, JWT_SECRET e DEMO_PASSWORD
npm run seed            # cria as contas de demonstração
npm run dev
```
A API fica em http://localhost:3000 e a documentação em http://localhost:3000/api/docs.

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
A aplicação fica em http://localhost:5173.

## 👤 Contas de demonstração

Criadas com `npm run seed` (pode correr-se várias vezes, não duplica contas).

| Perfil | Username | Password |
| --- | --- | --- |
| Administrador | `admin.demo` | valor de `DEMO_PASSWORD` no `.env` |
| Gestor | `gestor.demo` | valor de `DEMO_PASSWORD` no `.env` |
| Utilizador | `utilizador.demo` | valor de `DEMO_PASSWORD` no `.env` |

## 🗺️ Estado

- [x] Planeamento e mockups
- [ ] Estrutura do projeto
- [ ] Backend base e autenticação
- [ ] Museu, salas e pontos de interesse
- [ ] Percursos e desafios
- [ ] Loja e encomendas
- [ ] Chat e dashboards
- [ ] Testes, relatório e entrega

## ✍️ Autor

**Diogo** 8250875, CTeSP em Desenvolvimento Web e Dispositivos Móveis, ESTG-IPP

---

<div align="center"><sub>Vanguarda · Museu das Armas Antigas · 2026/27</sub></div>
