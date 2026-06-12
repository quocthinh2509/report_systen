import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = process.env.DB_PATH || './competency.db';

declare global {
  // eslint-disable-next-line no-var
  var __db: ReturnType<typeof Database> | undefined;
}

function getDb() {
  if (!global.__db) {
    global.__db = new Database(path.resolve(DB_PATH));
    global.__db.pragma('journal_mode = WAL');
    global.__db.pragma('foreign_keys = ON');
  }
  return global.__db;
}

export default getDb;
