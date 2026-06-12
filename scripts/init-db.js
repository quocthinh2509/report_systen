const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DB_PATH || './competency.db';
const dbPath = path.resolve(DB_PATH);

console.log(`📦 Initializing database at: ${dbPath}`);

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Run schema
const schema = fs.readFileSync(path.join(__dirname, '..', 'lib', 'schema.sql'), 'utf8');
db.exec(schema);
console.log('✅ Schema created');

// Run seed — we need to execute it inline since seed.ts is TypeScript
const insertGroup = db.prepare(
  `INSERT OR IGNORE INTO competency_groups (id, name, sort_order) VALUES (?, ?, ?)`
);
const insertCompetency = db.prepare(
  `INSERT OR IGNORE INTO competencies (id, competency_group_id, name, definition) VALUES (?, ?, ?, ?)`
);
const insertTarget = db.prepare(
  `INSERT OR IGNORE INTO targets (id, name) VALUES (?, ?)`
);
const insertMap = db.prepare(
  `INSERT OR IGNORE INTO target_competency_map (target_id, competency_id) VALUES (?, ?)`
);

const seedData = db.transaction(() => {
  // Competency Groups
  const groups = [
    [1, 'Giá trị cốt lõi', 1],
    [2, 'Trách nhiệm quản lý', 2],
    [3, 'Chuyên môn', 3],
    [4, 'Năng lực tương lai (Tech-co)', 4],
    [5, 'Khác (Phẩm chất)', 5],
  ];
  for (const g of groups) {
    insertGroup.run(g[0], g[1], g[2]);
  }

  // Competencies
  const competencies = [
    [1, 1, 'Lãnh đạo Gen FPT', 'Đảm bảo đầy đủ 6 giá trị cốt lõi thông qua quá trình quản trị phòng ban'],
    [2, 1, 'Văn hóa Gen FTEL', 'Sự tận tụy, quyết liệt và tuân thủ kỷ luật trong triển khai kinh doanh'],
    [3, 1, 'Trải nghiệm Khách hàng', 'Thực thi các chiến lược chăm sóc để đảm bảo sự hài lòng khách hàng'],
    [4, 2, 'Quản trị hiệu suất dựa trên dữ liệu', 'Thiết lập mục tiêu, quản trị kết quả dựa trên phân tích dữ liệu'],
    [5, 2, 'Huấn luyện và phát triển đội ngũ', 'Đào tạo, huấn luyện, truyền cảm hứng để tối ưu hiệu suất'],
    [6, 2, 'Quản lý và phát triển thị trường', 'Phân khúc địa bàn và hoạch định kế hoạch kinh doanh chi tiết'],
    [7, 2, 'Phối hợp liên bộ phận', 'Thiết lập quy trình làm việc chuẩn hóa, điều phối nguồn lực'],
    [8, 2, 'Quản lý rủi ro', 'Nhận diện, đánh giá và giảm thiểu rủi ro vận hành'],
    [9, 3, 'Quản lý mối quan hệ địa phương', 'Thiết lập và duy trì mối quan hệ với chính quyền địa phương'],
    [10, 3, 'Phát triển kênh bán Online', 'Khai thác mạng xã hội để tìm kiếm khách hàng'],
    [11, 3, 'Phân tích tâm lý hành vi khách hàng', 'Thấu hiểu động lực mua hàng và hành trình khách hàng'],
    [12, 4, 'Ứng dụng AI', 'Ứng dụng AI vào vận hành phòng kinh doanh'],
    [13, 5, 'Quyết liệt', 'Hành động kiên quyết để đạt mục tiêu'],
    [14, 5, 'Chịu áp lực', 'Điềm tĩnh, duy trì hiệu suất cao khi căng thẳng'],
    [15, 5, 'Thích nghi với sự thay đổi', 'Thích nghi nhanh với công nghệ mới và thay đổi cách quản lý'],
  ];
  for (const c of competencies) {
    insertCompetency.run(c[0], c[1], c[2], c[3]);
  }

  // Target
  insertTarget.run(1, 'TPKD khu vực TNMT');

  // Map target → all competencies
  for (let i = 1; i <= 15; i++) {
    insertMap.run(1, i);
  }
});

seedData();
console.log('✅ Seed data inserted');

// Verify
const targetCount = db.prepare('SELECT COUNT(*) as c FROM targets').get();
const compCount = db.prepare('SELECT COUNT(*) as c FROM competencies').get();
const groupCount = db.prepare('SELECT COUNT(*) as c FROM competency_groups').get();
console.log(`📊 Targets: ${targetCount.c}, Groups: ${groupCount.c}, Competencies: ${compCount.c}`);

db.close();
console.log('🎉 Database initialized successfully!');
