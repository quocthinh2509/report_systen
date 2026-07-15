-- =========================================================
-- 1. TARGETS — Đối tượng / vị trí đánh giá
-- =========================================================
CREATE TABLE IF NOT EXISTS targets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    description TEXT,
    created_at  TEXT    DEFAULT (datetime('now')),
    updated_at  TEXT    DEFAULT (datetime('now'))
);

-- =========================================================
-- 2. COMPETENCY_GROUPS — Nhóm năng lực
-- =========================================================
CREATE TABLE IF NOT EXISTS competency_groups (
    id          INTEGER PRIMARY KEY,
    name        TEXT    NOT NULL,
    sort_order  INTEGER DEFAULT 0,
    created_at  TEXT    DEFAULT (datetime('now'))
);

-- =========================================================
-- 3. COMPETENCIES — Năng lực cụ thể
-- =========================================================
CREATE TABLE IF NOT EXISTS competencies (
    id                  INTEGER PRIMARY KEY,
    competency_group_id INTEGER NOT NULL REFERENCES competency_groups(id),
    name                TEXT    NOT NULL,
    definition          TEXT,
    sort_order          INTEGER DEFAULT 0,
    created_at          TEXT    DEFAULT (datetime('now')),
    updated_at          TEXT    DEFAULT (datetime('now'))
);

-- =========================================================
-- 4. BEHAVIOUR_INDICATORS — Biểu hiện hành vi theo level
-- =========================================================
CREATE TABLE IF NOT EXISTS behaviour_indicators (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    competency_id   INTEGER NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
    level           INTEGER NOT NULL CHECK (level IN (1, 2, 3)),
    content         TEXT    NOT NULL,
    sort_order      INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_bi_competency_level ON behaviour_indicators(competency_id, level);

-- =========================================================
-- 4b. COMPETENCY_SIGNALS — Signal theo level (dùng khi chấm điểm)
-- =========================================================
CREATE TABLE IF NOT EXISTS competency_signals (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    competency_id   INTEGER NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
    level           INTEGER NOT NULL CHECK (level IN (1, 2, 3)),
    content         TEXT    NOT NULL,
    sort_order      INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_cs_competency_level ON competency_signals(competency_id, level);

-- =========================================================
-- 5. TARGET_COMPETENCY_MAP — Mapping đối tượng ↔ năng lực
-- =========================================================
CREATE TABLE IF NOT EXISTS target_competency_map (
    target_id       INTEGER NOT NULL REFERENCES targets(id) ON DELETE CASCADE,
    competency_id   INTEGER NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
    PRIMARY KEY (target_id, competency_id)
);

-- =========================================================
-- 6. QUESTION_SETS — Bộ câu hỏi (header)
-- =========================================================
CREATE TABLE IF NOT EXISTS question_sets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    target_id   INTEGER NOT NULL REFERENCES targets(id),
    name        TEXT    NOT NULL,
    status      TEXT    DEFAULT 'draft'
                        CHECK (status IN ('draft','generated','active','archived')),
    api_token   TEXT,
    created_at  TEXT    DEFAULT (datetime('now')),
    updated_at  TEXT    DEFAULT (datetime('now'))
);

-- =========================================================
-- 7. QUESTION_SET_ITEMS — Chi tiết từng năng lực trong bộ câu hỏi
-- =========================================================
CREATE TABLE IF NOT EXISTS question_set_items (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    question_set_id     INTEGER NOT NULL REFERENCES question_sets(id) ON DELETE CASCADE,
    competency_group_id INTEGER NOT NULL REFERENCES competency_groups(id),
    competency_id       INTEGER NOT NULL REFERENCES competencies(id),
    segmentation        INTEGER DEFAULT 1,
    level               INTEGER NOT NULL CHECK (level IN (1, 2, 3)),
    number_of_questions INTEGER DEFAULT 2,
    signal_override     TEXT,
    generated_questions TEXT,
    api_note            TEXT,
    generated_at        TEXT
);

CREATE INDEX IF NOT EXISTS idx_qsi_set ON question_set_items(question_set_id);

-- =========================================================
-- 8. CANDIDATES — Ứng viên
-- =========================================================
CREATE TABLE IF NOT EXISTS candidates (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT    NOT NULL,
    branch      TEXT,
    period      TEXT,
    target_id   INTEGER REFERENCES targets(id),
    imported_at TEXT    DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_candidates_email ON candidates(email);

-- =========================================================
-- 9. CANDIDATE_ANSWERS — Câu trả lời của ứng viên
-- =========================================================
CREATE TABLE IF NOT EXISTS candidate_answers (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    candidate_id         INTEGER NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    question_set_item_id INTEGER NOT NULL REFERENCES question_set_items(id),
    question_text        TEXT    NOT NULL,
    answer_text          TEXT,
    question_index       INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_ca_candidate ON candidate_answers(candidate_id);

-- =========================================================
-- 10. GRADING_RESULTS — Kết quả chấm điểm
-- =========================================================
CREATE TABLE IF NOT EXISTS grading_results (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    candidate_answer_id  INTEGER NOT NULL REFERENCES candidate_answers(id) ON DELETE CASCADE,
    candidate_id         INTEGER NOT NULL REFERENCES candidates(id),
    question_set_item_id INTEGER NOT NULL REFERENCES question_set_items(id),
    signal_used          TEXT    NOT NULL,
    level                TEXT,
    score                TEXT,
    signals_summary      TEXT,
    standard_breakdown   TEXT,
    feedback             TEXT,
    graded_at            TEXT    DEFAULT (datetime('now')),
    api_token            TEXT
);

CREATE INDEX IF NOT EXISTS idx_gr_candidate ON grading_results(candidate_id);
CREATE INDEX IF NOT EXISTS idx_gr_qsi ON grading_results(question_set_item_id);

-- =========================================================
-- 11. IMPORT_LOGS — Log lịch sử import file
-- =========================================================
CREATE TABLE IF NOT EXISTS import_logs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    filename    TEXT,
    row_count   INTEGER,
    status      TEXT,
    errors      TEXT,
    imported_at TEXT    DEFAULT (datetime('now'))
);
