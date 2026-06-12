# Competency Assessment Tool — Bản thiết kế kỹ thuật

## Tổng quan hệ thống

Tool nội bộ dùng để:
1. Quản lý framework năng lực theo từng vị trí (đối tượng)
2. Tạo bộ câu hỏi phỏng vấn qua API AI
3. Import câu trả lời ứng viên (từ Google Sheet) và chấm điểm tự động qua API

Stack đề xuất: **Next.js 14 (App Router) + SQLite (via better-sqlite3) + Tailwind CSS**

Lý do chọn SQLite thay vì PostgreSQL:
- Tool nội bộ, không cần scale horizontal
- Deploy đơn giản (1 file .db, không cần DB server riêng)
- Có thể backup bằng cách copy file
- Nếu sau này cần migrate lên Postgres thì schema giữ nguyên

---

## Database Schema (SQLite)

### Sơ đồ quan hệ

```
targets (đối tượng/vị trí)
  └── competency_groups (nhóm năng lực)
       └── competencies (năng lực)
            ├── behaviour_indicators (biểu hiện hành vi per level)
            └── question_set_items (câu hỏi đã generate)
                 └── grading_results (kết quả chấm điểm)

question_sets (bộ câu hỏi — header)
  └── question_set_items (dòng chi tiết)

candidates (ứng viên)
  └── grading_results
```

### DDL đầy đủ

```sql
-- =========================================================
-- 1. TARGETS — Đối tượng / vị trí đánh giá
-- =========================================================
CREATE TABLE targets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,           -- "TPKD khu vực TNMT"
    description TEXT,
    created_at  TEXT    DEFAULT (datetime('now')),
    updated_at  TEXT    DEFAULT (datetime('now'))
);

-- =========================================================
-- 2. COMPETENCY_GROUPS — Nhóm năng lực
-- =========================================================
CREATE TABLE competency_groups (
    id          INTEGER PRIMARY KEY,        -- ID manual (1,2,3...) để match API
    name        TEXT    NOT NULL,           -- "Giá trị cốt lõi"
    sort_order  INTEGER DEFAULT 0,
    created_at  TEXT    DEFAULT (datetime('now'))
);

-- =========================================================
-- 3. COMPETENCIES — Năng lực cụ thể
-- =========================================================
CREATE TABLE competencies (
    id                  INTEGER PRIMARY KEY,    -- ID manual để match API
    competency_group_id INTEGER NOT NULL REFERENCES competency_groups(id),
    name                TEXT    NOT NULL,        -- "Lãnh đạo Gen FPT"
    definition          TEXT,                   -- Định nghĩa / mô tả
    sort_order          INTEGER DEFAULT 0,
    created_at          TEXT    DEFAULT (datetime('now')),
    updated_at          TEXT    DEFAULT (datetime('now'))
);

-- =========================================================
-- 4. BEHAVIOUR_INDICATORS — Biểu hiện hành vi theo level
-- =========================================================
CREATE TABLE behaviour_indicators (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    competency_id   INTEGER NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
    level           INTEGER NOT NULL CHECK (level IN (1, 2, 3)),
    content         TEXT    NOT NULL,
    sort_order      INTEGER DEFAULT 0
);

-- Index để query nhanh
CREATE INDEX idx_bi_competency_level ON behaviour_indicators(competency_id, level);

-- =========================================================
-- 5. TARGET_COMPETENCY_MAP — Mapping đối tượng ↔ năng lực
-- (Một đối tượng có thể dùng subset của framework)
-- =========================================================
CREATE TABLE target_competency_map (
    target_id       INTEGER NOT NULL REFERENCES targets(id) ON DELETE CASCADE,
    competency_id   INTEGER NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
    PRIMARY KEY (target_id, competency_id)
);

-- =========================================================
-- 6. QUESTION_SETS — Bộ câu hỏi (header)
-- =========================================================
CREATE TABLE question_sets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    target_id   INTEGER NOT NULL REFERENCES targets(id),
    name        TEXT    NOT NULL,           -- "Bộ câu hỏi TPKD T4/2026"
    status      TEXT    DEFAULT 'draft'     -- draft | generated | active | archived
                        CHECK (status IN ('draft','generated','active','archived')),
    api_token   TEXT,                       -- bearer token dùng để generate
    created_at  TEXT    DEFAULT (datetime('now')),
    updated_at  TEXT    DEFAULT (datetime('now'))
);

-- =========================================================
-- 7. QUESTION_SET_ITEMS — Chi tiết từng năng lực trong bộ câu hỏi
-- =========================================================
CREATE TABLE question_set_items (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    question_set_id     INTEGER NOT NULL REFERENCES question_sets(id) ON DELETE CASCADE,
    competency_group_id INTEGER NOT NULL REFERENCES competency_groups(id),
    competency_id       INTEGER NOT NULL REFERENCES competencies(id),
    segmentation        INTEGER DEFAULT 1,
    level               INTEGER NOT NULL CHECK (level IN (1, 2, 3)),
    number_of_questions INTEGER DEFAULT 2,
    -- Signal override (JSON) — user có thể chỉnh trước khi generate/chấm
    signal_override     TEXT,   -- JSON: {"level_1":[...],"level_2":[...],"level_3":[...]}
    -- Câu hỏi đã generate (JSON array)
    generated_questions TEXT,   -- JSON: ["Câu hỏi 1", "Câu hỏi 2"]
    api_note            TEXT,   -- note từ API trả về
    generated_at        TEXT
);

CREATE INDEX idx_qsi_set ON question_set_items(question_set_id);

-- =========================================================
-- 8. CANDIDATES — Ứng viên
-- =========================================================
CREATE TABLE candidates (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT    NOT NULL,           -- "ChauNM4@FPT.COM"
    branch      TEXT,                       -- "BTE"
    period      TEXT,                       -- "Tháng 4/2026"
    target_id   INTEGER REFERENCES targets(id),
    imported_at TEXT    DEFAULT (datetime('now'))
);

CREATE INDEX idx_candidates_email ON candidates(email);

-- =========================================================
-- 9. CANDIDATE_ANSWERS — Câu trả lời của ứng viên
-- =========================================================
CREATE TABLE candidate_answers (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    candidate_id        INTEGER NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    question_set_item_id INTEGER NOT NULL REFERENCES question_set_items(id),
    question_text       TEXT    NOT NULL,   -- câu hỏi gốc
    answer_text         TEXT,               -- câu trả lời
    question_index      INTEGER DEFAULT 0   -- thứ tự câu trong item (0,1,...)
);

CREATE INDEX idx_ca_candidate ON candidate_answers(candidate_id);

-- =========================================================
-- 10. GRADING_RESULTS — Kết quả chấm điểm
-- =========================================================
CREATE TABLE grading_results (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    candidate_answer_id INTEGER NOT NULL REFERENCES candidate_answers(id) ON DELETE CASCADE,
    candidate_id        INTEGER NOT NULL REFERENCES candidates(id),
    question_set_item_id INTEGER NOT NULL REFERENCES question_set_items(id),
    -- Signal đã dùng khi chấm (snapshot)
    signal_used         TEXT    NOT NULL,   -- JSON snapshot
    -- Kết quả từ API
    level               TEXT,               -- "1", "2", "3"
    score               TEXT,               -- "4" (out of 10)
    signals_summary     TEXT,               -- JSON
    standard_breakdown  TEXT,               -- text
    feedback            TEXT,               -- markdown text
    -- Meta
    graded_at           TEXT    DEFAULT (datetime('now')),
    api_token           TEXT
);

CREATE INDEX idx_gr_candidate ON grading_results(candidate_id);
CREATE INDEX idx_gr_qsi ON grading_results(question_set_item_id);

-- =========================================================
-- 11. IMPORT_LOGS — Log lịch sử import file
-- =========================================================
CREATE TABLE import_logs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    filename    TEXT,
    row_count   INTEGER,
    status      TEXT,   -- success | partial | failed
    errors      TEXT,   -- JSON array of error messages
    imported_at TEXT    DEFAULT (datetime('now'))
);
```

---

## Seed data (từ framework TPKD TNMT)

```sql
-- Competency Groups
INSERT INTO competency_groups (id, name, sort_order) VALUES
(1, 'Giá trị cốt lõi', 1),
(2, 'Trách nhiệm quản lý', 2),
(3, 'Chuyên môn', 3),
(4, 'Năng lực tương lai (Tech-co)', 4),
(5, 'Khác (Phẩm chất)', 5);

-- Competencies
INSERT INTO competencies (id, competency_group_id, name, definition) VALUES
(1, 1, 'Lãnh đạo Gen FPT', 'Đảm bảo đầy đủ 6 giá trị cốt lõi thông qua quá trình quản trị phòng ban'),
(2, 1, 'Văn hóa Gen FTEL', 'Sự tận tụy, quyết liệt và tuân thủ kỷ luật trong triển khai kinh doanh'),
(3, 1, 'Trải nghiệm Khách hàng', 'Thực thi các chiến lược chăm sóc để đảm bảo sự hài lòng khách hàng'),
(4, 2, 'Quản trị hiệu suất dựa trên dữ liệu', 'Thiết lập mục tiêu, quản trị kết quả dựa trên phân tích dữ liệu'),
(5, 2, 'Huấn luyện và phát triển đội ngũ', 'Đào tạo, huấn luyện, truyền cảm hứng để tối ưu hiệu suất'),
(6, 2, 'Quản lý và phát triển thị trường', 'Phân khúc địa bàn và hoạch định kế hoạch kinh doanh chi tiết'),
(7, 2, 'Phối hợp liên bộ phận', 'Thiết lập quy trình làm việc chuẩn hóa, điều phối nguồn lực'),
(8, 2, 'Quản lý rủi ro', 'Nhận diện, đánh giá và giảm thiểu rủi ro vận hành'),
(9, 3, 'Quản lý mối quan hệ địa phương', 'Thiết lập và duy trì mối quan hệ với chính quyền địa phương'),
(10, 3, 'Phát triển kênh bán Online', 'Khai thác mạng xã hội để tìm kiếm khách hàng'),
(11, 3, 'Phân tích tâm lý hành vi khách hàng', 'Thấu hiểu động lực mua hàng và hành trình khách hàng'),
(12, 4, 'Ứng dụng AI', 'Ứng dụng AI vào vận hành phòng kinh doanh'),
(13, 5, 'Quyết liệt', 'Hành động kiên quyết để đạt mục tiêu'),
(14, 5, 'Chịu áp lực', 'Điềm tĩnh, duy trì hiệu suất cao khi căng thẳng'),
(15, 5, 'Thích nghi với sự thay đổi', 'Thích nghi nhanh với công nghệ mới và thay đổi cách quản lý');

-- Target
INSERT INTO targets (id, name) VALUES (1, 'TPKD khu vực TNMT');

-- Map target → all competencies
INSERT INTO target_competency_map (target_id, competency_id)
SELECT 1, id FROM competencies;
```

---

## Kiến trúc web (Next.js 14)

### Cấu trúc thư mục

```
competency-tool/
├── app/
│   ├── layout.tsx              -- Root layout, sidebar nav
│   ├── page.tsx                -- Redirect → /targets
│   │
│   ├── targets/                -- Quản lý đối tượng
│   │   ├── page.tsx            -- Danh sách targets
│   │   └── [id]/page.tsx       -- Chi tiết 1 target (mapping năng lực)
│   │
│   ├── framework/              -- Quản lý khung năng lực
│   │   ├── page.tsx            -- Danh sách groups + competencies
│   │   └── [id]/page.tsx       -- Chi tiết competency (edit indicators)
│   │
│   ├── question-sets/          -- Bộ câu hỏi
│   │   ├── page.tsx            -- Danh sách bộ câu hỏi
│   │   ├── new/page.tsx        -- Tạo bộ câu hỏi mới (config table)
│   │   └── [id]/page.tsx       -- Chi tiết: xem câu hỏi, export
│   │
│   ├── grading/                -- Chấm điểm
│   │   ├── page.tsx            -- Chọn bộ câu hỏi + upload/import đáp án
│   │   └── [setId]/
│   │       ├── page.tsx        -- Danh sách ứng viên trong batch
│   │       └── [candidateId]/page.tsx  -- Chi tiết kết quả 1 ứng viên
│   │
│   └── api/
│       ├── targets/route.ts
│       ├── framework/route.ts
│       ├── question-sets/
│       │   ├── route.ts                -- GET list, POST create
│       │   └── [id]/
│       │       ├── route.ts            -- GET detail, PATCH, DELETE
│       │       └── generate/route.ts  -- POST → gọi external API
│       ├── grading/
│       │   ├── import/route.ts        -- POST upload CSV/Sheet
│       │   └── run/route.ts           -- POST → gọi grade-answer API
│       └── db/route.ts                -- GET db stats (admin)
│
├── lib/
│   ├── db.ts                   -- better-sqlite3 singleton
│   ├── schema.sql              -- DDL (chạy khi init)
│   ├── seed.ts                 -- Seed data
│   ├── api-client.ts           -- Wrapper gọi external API (generate + grade)
│   └── sheet-parser.ts         -- Parse Google Sheet CSV export
│
├── components/
│   ├── ui/                     -- shadcn components
│   ├── CompetencyTable.tsx     -- Bảng config level/số câu
│   ├── SignalEditor.tsx        -- Editor signal L1/L2/L3
│   ├── CandidateImporter.tsx   -- Upload + preview CSV
│   ├── GradingCard.tsx         -- Hiển thị kết quả chấm 1 câu
│   └── FeedbackViewer.tsx      -- Render markdown feedback
│
├── competency.db               -- SQLite file (gitignore)
├── .env.local                  -- API_BASE_URL, v.v.
└── package.json
```

### Các API route nội bộ

| Method | Path | Chức năng |
|--------|------|-----------|
| GET | `/api/targets` | Danh sách đối tượng |
| POST | `/api/targets` | Tạo đối tượng mới |
| GET | `/api/framework` | Tất cả groups + competencies + indicators |
| PUT | `/api/framework/[id]` | Cập nhật competency / indicator |
| GET | `/api/question-sets` | Danh sách bộ câu hỏi |
| POST | `/api/question-sets` | Tạo bộ câu hỏi (lưu config, status=draft) |
| POST | `/api/question-sets/[id]/generate` | Gọi API AI → lưu câu hỏi vào DB |
| POST | `/api/grading/import` | Parse CSV, tạo candidates + answers |
| POST | `/api/grading/run` | Gọi grade-answer API từng câu, lưu kết quả |
| GET | `/api/grading/[setId]/results` | Xuất kết quả batch |

---

## Luồng xử lý chính

### Luồng 1 — Tạo bộ câu hỏi

```
User chọn Target
  → Hệ thống load danh sách competency đã map cho target
  → Hiển thị bảng: [Nhóm | Năng lực | Seg | Level | Số câu]
  → User điều chỉnh từng dòng
  → User click "Preview payload" → xem JSON trước khi gọi
  → User click "Tạo câu hỏi"
     → POST /api/question-sets (lưu config, status=draft)
     → POST /api/question-sets/[id]/generate
          → Server gọi POST /generate-questions (external API)
          → Parse response → lưu generated_questions vào question_set_items
          → Update status=generated
  → Redirect sang /question-sets/[id] để xem câu hỏi đã tạo
```

### Luồng 2 — Import & chấm điểm

```
User chọn bộ câu hỏi đã generate
  → Upload file CSV (export từ Google Sheet)
  → POST /api/grading/import
       → Parse: mỗi row = 1 ứng viên
       → Mapping cột: dựa vào tên câu hỏi (từ question_set_items)
       → Tạo records: candidates + candidate_answers
       → Preview: bảng N ứng viên × M câu hỏi
  → User review signal (có thể chỉnh per competency)
  → User click "Chấm điểm tất cả"
     → POST /api/grading/run
          → Lặp qua từng candidate_answer
          → Gọi POST /grade-answer (external API)
          → Lưu grading_results
          → Stream tiến trình về UI (Server-Sent Events)
  → Kết quả hiện dạng bảng: ứng viên × [level, score] per competency
  → Export CSV / in báo cáo
```

---

## Mapping câu hỏi từ Google Sheet

Sheet hiện tại có cấu trúc:
- Cột A-D: metadata (timestamp, email, branch, kỳ đánh giá)
- Cột E trở đi: câu trả lời (tên cột = nội dung câu hỏi)

Logic mapping trong `sheet-parser.ts`:

```typescript
// Đọc header row (row 1) từ cột E trở đi
// So sánh với generated_questions đã lưu trong DB
// Dùng fuzzy match (Levenshtein distance) hoặc exact match
// Build map: columnIndex → question_set_item_id + question_index
```

Vì tên câu hỏi AI generate mỗi lần có thể khác nhau một chút,
nên UI sẽ cho phép user manually map column ↔ câu hỏi nếu auto-match thất bại.

---

## Cài đặt & chạy

### 1. Khởi tạo project

```bash
npx create-next-app@latest competency-tool \
  --typescript --tailwind --app --src-dir no

cd competency-tool
npm install better-sqlite3 @types/better-sqlite3
npm install papaparse @types/papaparse
npm install lucide-react
npx shadcn@latest init
```

### 2. Biến môi trường (.env.local)

```env
API_BASE_URL=http://botftel-api-stag.fpt.net/bot-gateway-api/ip-project/v1
DB_PATH=./competency.db
# Không để token vào env — user nhập qua UI và lưu vào DB
```

### 3. Khởi tạo DB

```bash
# Chạy một lần khi setup
node scripts/init-db.js
```

`scripts/init-db.js`:
```javascript
const Database = require('better-sqlite3');
const fs = require('fs');
const db = new Database('./competency.db');
const schema = fs.readFileSync('./lib/schema.sql', 'utf8');
db.exec(schema);
// Chạy seed
require('./lib/seed.js')(db);
console.log('DB initialized');
db.close();
```

### 4. lib/db.ts (singleton)

```typescript
import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = process.env.DB_PATH || './competency.db';

declare global {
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
```

### 5. Deploy

Option A — Local (khuyến nghị để bắt đầu):
```bash
npm run build && npm start
# Chạy trên cổng 3000, dùng nginx làm reverse proxy nếu cần
```

Option B — Docker:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY . .
RUN npm ci && npm run build
VOLUME ["/app/competency.db"]
EXPOSE 3000
CMD ["npm", "start"]
```

---

## Xử lý CORS (vấn đề thực tế)

Vì gọi external API từ browser sẽ bị CORS block, toàn bộ việc gọi
`/generate-questions` và `/grade-answer` phải đi qua **Next.js API routes**
(server-side), không gọi trực tiếp từ frontend.

```
Browser → Next.js API route (/api/...) → External API (botftel-api-stag)
```

`lib/api-client.ts` chạy trên server, không bị CORS.

---

## Checklist triển khai

- [ ] Khởi tạo project Next.js + cài dependencies
- [ ] Tạo schema.sql + chạy init-db
- [ ] Seed data framework TPKD TNMT
- [ ] Build API routes (framework, question-sets, grading)
- [ ] Build UI: Targets page
- [ ] Build UI: Framework management
- [ ] Build UI: Question set builder (bảng config + generate)
- [ ] Build UI: CSV importer + column mapper
- [ ] Build UI: Grading runner (progress stream)
- [ ] Build UI: Results viewer + export
- [ ] Test end-to-end với 1 ứng viên thật
- [ ] Deploy (local hoặc Docker)