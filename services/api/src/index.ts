import { criarApp } from './app.js';
import { lerConfig } from './config.js';
import { EnviadorConsole } from './auth/email.js';
import { criarBanco } from './db/cliente.js';

const config = lerConfig();
const { banco, pool } = criarBanco(config.databaseUrlApp);
const app = await criarApp({
  banco,
  segredoLogin: config.segredoLogin,
  enviador: new EnviadorConsole(),
  origensPermitidas: config.origensPermitidas,
  log: true,
});

const encerrar = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);

await app.listen({ port: config.porta, host: '0.0.0.0' });
