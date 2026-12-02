import app from './app.js';
import { config } from './config.js';
import { closeDb } from './db/index.js';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, ensureSeed } from './db/seed.js';

let seedResult = { seeded: false };
try {
  seedResult = ensureSeed();
  if (seedResult.seeded) {
    console.log('\nDatos de demostración cargados correctamente.');
    console.log(`Contraseña para todas las cuentas demo: ${DEMO_PASSWORD}`);
    for (const account of DEMO_ACCOUNTS) {
      console.log(`  - ${account.role.padEnd(42)} ${account.email}`);
    }
    console.log('');
  }
} catch (error) {
  console.error('Advertencia: no se pudieron cargar los datos de demostración:', error.message);
}

const server = app.listen(config.port, () => {
  console.log(`Sistema de Gestión de Pasantías Académicas`);
  console.log(`Entorno: ${config.nodeEnv}`);
  console.log(`Servidor disponible en http://localhost:${config.port}`);
  console.log(`Base de datos: ${config.databaseFile}\n`);
});

function shutdown(signal) {
  console.log(`\nRecibido ${signal}. Cerrando el servidor...`);
  server.close(() => {
    closeDb();
    console.log('Servidor detenido correctamente.');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export default server;