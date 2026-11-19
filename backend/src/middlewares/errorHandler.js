// 404: nenhuma rota respondeu
export const notFound = (req, res) => {
  res.status(404).json({ erro: "Rota não encontrada" });
};

// Erros: tem de ter 4 parâmetros
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const status = err.status || 500;

  if (status === 500) {
    console.error(err);
  }

  res.status(status).json({
    erro: status === 500 ? "Erro interno do servidor" : err.message,
  });
};