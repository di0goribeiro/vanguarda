import mongoose from 'mongoose';
import config from './config.js';

// Função para conectar á base de Dados
const connectDB = () => {
  return mongoose.connect(config.db)
    .then(() => console.log('Ligação á Base de Dados feita!'))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
};

export default connectDB;