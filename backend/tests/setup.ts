import { beforeAll, afterEach, afterAll } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

let mongo: MongoMemoryReplSet;

// Antes de todos os testes: cria uma BD temporária e liga-se a ela
beforeAll(async () => {
  // Dá até 60 s ao MongoDB para arrancar (no Windows a 1.ª vez é lenta)
  // Replica set (como o Atlas) com 1 servidor: sem isto o MongoDB não aceita transações
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    instanceOpts: [{ launchTimeout: 60000 }],
  });
  await mongoose.connect(mongo.getUri());
});

// Depois de cada teste: apaga os dados, para cada teste começar limpo
afterEach(async () => {
  const colecoes = Object.values(mongoose.connection.collections);
  for (const colecao of colecoes) {
    await colecao.deleteMany({});
  }
});

// No fim: desliga e apaga a BD temporária
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});