import fs from 'node:fs';
import { config } from '../src/config.js';

const files = [config.databaseFile, `${config.databaseFile}-wal`, `${config.databaseFile}-shm`];
for (const file of files) {
  if (fs.existsSync(file)) fs.rmSync(file);
}

const { seedDemoData } = await import('../src/db/seed.js');
const { closeDb } = await import('../src/db/index.js');

try {
  const result = seedDemoData({ force: true });
  console.log('Base de datos reiniciada y datos de demostración cargados.');
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error('Error al reiniciar la base de datos:', error);
  process.exitCode = 1;
} finally {
  closeDb();
}