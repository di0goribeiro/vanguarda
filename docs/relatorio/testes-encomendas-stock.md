# Testes automatizados: encomendas e stock (T55)

**Ferramentas:** Vitest, Supertest e mongodb-memory-server (BD MongoDB temporária, sem tocar no Atlas).
**Como correr:** na pasta `backend`, `npm test`.
**Tipo:** testes de integração. Cada teste faz pedidos à API e verifica a resposta e o que ficou na base de dados.
**Resultado (23/12/2026):** 455 testes no backend, todos passaram.
**Requisitos cobertos:** RF30, RF31, RF32, RF33 e RNF12.

## Quantidades inválidas

| Ficheiro | Cenário | Esperado | Resultado |
|---|---|---|---|
| encomenda.test.ts | Quantidade 0, -1, 1.5, "2" ou vazia (null) | 400 com o erro na linha certa | Passou |
| encomenda.test.ts | Mesmo produto em duas linhas para passar do stock | 400 | Passou |
| encomendasStock.test.ts | Quantidade true, lista, objeto, texto ou em falta | 400 e nada é guardado | Passou |
| encomendasStock.test.ts | Uma linha inválida e outra certa | 400, a encomenda toda é recusada | Passou |
| encomendasStock.test.ts | Checkout recusado com uma encomenda pendente | A pendente mantém-se | Passou |

## Acima do stock

| Ficheiro | Cenário | Esperado | Resultado |
|---|---|---|---|
| encomenda.test.ts | Quantidade igual ao stock | 201 | Passou |
| encomenda.test.ts | Quantidade acima do stock | 409 com o produto em causa | Passou |
| encomenda.test.ts | Produto esgotado | 409 | Passou |
| encomendasStock.test.ts | Quantidade de 1 000 000 | 409 e o stock não muda | Passou |
| encomendasStock.test.ts | Dois produtos com problemas | 409 e a resposta indica os dois | Passou |
| encomendasStock.test.ts | Comprar tudo e tentar comprar mais na mesma visita | 409 e o stock fica em 0 | Passou |
| encomendasStock.test.ts | Falta stock ao pagar e depois é reposto | 409 e, depois da reposição, 200 | Passou |
| encomendasStock.test.ts | Pagar uma encomenda já substituída por outra | 404 e o stock não muda | Passou |
| pagamento.test.ts | O stock de um produto baixa antes do pagamento | 409 e nada muda | Passou |
| pagamento.test.ts | 6 visitantes a pagar ao mesmo tempo, 4 unidades | Só 4 encomendas confirmadas | Passou |
| pagamento.test.ts | Pagar duas vezes | O stock só é descontado uma vez | Passou |

## Preço manipulado

| Ficheiro | Cenário | Esperado | Resultado |
|---|---|---|---|
| encomenda.test.ts | Enviar preço, total e estado no checkout | A API ignora e usa os da BD | Passou |
| encomendasStock.test.ts | Preço enviado 0, negativo, texto ou null | Conta o preço da BD | Passou |
| encomendasStock.test.ts | Enviar total, produtos e estado no pagamento | A API ignora, a encomenda não muda | Passou |
| encomendasStock.test.ts | O museu muda o preço depois do checkout | Paga-se o preço do checkout, a encomenda seguinte já tem o novo | Passou |
| encomendasStock.test.ts | Visitante tenta alterar o produto | 403, preço e stock iguais | Passou |

## Compra completa

| Ficheiro | Cenário | Esperado | Resultado |
|---|---|---|---|
| encomendasStock.test.ts | Checkout, pagamento, pronta e entregue | Total certo e stock descontado uma vez | Passou |
| encomendasStock.test.ts | Dois visitantes, mesmos produtos por ordem contrária, stock só para um | Um compra, o outro recebe 409 | Passou |

## Confirmação de que os testes detetam o erro

Em cópias do projeto, retirou-se uma regra de cada vez e correram-se os 81 testes de `encomenda.test.ts`, `pagamento.test.ts` e `encomendasStock.test.ts`:

| Regra retirada | Testes que falharam |
|---|---|
| O preço vem da base de dados | 5 |
| Verificar o stock no checkout | 5 |
| Verificar o stock ao descontar, no pagamento | 6 |
| Quantidade mínima de 1 | 4 |

## Limitações identificadas

- Os testes usam uma BD em memória, não o Atlas.
- Uma encomenda pendente não reserva stock. Se outro visitante pagar primeiro, o segundo recebe 409 e tem de corrigir o carrinho.
- Se um gestor guardar um produto com o formulário aberto durante uma venda, o stock antigo é reposto, porque o formulário envia o stock todo. Este caso não tem teste.