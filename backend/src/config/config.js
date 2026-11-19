import 'dotenv/config';

const config = {
  db: process.env.MONGODB_URI,
  secret: process.env.JWT_SECRET,
  expiresPassword: 86400, // 24 horas
  saltRounds: 10,
};

export default config;