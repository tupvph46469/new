const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const orders = {};

const BANK = 'MB';
const ACCOUNT = '050598';
const ACCOUNT_NAME = 'PHAM VAN TU';

// PayOS API Configuration (từ https://my.payos.vn)
// Thử nhiều base URL khác nhau
const PAYOS_API_BASES = [
  'https://api.payos.vn',
  'https://payos.vn/api',
  'https://api.payos.vn/v2',
  'https://my.payos.vn/',
  'https://payos.vn/v2'
];
const PAYOS_API_BASE = PAYOS_API_BASES[0]; // Dùng base đầu tiên, sẽ thử các base khác nếu lỗi
const PAYOS_CLIENT_ID = '86e7a6d4-2705-48cf-b697-a0cb80cf916c';
const PAYOS_API_KEY = '54633680-503a-4093-a524-a8fc27d0aad9';
const PAYOS_CHECKSUM_KEY = 'a5cd5bb052325b32e24525ef2410e61a6a1262ea7c7f9';

// VietQR API Configuration (để tạo QR code)
const VIETQR_API_BASE = 'https://api.vietqr.io/v2';
const VIETQR_CLIENT_ID = '34832606-9b37-4f10-9618-43163adddee0';
const VIETQR_API_KEY = '2c1d25ae-3269-4b39-906b-a8644be32186';

// Function to check transaction status from VietQR API
async function checkTransactionStatus(orderId, expectedAmount) {
  try {
    // VietQR API endpoint để check transaction
    // Thường sẽ là lookup bằng addInfo (orderId)
    const response = await fetch(`${VIETQR_API_BASE}/transaction/lookup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': VIETQR_CLIENT_ID,
        'x-api-key': VIETQR_API_KEY,
      },
      body: JSON.stringify({
        accountNo: ACCOUNT,
        accountName: ACCOUNT_NAME,
        addInfo: orderId,
        amount: expectedAmount,
      }),
    });

    if (!response.ok) {
      console.error(`VietQR API error: ${response.status}`);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error checking VietQR transaction:', error);
    return null;
  }
}

// Check transaction từ PayOS API
async function checkTransactionByPayOS(orderId) {
  const order = orders[orderId];
  if (!order) return null;

  // Thử nhiều base URL khác nhau
  for (const baseUrl of PAYOS_API_BASES) {
    try {
      const endpoint = baseUrl.includes('/v2') 
        ? `${baseUrl}/payment-requests/${order.payosOrderCode || orderId}`
        : `${baseUrl}/v2/payment-requests/${order.payosOrderCode || orderId}`;
      
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': PAYOS_CLIENT_ID,
          'x-api-key': PAYOS_API_KEY,
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`✅ PayOS API response from ${baseUrl}:`, JSON.stringify(data).substring(0, 500));
        return data;
      } else {
        const errorText = await response.text();
        console.log(`⚠️ PayOS API ${baseUrl} returned ${response.status}: ${errorText.substring(0, 200)}`);
      }
    } catch (error) {
      console.log(`⚠️ Error checking PayOS transaction with ${baseUrl}:`, error.message);
      // Tiếp tục thử base URL tiếp theo
      continue;
    }
  }

  return null;
}

// Alternative: Check transaction by account and addInfo (fallback to VietQR)
async function checkTransactionByAddInfo(orderId) {
  const order = orders[orderId];
  if (!order) return null;

  try {
    // Thử PayOS trước
    const payosResult = await checkTransactionByPayOS(orderId);
    if (payosResult) return payosResult;

    // Fallback: Thử VietQR API (nếu có)
    const endpoints = [
      {
        url: `${VIETQR_API_BASE}/transaction/search`,
        method: 'POST',
        body: {
          accountNo: ACCOUNT,
          acqId: '970422', // MB Bank code
          addInfo: orderId,
        }
      },
      {
        url: `${VIETQR_API_BASE}/transaction/list`,
        method: 'POST',
        body: {
          accountNo: ACCOUNT,
          acqId: '970422',
          fromDate: new Date(order.createdAt.getTime() - 24*60*60*1000).toISOString().split('T')[0], // 1 ngày trước
          toDate: new Date().toISOString().split('T')[0],
        }
      }
    ];

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint.url, {
          method: endpoint.method || 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-client-id': VIETQR_CLIENT_ID,
            'x-api-key': VIETQR_API_KEY,
          },
          body: JSON.stringify(endpoint.body),
        });

        if (response.ok) {
          const data = await response.json();
          console.log(`✅ VietQR API response from ${endpoint.url}:`, JSON.stringify(data).substring(0, 500));
          
          // Nếu có data, kiểm tra xem có transaction nào match không
          if (data && (data.data || data.transactions || Array.isArray(data))) {
            return data;
          }
        } else {
          const errorText = await response.text();
          console.log(`⚠️ VietQR API ${endpoint.url} returned ${response.status}: ${errorText.substring(0, 200)}`);
        }
      } catch (err) {
        console.log(`⚠️ Error trying ${endpoint.url}:`, err.message);
      }
    }

    return null;
  } catch (error) {
    console.error('Error checking transaction by addInfo:', error);
    return null;
  }
}

// Function to create PayOS payment link
async function createPayOSPaymentLink(orderId, amount, description) {
  // Tạo orderCode từ orderId (PayOS yêu cầu số nguyên)
  const orderCode = Date.now(); // Hoặc convert orderId thành số
  
  const paymentData = {
    orderCode: orderCode,
    amount: Number(amount),
    description: description || `Thanh toán đơn hàng ${orderId}`,
    items: [
      {
        name: `Đơn hàng ${orderId}`,
        quantity: 1,
        price: Number(amount)
      }
    ],
    cancelUrl: `https://pay.payos.vn/web/cancel`,
    returnUrl: `https://pay.payos.vn/web/success`
  };

  // Thử nhiều base URL khác nhau
  for (const baseUrl of PAYOS_API_BASES) {
    try {
      const endpoint = baseUrl.includes('/v2') 
        ? `${baseUrl}/payment-requests`
        : `${baseUrl}/v2/payment-requests`;
      
      console.log(`🔍 Trying PayOS API: ${endpoint}`);
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': PAYOS_CLIENT_ID,
          'x-api-key': PAYOS_API_KEY,
        },
        body: JSON.stringify(paymentData),
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`✅ PayOS payment link created from ${baseUrl}:`, data);
        return data;
      } else {
        const errorText = await response.text();
        console.log(`⚠️ PayOS API ${baseUrl} returned ${response.status}: ${errorText.substring(0, 200)}`);
      }
    } catch (error) {
      console.log(`⚠️ Error with ${baseUrl}:`, error.message);
      // Tiếp tục thử base URL tiếp theo
      continue;
    }
  }

  console.error('❌ All PayOS API endpoints failed');
  return null;
}

app.post('/order', async (req, res) => {
  const { amount } = req.body;
  if (!amount || amount <= 0) {
    return res.status(400).json({ error: 'Invalid amount' });
  }

  const orderId = 'DON_' + crypto.randomUUID().slice(0, 8).toUpperCase();

  // Tạo PayOS payment link
  const payosPayment = await createPayOSPaymentLink(
    orderId, 
    amount, 
    `Thanh toán đơn hàng ${orderId}`
  );

  let qrUrl = null;
  let paymentLink = null;
  let payosOrderCode = null;

  if (payosPayment && payosPayment.data) {
    // Sử dụng QR code và link từ PayOS
    paymentLink = payosPayment.data.checkoutUrl || payosPayment.data.paymentLink;
    qrUrl = payosPayment.data.qrCode || payosPayment.data.qrCodeUrl;
    payosOrderCode = payosPayment.data.orderCode;
    
    console.log(`✅ Created PayOS payment: ${paymentLink}`);
  } else {
    // Fallback: Tạo QR code trực tiếp từ VietQR
    qrUrl =
    `https://img.vietqr.io/image/${BANK}-${ACCOUNT}-compact2.png` +
    `?amount=${amount}` +
    `&addInfo=${orderId}` +
    `&accountName=${encodeURIComponent(ACCOUNT_NAME)}`;
    
    console.log(`⚠️ PayOS payment failed, using VietQR fallback`);
  }

  orders[orderId] = {
    orderId,
    amount,
    status: 'PENDING',
    createdAt: new Date(),
    lastChecked: null,
    payosOrderCode: payosOrderCode,
    paymentLink: paymentLink
  };

  // Bắt đầu polling để check transaction status
  startPollingOrder(orderId);

  res.json({ 
    orderId, 
    amount, 
    qrUrl, 
    paymentLink,
    payosOrderCode,
    status: 'PENDING' 
  });
});

// Function to poll and check transaction status
async function startPollingOrder(orderId) {
  const order = orders[orderId];
  if (!order || order.status === 'PAID') return;

  // Check transaction status
  const transactionData = await checkTransactionByAddInfo(orderId);
  
  if (transactionData) {
    // Xử lý PayOS response format
    if (transactionData.code === 0 && transactionData.data) {
      const paymentData = transactionData.data;
      const status = paymentData.status || paymentData.paymentStatus;
      
      // PayOS status: PAID, PENDING, CANCELLED
      if (status === 'PAID' || status === 'paid') {
        const txAmount = Number(paymentData.amount) || Number(paymentData.amountMoney);
        const orderCode = paymentData.orderCode || paymentData.orderId;
        
        if (orderCode === orderId && txAmount === Number(order.amount)) {
          orders[orderId].status = 'PAID';
          orders[orderId].paidAt = new Date(paymentData.transactionDateTime || new Date());
          orders[orderId].payosTransactionId = paymentData.transactionId || paymentData.id;
          console.log(`✅ [PayOS] Đã phát hiện thanh toán tự động: ${orderId}`);
          return;
        }
      }
    }
    
    // Fallback: Xử lý format khác (VietQR hoặc format khác)
    let transactions = [];
    if (Array.isArray(transactionData)) {
      transactions = transactionData;
    } else if (transactionData.data && Array.isArray(transactionData.data)) {
      transactions = transactionData.data;
    } else if (transactionData.transactions) {
      transactions = Array.isArray(transactionData.transactions) ? transactionData.transactions : [transactionData.transactions];
    } else if (transactionData.result) {
      transactions = Array.isArray(transactionData.result) ? transactionData.result : [transactionData.result];
    }
    
    // Kiểm tra xem có transaction nào match không
    const matchedTransaction = transactions.find(tx => {
      const txAmount = Number(tx.amount) || Number(tx.amountMoney) || Number(tx.amountValue);
      const txAddInfo = tx.addInfo || tx.description || tx.content || tx.note || tx.reference;
      const amountMatch = txAmount === Number(order.amount);
      const addInfoMatch = txAddInfo && (txAddInfo.includes(orderId) || txAddInfo === orderId);
      
      console.log(`🔍 Checking transaction: amount=${txAmount}, addInfo=${txAddInfo}, match=${amountMatch && addInfoMatch}`);
      
      return amountMatch && addInfoMatch;
    });

    if (matchedTransaction) {
      orders[orderId].status = 'PAID';
      orders[orderId].paidAt = new Date();
      orders[orderId].transactionId = matchedTransaction.id || matchedTransaction.transactionId;
      console.log(`✅ Đã phát hiện thanh toán tự động: ${orderId}`);
      return;
    }
  }

  orders[orderId].lastChecked = new Date();

  // Tiếp tục polling sau 10 giây nếu chưa thanh toán
  if (order.status === 'PENDING') {
    setTimeout(() => startPollingOrder(orderId), 10000);
  }
}

// Webhook từ PayOS khi có thanh toán
app.post('/webhook/payos', (req, res) => {
  const startTime = Date.now();
  
  try {
    console.log('📥 PayOS Webhook received at:', new Date().toISOString());
    console.log('📥 Headers:', JSON.stringify(req.headers));
    console.log('📥 Body:', JSON.stringify(req.body));

    const { code, desc, data } = req.body;

    // Trả về response NGAY LẬP TỨC để tránh timeout
    // Xử lý logic sau khi đã trả về response
    res.status(200).json({ 
      code: 0, 
      desc: 'SUCCESS',
      message: 'Webhook received successfully'
    });

    // Xử lý logic sau khi đã trả về response (async)
    setTimeout(() => {
      if (code === 0 && data) {
        const { orderCode, amount, description, transactionDateTime } = data;
        
        console.log(`🔍 Processing order: ${orderCode}, amount: ${amount}`);
        
        // Tìm order theo payosOrderCode hoặc orderId
        const orderId = Object.keys(orders).find(id => {
          const order = orders[id];
          return order.payosOrderCode === orderCode || 
                 id === orderCode || 
                 description?.includes(id);
        });

        if (orderId && orders[orderId]) {
          const order = orders[orderId];
          
          // Kiểm tra số tiền khớp
          if (Number(amount) === Number(order.amount)) {
            orders[orderId].status = 'PAID';
            orders[orderId].paidAt = new Date(transactionDateTime || new Date());
            orders[orderId].payosTransactionId = data.transactionId || data.id;
            console.log(`✅ [PayOS Webhook] Đã thanh toán: ${orderId} (PayOS orderCode: ${orderCode})`);
          } else {
            console.log(`⚠️ [PayOS Webhook] Số tiền không khớp: ${amount} vs ${order.amount}`);
          }
        } else {
          console.log(`⚠️ [PayOS Webhook] Không tìm thấy order với orderCode: ${orderCode}`);
          console.log(`📋 Available orders:`, Object.keys(orders).map(id => ({
            orderId: id,
            payosOrderCode: orders[id].payosOrderCode
          })));
        }
      }
      
      const duration = Date.now() - startTime;
      console.log(`⏱️ Webhook processed in ${duration}ms`);
    }, 0);

  } catch (error) {
    console.error('❌ Error processing PayOS webhook:', error);
    // Đã trả về response rồi, không cần trả về lại
  }
});

// Endpoint để test webhook (PayOS sẽ gọi để verify)
app.get('/webhook/payos', (req, res) => {
  console.log('✅ PayOS webhook verification request received');
  res.status(200).json({ 
    status: 'ok', 
    message: 'Webhook endpoint is active',
    timestamp: new Date().toISOString(),
    server: 'auto-bank-backend'
  });
});

// Endpoint để test webhook từ browser
app.get('/test/webhook/payos', (req, res) => {
  res.json({
    message: 'Test webhook endpoint',
    instructions: [
      '1. Webhook URL: https://fair-birds-lie.loca.lt/webhook/payos',
      '2. Test GET: curl https://fair-birds-lie.loca.lt/webhook/payos',
      '3. Test POST: Use Postman or curl to test POST request'
    ],
    currentTime: new Date().toISOString()
  });
});

// Webhook từ AutoBank (fallback)
app.post('/webhook/auto-bank', (req, res) => {
  const { amount, description } = req.body;

  const orderId = Object.keys(orders).find(id =>
    description && description.includes(id)
  );

  if (!orderId) return res.json({ message: 'Order not found' });

  if (Number(amount) === Number(orders[orderId].amount)) {
    orders[orderId].status = 'PAID';
    orders[orderId].paidAt = new Date();
    console.log(`✅ [AutoBank Webhook] Đã thanh toán: ${orderId}`);
  }

  res.json({ message: 'OK' });
});

app.get('/order/:orderId', async (req, res) => {
  const order = orders[req.params.orderId];
  if (!order) return res.status(404).json({ error: 'Not found' });
  
  // Nếu đang pending, thử check lại transaction
  if (order.status === 'PENDING') {
    const transactionData = await checkTransactionByAddInfo(order.orderId);
    if (transactionData) {
      let transactions = [];
      if (Array.isArray(transactionData)) {
        transactions = transactionData;
      } else if (transactionData.data) {
        transactions = Array.isArray(transactionData.data) ? transactionData.data : [transactionData.data];
      } else if (transactionData.transactions) {
        transactions = Array.isArray(transactionData.transactions) ? transactionData.transactions : [transactionData.transactions];
      } else if (transactionData.result) {
        transactions = Array.isArray(transactionData.result) ? transactionData.result : [transactionData.result];
      }
      
      const matchedTransaction = transactions.find(tx => {
        const txAmount = Number(tx.amount) || Number(tx.amountMoney) || Number(tx.amountValue);
        const txAddInfo = tx.addInfo || tx.description || tx.content || tx.note || tx.reference;
        const amountMatch = txAmount === Number(order.amount);
        const addInfoMatch = txAddInfo && (txAddInfo.includes(order.orderId) || txAddInfo === order.orderId);
        return amountMatch && addInfoMatch;
      });

      if (matchedTransaction) {
        orders[order.orderId].status = 'PAID';
        orders[order.orderId].paidAt = new Date();
        orders[order.orderId].transactionId = matchedTransaction.id || matchedTransaction.transactionId;
        console.log(`✅ Đã phát hiện thanh toán khi check: ${order.orderId}`);
      }
    }
  }
  
  res.json(orders[req.params.orderId]);
});

// Endpoint để test - đánh dấu đơn hàng đã thanh toán (chỉ dùng để test)
app.post('/order/:orderId/paid', (req, res) => {
  const orderId = req.params.orderId;
  const order = orders[orderId];
  
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  
  if (order.status === 'PAID') {
    return res.json({ message: 'Order already paid', order });
  }
  
  orders[orderId].status = 'PAID';
  orders[orderId].paidAt = new Date();
  console.log(`✅ [TEST] Đã đánh dấu thanh toán: ${orderId}`);
  
  res.json({ message: 'Order marked as paid', order: orders[orderId] });
});

// Endpoint để manually check transaction từ VietQR API
app.post('/order/:orderId/check', async (req, res) => {
  const orderId = req.params.orderId;
  const order = orders[orderId];
  
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  if (order.status === 'PAID') {
    return res.json({ message: 'Order already paid', order });
  }

  console.log(`🔍 Manually checking transaction for order: ${orderId}`);
  const transactionData = await checkTransactionByAddInfo(orderId);
  
  if (transactionData) {
    let transactions = [];
    if (Array.isArray(transactionData)) {
      transactions = transactionData;
    } else if (transactionData.data) {
      transactions = Array.isArray(transactionData.data) ? transactionData.data : [transactionData.data];
    } else if (transactionData.transactions) {
      transactions = Array.isArray(transactionData.transactions) ? transactionData.transactions : [transactionData.transactions];
    } else if (transactionData.result) {
      transactions = Array.isArray(transactionData.result) ? transactionData.result : [transactionData.result];
    }
    
    const matchedTransaction = transactions.find(tx => {
      const txAmount = Number(tx.amount) || Number(tx.amountMoney) || Number(tx.amountValue);
      const txAddInfo = tx.addInfo || tx.description || tx.content || tx.note || tx.reference;
      const amountMatch = txAmount === Number(order.amount);
      const addInfoMatch = txAddInfo && (txAddInfo.includes(orderId) || txAddInfo === orderId);
      return amountMatch && addInfoMatch;
    });

    if (matchedTransaction) {
      orders[orderId].status = 'PAID';
      orders[orderId].paidAt = new Date();
      orders[orderId].transactionId = matchedTransaction.id || matchedTransaction.transactionId;
      console.log(`✅ Đã phát hiện thanh toán: ${orderId}`);
      return res.json({ message: 'Transaction found and marked as paid', order: orders[orderId], transaction: matchedTransaction });
    }
  }

  res.json({ 
    message: 'No matching transaction found', 
    order, 
    lastChecked: order.lastChecked,
    apiResponse: transactionData,
    transactionsFound: transactionData ? 'Yes' : 'No'
  });
});

// Endpoint để test PayOS API connection
app.get('/test/payos-api', async (req, res) => {
  const results = [];
  
  for (const baseUrl of PAYOS_API_BASES) {
    try {
      const endpoint = baseUrl.includes('/v2') 
        ? `${baseUrl}/payment-requests`
        : `${baseUrl}/v2/payment-requests`;
      
      console.log(`🔍 Testing PayOS API: ${endpoint}`);
      
      const testResponse = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': PAYOS_CLIENT_ID,
          'x-api-key': PAYOS_API_KEY,
        },
      });

      const data = await testResponse.json();
      results.push({
        baseUrl,
        endpoint,
        status: testResponse.status,
        ok: testResponse.ok,
        success: true,
        response: data
      });
    } catch (error) {
      results.push({
        baseUrl,
        endpoint: baseUrl.includes('/v2') ? `${baseUrl}/payment-requests` : `${baseUrl}/v2/payment-requests`,
        success: false,
        error: error.message,
        code: error.code
      });
    }
  }

  res.json({
    message: 'PayOS API connection test',
    results,
    note: 'Kiểm tra kết quả để xem base URL nào hoạt động'
  });
});

// Endpoint để test VietQR API connection
app.get('/test/vietqr-api', async (req, res) => {
  try {
    const testResponse = await fetch(`${VIETQR_API_BASE}/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': VIETQR_CLIENT_ID,
        'x-api-key': VIETQR_API_KEY,
      },
      body: JSON.stringify({
        accountNo: ACCOUNT,
        accountName: ACCOUNT_NAME,
        acqId: '970422',
        addInfo: 'TEST',
        amount: '1000',
        template: 'compact'
      }),
    });

    const data = await testResponse.json();
    res.json({
      status: testResponse.status,
      ok: testResponse.ok,
      message: 'VietQR API connection test',
      response: data
    });
  } catch (error) {
    res.status(500).json({
      error: 'VietQR API test failed',
      message: error.message
    });
  }
});

// Endpoint để lấy webhook URL (để setup trong PayOS dashboard)
app.get('/webhook/url', (req, res) => {
  const localUrl = `http://${req.get('host') || '192.168.31.74:3000'}/webhook/payos`;
  
  res.json({
    localUrl,
    note: '⚠️ IP local không thể truy cập từ internet. Cần dùng tunnel để expose webhook.',
    instructions: [
      '=== CÁCH 1: Dùng localtunnel (KHÔNG CẦN ĐĂNG KÝ - Khuyến nghị) ===',
      '1. Cài đặt: npm install -g localtunnel',
      '2. Chạy backend: node index.js (terminal 1)',
      '3. Chạy tunnel: lt --port 3000 (terminal 2)',
      '4. Copy URL từ localtunnel (ví dụ: https://abc123.loca.lt)',
      '5. Webhook URL: https://abc123.loca.lt/webhook/payos',
      '6. Vào https://my.payos.vn > Thiết lập nâng cao > Webhook Url',
      '7. Paste webhook URL và lưu',
      '',
      '=== CÁCH 2: Đăng ký ngrok (Miễn phí) ===',
      '1. Đăng ký: https://dashboard.ngrok.com/signup',
      '2. Lấy authtoken: https://dashboard.ngrok.com/get-started/your-authtoken',
      '3. Cài đặt: ngrok config add-authtoken YOUR_TOKEN',
      '4. Chạy: ngrok http 3000',
      '5. Copy URL và setup như trên',
      '',
      '=== CÁCH 3: Deploy lên server (Cho production) ===',
      '1. Deploy lên Heroku/Railway/Render (miễn phí)',
      '2. Sử dụng URL public của server',
      '',
      '=== LƯU Ý ===',
      '- IP local (192.168.x.x) KHÔNG hoạt động với PayOS',
      '- PayOS cần truy cập được từ internet',
      '- Giữ terminal chạy tunnel mở trong khi test'
    ]
  });
});

// Endpoint để simulate webhook call (để test)
app.post('/test/webhook', (req, res) => {
  const { orderId, amount } = req.body;
  
  if (!orderId || !amount) {
    return res.status(400).json({ error: 'Missing orderId or amount' });
  }
  
  const order = orders[orderId];
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  
  if (Number(amount) === Number(order.amount)) {
    orders[orderId].status = 'PAID';
    orders[orderId].paidAt = new Date();
    console.log(`✅ [TEST WEBHOOK] Đã thanh toán: ${orderId}`);
    res.json({ message: 'OK', order: orders[orderId] });
  } else {
    res.status(400).json({ error: 'Amount mismatch' });
  }
});

const PORT = 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Backend chạy tại http://localhost:${PORT}`);
  console.log(`📱 Truy cập từ thiết bị khác: http://[YOUR_IP]:${PORT}`);
});
