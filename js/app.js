// ============================================================
// Mettur MeatBox — Storefront API Integration (app.js)
// ============================================================

const SHOP_WHATSAPP = '919345989176'; // Your WhatsApp number
let allProducts = [];
let cart = JSON.parse(localStorage.getItem('kc_cart') || '[]');
let currentUser = null;
let capturedCoords = { lat: null, lng: null };

// 1. INITIALIZE ON PAGE LOAD
window.addEventListener('DOMContentLoaded', async () => {
  await checkSession();
  await fetchProducts();
  updateCartUI();
});

async function checkSession() {
  if (!getToken()) return;
  try {
    const data = await apiFetch('/auth/me');
    currentUser = data.user;
    updateAuthUI();
  } catch {
    clearToken();
    currentUser = null;
  }
}

function updateAuthUI() {
  const userLabel = document.getElementById('userNavLabel');
  if (!userLabel) return;
  if (currentUser) {
    userLabel.innerText = `${currentUser.name} (${currentUser.phone})`;
  } else {
    userLabel.innerText = 'Login / OTP';
  }
}

// 2. FETCH & RENDER PRODUCTS FROM POSTGRESQL
async function fetchProducts(category = 'all', search = '') {
  try {
    const params = new URLSearchParams();
    if (category && category !== 'all') params.append('category', category);
    if (search.trim()) params.append('search', search.trim());

    const query = params.toString() ? `?${params.toString()}` : '';
    const { products } = await apiFetch(`/products${query}`);
    allProducts = products;
    renderProducts(products);
  } catch (err) {
    console.error('Failed to load products:', err.message);
  }
}

function renderProducts(products) {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  if (!products.length) {
    grid.innerHTML = `<p class="col-span-full text-center text-sm text-slate-400 py-8">No products found.</p>`;
    return;
  }

  grid.innerHTML = products.map((p) => {
    const inCart = cart.find((item) => item.productId === p.id);
    const qty = inCart ? inCart.quantity : 0;

    return `
      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
        <img src="${p.imageUrl || 'https://via.placeholder.com/400x260'}"
             alt="${p.name}"
             class="w-full h-40 object-cover bg-slate-100" />
        <div class="p-3.5 flex-1 flex flex-col justify-between space-y-2">
          <div>
            <div class="flex items-start justify-between gap-2">
              <h3 class="font-bold text-sm text-slate-900 leading-snug">${p.name}</h3>
              ${p.isBestseller ? `<span class="text-[10px] font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full shrink-0">TOP</span>` : ''}
            </div>
            ${p.tamilName ? `<p class="text-[11px] text-slate-500 mt-0.5">${p.tamilName}</p>` : ''}
            <p class="text-[11px] text-slate-400 mt-1">${p.weight}${p.servings ? ' • ' + p.servings : ''}</p>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-100">
            <div>
              <span class="font-black text-base text-slate-900">₹${p.price}</span>
              ${p.originalPrice ? `<span class="text-xs text-slate-400 line-through ml-1">₹${p.originalPrice}</span>` : ''}
            </div>
            ${qty === 0
              ? `<button onclick="addToCart('${p.id}')" class="bg-[#D11243] hover:bg-[#A60830] text-white text-xs font-bold px-3.5 py-1.5 rounded-xl">ADD +</button>`
              : `<div class="flex items-center space-x-2 bg-slate-100 rounded-xl px-2 py-1">
                   <button onclick="changeQty('${p.id}', -1)" class="font-black text-[#D11243] px-1">-</button>
                   <span class="text-xs font-bold">${qty}</span>
                   <button onclick="changeQty('${p.id}', 1)" class="font-black text-[#D11243] px-1">+</button>
                 </div>`
            }
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// 3. CART MANAGEMENT
function addToCart(productId) {
  const prod = allProducts.find((p) => p.id === productId);
  if (!prod) return;
  const existing = cart.find((i) => i.productId === productId);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      productId: prod.id,
      name: prod.name,
      weight: prod.weight,
      price: prod.price,
      quantity: 1
    });
  }
  saveCart();
}

function changeQty(productId, delta) {
  const item = cart.find((i) => i.productId === productId);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) {
    cart = cart.filter((i) => i.productId !== productId);
  }
  saveCart();
}

function saveCart() {
  localStorage.setItem('kc_cart', JSON.stringify(cart));
  renderProducts(allProducts);
  updateCartUI();
}

function updateCartUI() {
  const countEl = document.getElementById('cartCount');
  const subtotalEl = document.getElementById('cartSubtotal');
  const totalCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  if (countEl) countEl.innerText = totalCount;
  if (subtotalEl) subtotalEl.innerText = `₹${subtotal}`;
}

// 4. MOBILE OTP AUTHENTICATION
async function requestOtp(phone) {
  const data = await apiFetch('/auth/send-otp', {
    method: 'POST',
    body: JSON.stringify({ phone })
  });
  // In local dev mode, backend returns devOtp so you can test without SMS credits
  if (data.devOtp) {
    alert(`DEV OTP for ${phone}: ${data.devOtp}`);
  }
  return data;
}

async function confirmOtp(phone, otp, name = '') {
  const data = await apiFetch('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, otp, name })
  });
  setToken(data.token);
  currentUser = data.user;
  updateAuthUI();
  return data;
}

// 5. LIVE GPS LOCATION CAPTURE
function captureLiveLocation(statusElId = 'gpsStatus') {
  const el = document.getElementById(statusElId);
  if (!navigator.geolocation) {
    if (el) el.innerText = 'Geolocation is not supported by your browser.';
    return;
  }
  if (el) el.innerText = 'Fetching GPS location...';

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      capturedCoords = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude
      };
      if (el) {
        el.innerText = `GPS Captured: ${capturedCoords.lat.toFixed(5)}, ${capturedCoords.lng.toFixed(5)}`;
      }
    },
    (err) => {
      if (el) el.innerText = `Location error: ${err.message}`;
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

// 6. PLACE ORDER & OPEN WHATSAPP RECEIPT
async function submitOrder({ house, floor, landmark, receiverPhone, slot, paymentMode, couponCode }) {
  if (!currentUser) {
    throw new Error('Please login with OTP before placing an order.');
  }
  if (!cart.length) {
    throw new Error('Your cart is empty.');
  }

  const payload = {
    address: {
      house,
      floor,
      landmark,
      receiverPhone,
      lat: capturedCoords.lat,
      lng: capturedCoords.lng
    },
    items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    slot: slot || 'Tomorrow 6 AM - 8 AM',
    paymentMode: paymentMode || 'COD',
    couponCode: couponCode || ''
  };

  const { order } = await apiFetch('/orders', {
    method: 'POST',
    body: JSON.stringify(payload)
  });

  // Clear cart after successful DB order
  cart = [];
  saveCart();

  // Build WhatsApp Receipt URL
  const mapsLink = (order.address.lat && order.address.lng)
    ? `https://maps.google.com/?q=${order.address.lat},${order.address.lng}`
    : 'Not shared';

  const itemsText = order.items
    .map((i) => `• ${i.product.name} (${i.product.weight}) x ${i.quantity} = ₹${i.lineTotal}`)
    .join('\n');

  const msg =
    `*New Order — Mettur MeatBox (#${order.orderNumber})*\n` +
    `Customer: ${currentUser.name} (${order.address.receiverPhone})\n` +
    `Slot: ${order.slot}\n` +
    `Payment: ${order.paymentMode}\n` +
    `Address: ${order.address.house}${order.address.landmark ? ', Near ' + order.address.landmark : ''}\n` +
    `Location: ${mapsLink}\n\n` +
    `*Items:*\n${itemsText}\n\n` +
    `*Total: ₹${order.totalAmount}*`;

  window.open(`https://wa.me/${SHOP_WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank');
  return order;
}

// 7. TRACK ORDER BY ORDER NUMBER
async function trackMyOrder(orderNumber) {
  const { order } = await apiFetch(`/orders/${encodeURIComponent(orderNumber)}/track`);
  return order;
}