# Hướng dẫn Setup Webhook PayOS - Chi tiết từng bước

## Tổng quan
- **Backend**: Chạy trên máy tính của bạn (localhost:3000)
- **Localtunnel**: Chạy trên máy tính của bạn (expose backend ra internet)
- **App (React Native)**: Chạy trên điện thoại, KHÔNG cần setup gì

---

## BƯỚC 1: Chạy Backend trên máy tính

### Mở Terminal/PowerShell thứ 1:
```bash
cd D:\thu\auto-bank-backend
node index.js
```

Bạn sẽ thấy:
```
🚀 Backend chạy tại http://localhost:3000
📱 Truy cập từ thiết bị khác: http://[YOUR_IP]:3000
```

**✅ Giữ terminal này MỞ** (đừng đóng)

---

## BƯỚC 2: Chạy Localtunnel trên máy tính

### Mở Terminal/PowerShell thứ 2 (terminal MỚI):
```bash
lt --port 3000
```

Bạn sẽ thấy:
```
your url is: https://abc123.loca.lt
```

**✅ Copy URL này** (ví dụ: `https://abc123.loca.lt`)
**✅ Giữ terminal này MỞ** (đừng đóng)

---

## BƯỚC 3: Setup Webhook trong PayOS Dashboard

1. Mở trình duyệt, vào: **https://my.payos.vn**
2. Đăng nhập vào tài khoản
3. Vào phần **"Thông tin tích hợp"** hoặc **"Cài đặt"**
4. Tìm mục **"Webhook Url"**
5. Paste URL: `https://abc123.loca.lt/webhook/payos`
   - (Thay `abc123` bằng URL thật từ localtunnel)
6. Click **"Lưu"**

**✅ PayOS sẽ tự động test webhook và hiển thị "Đang hoạt động"**

---

## BƯỚC 4: Chạy App trên điện thoại

### Trên điện thoại:
1. Mở app React Native (vietqr-app)
2. App sẽ tự động kết nối với backend qua IP: `192.168.31.74:3000`
3. **KHÔNG cần setup gì thêm cho app**

---

## Tóm tắt - Cần chạy gì ở đâu:

| Thứ tự | Chạy ở đâu | Lệnh | Mục đích |
|--------|------------|------|----------|
| 1 | **Máy tính - Terminal 1** | `node index.js` | Chạy backend server |
| 2 | **Máy tính - Terminal 2** | `lt --port 3000` | Expose backend ra internet |
| 3 | **Trình duyệt** | Vào my.payos.vn | Setup webhook URL |
| 4 | **Điện thoại** | Mở app | Sử dụng app (không cần setup) |

---

## Lưu ý quan trọng:

1. **Phải giữ 2 terminal mở**:
   - Terminal 1: Backend (`node index.js`)
   - Terminal 2: Localtunnel (`lt --port 3000`)

2. **Nếu đóng terminal**:
   - Đóng Terminal 1 → Backend dừng → App không hoạt động
   - Đóng Terminal 2 → Localtunnel dừng → PayOS không gửi được webhook

3. **URL localtunnel thay đổi**:
   - Mỗi lần chạy `lt --port 3000` sẽ có URL mới
   - Cần update lại trong PayOS dashboard

4. **Test webhook**:
   - Sau khi setup, PayOS sẽ tự động test
   - Nếu thành công, sẽ hiển thị "Đang hoạt động"
   - Nếu lỗi, kiểm tra lại 2 terminal có đang chạy không

---

## Troubleshooting:

### Lỗi: "Webhook url không hoạt động"
- ✅ Kiểm tra Terminal 1 (backend) có đang chạy không
- ✅ Kiểm tra Terminal 2 (localtunnel) có đang chạy không
- ✅ Kiểm tra URL trong PayOS có đúng không (phải có `/webhook/payos` ở cuối)

### Lỗi: "App không kết nối được backend"
- ✅ Kiểm tra Terminal 1 (backend) có đang chạy không
- ✅ Kiểm tra IP trong `vietqr-app/config/api.ts` có đúng không
- ✅ Kiểm tra điện thoại và máy tính có cùng WiFi không

### Lỗi: "Localtunnel không chạy"
- ✅ Chạy lại: `npm install -g localtunnel`
- ✅ Thử port khác: `lt --port 3000 --subdomain myapp` (nếu có)

---

## Sơ đồ hoạt động:

```
[Điện thoại] 
    ↓ (HTTP request)
[Backend: localhost:3000] 
    ↓ (expose ra internet)
[Localtunnel: https://abc123.loca.lt]
    ↓ (webhook)
[PayOS Server]
    ↓ (gửi webhook khi có thanh toán)
[Localtunnel: https://abc123.loca.lt/webhook/payos]
    ↓ (forward về)
[Backend: localhost:3000/webhook/payos]
    ↓ (cập nhật status)
[App tự động refresh và hiển thị "Đã thanh toán"]
```

