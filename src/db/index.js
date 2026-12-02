import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

fs.mkdirSync(path.dirname(config.databaseFile), { recursive: true });

const database = new DatabaseSync(config.databaseFile);

database.exec('PRAGMA journal_mode = WAL;');
database.exec('PRAGMA foreign_keys = ON;');
database.exec('PRAGMA busy_timeout = 5000;');
database.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

export const db = database;

export function transaction(fn) {
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      database.exec('ROLLBACK');
    } catch {
      /* la transacción ya fue revertida */
    }
    throw error;
  }
}

export function closeDb() {
  try {
    database.close();
  } catch {
    /* ya cerrada */
  }
}