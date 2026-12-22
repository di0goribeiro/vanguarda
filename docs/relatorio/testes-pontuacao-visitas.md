# Testes automatizados: pontuação e visitas (T47)

**Ferramentas:** Vitest, Supertest e mongodb-memory-server (BD MongoDB temporária, sem tocar no Atlas).
**Como correr:** na pasta `backend`, `npm test`.
**Tipo:** testes de integração. Cada teste faz pedidos à API e verifica a resposta e o que ficou na base de dados.
**Resultado (22/12/2026):** 302 testes no backend, todos passaram.
**Requisitos cobertos:** RF20, RF22, RF23, RF24 e RNF12.

## Pontuação sem duplicação

| Ficheiro | Cenário | Esperado | Resultado |
|---|---|---|---|
| respostas.test.ts | Resposta certa | 201 e ganha os pontos do desafio | Passou |
| respostas.test.ts | Resposta errada | 201 e 0 pontos | Passou |
| respostas.test.ts | Errar e depois acertar | 409, continua com 0 pontos | Passou |
| respostas.test.ts | 5 respostas ao mesmo tempo | Só 1 fica guardada e soma uma vez | Passou |
| respostas.test.ts | Mesmo desafio em visitas diferentes | Conta uma vez em cada | Passou |
| pontuacaoVisitas.test.ts | Acertar e depois errar | 409, mantém os 10 pontos | Passou |
| pontuacaoVisitas.test.ts | Repetir um desafio depois de responder a outro | Total continua em 30 | Passou |
| pontuacaoVisitas.test.ts | Visitante envia `pontos: 9999` e `correta: true` | A API ignora e dá 0 pontos | Passou |
| pontuacaoVisitas.test.ts | Iniciar a visita outra vez e repetir | 409, mesma sessão | Passou |
| pontuacaoVisitas.test.ts | Desafio despublicado e publicado outra vez | 409, mantém os pontos | Passou |

## Visita única

| Ficheiro | Cenário | Esperado | Resultado |
|---|---|---|---|
| visitas.test.ts | Marcar um ponto | 201 e fica guardado na sessão | Passou |
| visitas.test.ts | Marcar o mesmo ponto duas vezes | 200 e a mesma visita | Passou |
| visitas.test.ts | 5 pedidos ao mesmo tempo | Só 1 visita guardada | Passou |
| visitas.test.ts | Marcar duas vezes e ver o progresso | O progresso não aumenta | Passou |
| pontuacaoVisitas.test.ts | Só abrir a página do ponto | Não conta como visita | Passou |
| pontuacaoVisitas.test.ts | Marcar outra vez | Mantém a data da 1.ª visita | Passou |
| pontuacaoVisitas.test.ts | Iniciar a visita outra vez e marcar | 200, continua com 1 visita | Passou |
| pontuacaoVisitas.test.ts | Enviar o id da sessão de outra pessoa | Fica na própria visita, a outra não muda | Passou |

## Visita completa

| Ficheiro | Cenário | Esperado | Resultado |
|---|---|---|---|
| pontuacaoVisitas.test.ts | Fazer o percurso todo duas vezes | 2 pontos vistos, 2 desafios, 30 pontos e 1 distinção | Passou |

## Confirmação de que os testes detetam o erro

Numa cópia do projeto, retiraram-se os índices únicos de `visitas`, `respostas` e `distincoes`. Dos 10 testes de `pontuacaoVisitas.test.ts`, 7 falharam. Os outros 3 não dependem dos índices.

## Limitações identificadas

- Os testes usam uma BD em memória, não o Atlas.
- A regra é por sessão: quem apagar os cookies ou usar outro browser começa uma visita nova, com pontuação a zero. É o esperado, porque o visitante não tem conta.
