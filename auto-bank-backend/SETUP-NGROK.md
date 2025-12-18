# Hướng dẫn Setup Ngrok (Không cần password)

## Vấn đề với Localtunnel
Localtunnel yêu cầu password khi truy cập, PayOS không thể gửi webhook được.

## Giải pháp: Dùng Ngrok

### Bước 1: Đăng ký Ngrok (Miễn phí - 2 phút)

1. Vào: **https://dashboard.ngrok.com/signup**
2. Đăng ký bằng email (hoặc Google/GitHub)
3. Xác nhận email nếu cần

### Bước 2: Lấy Authtoken

1. Sau khi đăng nhập, vào: **https://dashboard.ngrok.com/get-started/your-authtoken**
2. Copy **authtoken** của bạn (dạng: `2abc123def456ghi789jkl012mno345pq_6r7s8t9u0v1w2x3y4z5`)

### Bước 3: Cài đặt Authtoken

Mở Terminal/PowerShell và chạy:
```bash
ngrok config add-authtoken YOUR_AUTHTOKEN
```

Thay `YOUR_AUTHTOKEN` bằng token bạn vừa copy.

**Ví dụ:**
```bash
ngrok config add-authtoken 2abc123def456ghi789jkl012mno345pq_6r7s8t9u0v1w2x3y4z5
```

### Bước 4: Chạy Backend

**Terminal 1:**
```bash
cd D:\thu\auto-bank-backend
node index.js
```

Giữ terminal này mở.

### Bước 5: Chạy Ngrok

**Terminal 2 (terminal MỚI):**
```bash
ngrok http 3000
```

Bạn sẽ thấy:
```
Forwarding  https://abc123.ngrok.io -> http://localhost:3000
```

**✅ Copy URL này** (ví dụ: `https://abc123.ngrok.io`)

### Bước 6: Test Webhook trong Browser

Mở trình duyệt và vào:
```
https://abc123.ngrok.io/webhook/payos
```

**Kết quả mong đợi:**
```json
{
  "status": "ok",
  "message": "Webhook endpoint is active",
  "timestamp": "...",
  "server": "auto-bank-backend"
}
```

**✅ Nếu thấy kết quả trên → Webhook hoạt động!**

### Bước 7: Setup trong PayOS

1. Vào **https://my.payos.vn**
2. Vào **"Thiết lập nâng cao"** > **"Webhook Url"**
3. Paste: `https://abc123.ngrok.io/webhook/payos`
   - (Thay `abc123` bằng URL thật từ ngrok)
4. Click **"Lưu"**

**✅ PayOS sẽ tự động test và hiển thị "Đang hoạt động"**

---

## So sánh Localtunnel vs Ngrok

| Tính năng | Localtunnel | Ngrok |
|-----------|-------------|-------|
| Đăng ký | ❌ Không cần | ✅ Cần (miễn phí) |
| Password | ❌ Có (gây lỗi) | ✅ Không |
| Ổn định | ⚠️ Trung bình | ✅ Tốt |
| URL cố định | ❌ Không | ✅ Có (free tier) |

**→ Ngrok phù hợp hơn cho PayOS webhook!**

---

## Lưu ý

1. **Giữ 2 terminal mở:**
   - Terminal 1: Backend (`node index.js`)
   - Terminal 2: Ngrok (`ngrok http 3000`)

2. **URL ngrok free:**
   - URL sẽ thay đổi mỗi lần restart
   - Cần update lại trong PayOS dashboard

3. **URL ngrok pro (trả phí):**
   - Có thể có URL cố định
   - Không cần update lại

---

## Troubleshooting

### Lỗi: "authtoken invalid"
- ✅ Kiểm tra lại token có đúng không
- ✅ Copy lại token từ dashboard
- ✅ Đảm bảo không có khoảng trắng

### Lỗi: "ngrok not found"
- ✅ Cài đặt ngrok: https://ngrok.com/download
- ✅ Hoặc: `npm install -g ngrok`

### Lỗi: "connection refused"
- ✅ Kiểm tra backend có đang chạy không
- ✅ Kiểm tra port 3000 có đúng không

### Lỗi: "webhook timeout"
- ✅ Kiểm tra cả 2 terminal có đang chạy không
- ✅ Test webhook trong browser trước
- ✅ Kiểm tra URL trong PayOS có đúng không

---

## Tóm tắt nhanh

```bash
# 1. Đăng ký: https://dashboard.ngrok.com/signup
# 2. Lấy token: https://dashboard.ngrok.com/get-started/your-authtoken
# 3. Cài token:
ngrok config add-authtoken YOUR_TOKEN

# 4. Chạy backend (Terminal 1):
cd D:\thu\auto-bank-backend
node index.js

# 5. Chạy ngrok (Terminal 2):
ngrok http 3000

# 6. Copy URL và setup trong PayOS
```

