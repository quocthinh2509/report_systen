const Database = require('better-sqlite3');
const db = new Database('./competency.db');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS competency_signals (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    competency_id   INTEGER NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
    level           INTEGER NOT NULL CHECK (level IN (1, 2, 3)),
    content         TEXT    NOT NULL,
    sort_order      INTEGER DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_cs_competency_level ON competency_signals(competency_id, level);
`);

console.log('✅ competency_signals table created');
db.close();
