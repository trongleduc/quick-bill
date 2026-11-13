// Tạo bảng trên Neon. Chạy: npm run db:setup
// (App cũng tự tạo bảng ở trang /setup lần đầu, script này dùng khi cần chạy tay.)
import { neon } from "@neondatabase/serverless";
import { SCHEMA_STATEMENTS } from "../src/lib/schema.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Thiếu DATABASE_URL. Hãy tạo file .env.local (xem .env.example).");
  process.exit(1);
}

const sql = neon(url);
for (const statement of SCHEMA_STATEMENTS) {
  await sql.query(statement);
}
console.log(`Xong: đã chạy ${SCHEMA_STATEMENTS.length} câu lệnh schema.`);
