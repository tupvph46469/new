# Hướng dẫn Test và Fix Lỗi 408

## Bước 1: Kiểm tra Backend có đang chạy

Mở Terminal và chạy:
```bash
cd D:\thu\auto-bank-backend
node index.js
```

Bạn sẽ thấy:
```
🚀 Backend chạy tại http://localhost:3000
```

**✅ Phải thấy dòng này mới đúng!**

---

## Bước 2: Kiểm tra Localtunnel

Terminal khác chạy:
```bash
lt --port 3000
```

Bạn sẽ thấy:
```
your url is: https://fair-birds-lie.loca.lt
```

**✅ Phải thấy URL này!**

---

## Bước 3: Test Webhook từ Browser

Mở trình duyệt và vào:
```
https://fair-birds-lie.loca.lt/webhook/payos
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

**Nếu thấy kết quả trên → Webhook hoạt động!**

**Nếu lỗi → Kiểm tra:**
- Backend có đang chạy không?
- Localtunnel có đang chạy không?
- URL có đúng không?

---

## Bước 4: Test Webhook bằng curl (nếu có)

```bash
# Test GET
curl https://fair-birds-lie.loca.lt/webhook/payos

# Test POST
curl -X POST https://fair-birds-lie.loca.lt/webhook/payos \
  -H "Content-Type: application/json" \
  -d '{"code": 0, "desc": "TEST", "data": {}}'
```

---

## Bước 5: Setup trong PayOS

1. Vào https://my.payos.vn
2. Vào "Thiết lập nâng cao" > "Webhook Url"
3. Paste: `https://fair-birds-lie.loca.lt/webhook/payos`
4. **Lưu lại**

**Lưu ý:** 
- URL phải có `https://` ở đầu
- URL phải kết thúc bằng `/webhook/payos`
- Không có khoảng trắng

---

## Fix Lỗi 408

### Nguyên nhân:
- Backend chưa chạy
- Localtunnel chưa chạy
- URL sai
- Webhook không trả về response đủ nhanh

### Giải pháp:

1. **Kiểm tra Backend:**
   ```bash
   # Terminal 1
   cd D:\thu\auto-bank-backend
   node index.js
   ```

2. **Kiểm tra Localtunnel:**
   ```bash
   # Terminal 2
   lt --port 3000
   ```

3. **Test Webhook:**
   - Mở browser: `https://fair-birds-lie.loca.lt/webhook/payos`
   - Phải thấy JSON response

4. **Kiểm tra Console:**
   - Xem terminal backend có log gì không
   - Xem terminal localtunnel có lỗi gì không

5. **Thử lại trong PayOS:**
   - Xóa webhook URL cũ
   - Paste lại URL mới
   - Lưu lại

---

## Debug Checklist

- [ ] Backend đang chạy (Terminal 1)
- [ ] Localtunnel đang chạy (Terminal 2)
- [ ] Test webhook trong browser thành công
- [ ] URL trong PayOS đúng format
- [ ] Không có lỗi trong console

---

## Nếu vẫn lỗi 408:

1. **Restart cả 2 terminal:**
   - Dừng backend (Ctrl+C)
   - Dừng localtunnel (Ctrl+C)
   - Chạy lại cả 2

2. **Kiểm tra Firewall:**
   - Windows Firewall có thể chặn port 3000
   - Tắt tạm thời để test

3. **Thử ngrok thay vì localtunnel:**
   - Đăng ký ngrok (miễn phí)
   - Chạy: `ngrok http 3000`
   - Dùng URL từ ngrok

4. **Kiểm tra Network:**
   - Đảm bảo internet ổn định
   - Thử lại sau vài phút

