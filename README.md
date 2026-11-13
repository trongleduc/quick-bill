# Sổ Nhà

Ứng dụng chia tiền nhà và ghi chi tiêu chung trong tháng. Next.js 16 + Neon Postgres.

## Tính năng

- **Tài khoản**: admin tạo thành viên và cấp mật khẩu. Khi đăng nhập, mỗi người chọn tên rồi nhập mật khẩu của mình.
- **Tiền nhà**: tiền thuê nhà, điện, nước, gửi xe máy, rác, phí dịch vụ, sinh hoạt phí. Mỗi khoản có thể nhập tổng rồi chia đều (chọn người được chia) hoặc nhập riêng từng người. Bảng theo tháng, so sánh điện nước với tháng trước, biểu đồ 6 tháng.
- **Chi tiêu chung**: ai cũng tự ghi khoản mình đã chi cho nhà (thời gian mặc định là lúc lưu, có thể đổi; số tiền gõ được kiểu `55k`, `1tr2`). Có biểu đồ tròn theo người, danh sách theo ngày.
- **Thanh toán lại**: tổng tiền mỗi người đã chi, admin ghi số đã trả. Phần chưa trả tự chuyển sang tháng sau (admin có thể ghi đè).
- **Chuyển khoản**: danh sách tài khoản ngân hàng chung, bấm để chép số tài khoản.
- Giao diện sáng/tối, dùng được trên điện thoại và laptop.

## Chạy lần đầu

1. Tạo database trên [Neon](https://neon.tech), lấy chuỗi kết nối (Pooled connection).
2. Sao chép `.env.example` thành `.env.local` và điền:
   - `DATABASE_URL`: chuỗi kết nối Neon
   - `SESSION_SECRET`: chuỗi ngẫu nhiên tối thiểu 32 ký tự
     (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
3. Cài và chạy:

   ```bash
   npm install
   npm run dev
   ```

4. Mở http://localhost:3000. Lần đầu app chuyển tới `/setup` để tạo tài khoản admin; bảng trong database được tạo tự động ở bước này.
   (Nếu muốn tạo bảng trước bằng tay: `npm run db:setup`.)
5. Vào **Thành viên** để thêm người và cấp mật khẩu, sau đó vào **Tiền nhà → Nhập tiền nhà**.

## Deploy

Deploy lên Vercel như một app Next.js bình thường, khai báo `DATABASE_URL` và `SESSION_SECRET` trong Environment Variables.

## Cấu trúc

- `src/lib/data.ts`: truy vấn dữ liệu (tiền nhà, chi tiêu, công nợ chuyển tháng)
- `src/app/actions.ts`: server actions; mỗi action tự kiểm tra đăng nhập và quyền admin
- `src/lib/schema.ts`: schema database
- `src/app/(app)/`: các trang sau khi đăng nhập
