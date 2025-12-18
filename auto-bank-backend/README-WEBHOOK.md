# Hướng dẫn Setup Webhook cho PayOS

## Vấn đề
PayOS không thể truy cập IP local `192.168.31.74:3000` từ internet. Cần expose backend ra internet.

## CÁCH 1: Dùng localtunnel (Không cần đăng ký - Khuyến nghị)

### Bước 1: Cài đặt localtunnel
```bash
npm install -g localtunnel
```

### Bước 2: Chạy backend
```bash
node index.js
```

### Bước 3: Chạy localtunnel (terminal mới)
```bash
lt --port 3000
```

Bạn sẽ thấy output:
```
your url is: https://random-name.loca.lt
```

### Bước 4: Copy URL và setup trong PayOS
1. Copy URL từ localtunnel (ví dụ: `https://abc123.loca.lt`)
2. Vào https://my.payos.vn
3. Vào "Thiết lập nâng cao" > "Webhook Url"
4. Paste: `https://abc123.loca.lt/webhook/payos`
5. Lưu lại

### Bước 5: Test
PayOS sẽ tự động test webhook và sẽ thành công!

**Lưu ý:** 
- Giữ terminal chạy localtunnel mở
- URL sẽ thay đổi mỗi lần restart (có thể dùng `--subdomain` để có URL cố định)

---

## CÁCH 2: Đăng ký ngrok (Miễn phí)

### Bước 1: Đăng ký tài khoản
1. Vào https://dashboard.ngrok.com/signup
2. Đăng ký bằng email (miễn phí)

### Bước 2: Lấy authtoken
1. Vào https://dashboard.ngrok.com/get-started/your-authtoken
2. Copy authtoken của bạn

### Bước 3: Cài đặt authtoken
```bash
ngrok config add-authtoken YOUR_AUTHTOKEN
```

### Bước 4: Chạy ngrok
```bash
ngrok http 3000
```

### Bước 5: Copy URL và setup trong PayOS
1. Copy URL từ ngrok (ví dụ: `https://abc123.ngrok.io`)
2. Vào https://my.payos.vn
3. Vào "Thiết lập nâng cao" > "Webhook Url"
4. Paste: `https://abc123.ngrok.io/webhook/payos`
5. Lưu lại

---

## CÁCH 3: Deploy lên server (Cho production)

### Options:
- **Heroku**: https://www.heroku.com (Miễn phí tier)
- **Railway**: https://railway.app (Miễn phí tier)
- **Render**: https://render.com (Miễn phí tier)
- **VPS**: DigitalOcean, AWS, etc.

Sau khi deploy, sử dụng URL public của server làm webhook URL.

---

## Test Webhook

Sau khi setup, test webhook bằng cách:

```bash
curl -X POST http://localhost:3000/webhook/payos \
  -H "Content-Type: application/json" \
  -d '{
    "code": 0,
    "desc": "SUCCESS",
    "data": {
      "orderCode": "DON_12345678",
      "amount": 100000,
      "description": "Test payment"
    }
  }'
```

Hoặc dùng Postman để test.

