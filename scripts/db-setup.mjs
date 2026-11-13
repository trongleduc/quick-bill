// Tạo bảng trên Neon. Chạy: npm run db:setup
// (App cũng tự tạo bảng ở trang /setup lần đầu, script này dùng khi cần chạy tay.)
import { neon } from "@neondatabase/serverless";
import { SCHEMA_STATEMENTS, SCHEMA_VERSION } from "../src/lib/schema.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Thiếu DATABASE_URL. Hãy tạo file .env.local (xem .env.example).");
  process.exit(1);
}

const sql = neon(url);
for (const statement of SCHEMA_STATEMENTS) {
  await sql.query(statement);
}
await sql.query(
  "INSERT INTO app_meta (key, value) VALUES ('schema_version', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
  [String(SCHEMA_VERSION)],
);
console.log(`Xong: đã chạy ${SCHEMA_STATEMENTS.length} câu lệnh schema.`);
