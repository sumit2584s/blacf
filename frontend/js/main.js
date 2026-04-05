const API_URL = 'http://localhost:5000/api';

// State
let products = [];
let cart = JSON.parse(localStorage.getItem('sumit_cart')) || [];
let currentUser = JSON.parse(localStorage.getItem('sumit_user')) || null;
let currentToken = localStorage.getItem('sumit_token') || null;
let appliedDiscount = 0;
let razorpayKeyId = 'YOUR_RAZORPAY_KEY_ID_HERE';

// DOM Elements
const productsGrid = document.getElementById('productsGrid');
const cartCount = document.querySelector('.cart-count');
const openCartBtn = document.getElementById('openCartBtn');
const closeCartBtn = document.getElementById('closeCartBtn');
const cartSidebar = document.getElementById('cartSidebar');
const overlay = document.getElementById('overlay');
const cartItemsContainer = document.getElementById('cartItems');
const cartTotalValue = document.getElementById('cartTotalValue');
const checkoutBtn = document.getElementById('checkoutBtn');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');

const authBtn = document.getElementById('authBtn');
const authGreeting = document.getElementById('authGreeting');
const authModal = document.getElementById('authModal');
const closeAuthBtn = document.getElementById('closeAuthBtn');
const authForm = document.getElementById('authForm');
const ordersBtn = document.getElementById('ordersBtn');
const adminBtn = document.getElementById('adminBtn');

// Initialize
async function init() {
    updateAuthUI();
    updateCartCount();
    try {
        const configRes = await fetch(`${API_URL}/config`);
        if (configRes.ok) {
            const configData = await configRes.json();
            razorpayKeyId = configData.razorpay_key_id;
        }
    } catch(err) {
        console.error("Config fetch error:", err);
    }
    
    if(productsGrid) {
        await fetchProducts();
        renderProducts(products);
    }
}

// Fetch Products from Backend
async function fetchProducts() {
    try {
        const response = await fetch(`${API_URL}/products`);
        if(response.ok) {
            products = await response.json();
            // Fallback if db is empty
            if(products.length === 0) {
                products = getDummyProducts();
            }
        } else {
            products = getDummyProducts();
        }
    } catch(err) {
        console.error("Error fetching products:", err);
        products = getDummyProducts();
    }
}

// Render Products
function renderProducts(productsToRender) {
    if(!productsGrid) return;
    productsGrid.innerHTML = '';
    
    if(productsToRender.length === 0) {
        productsGrid.innerHTML = '<p>No products found.</p>';
        return;
    }

    productsToRender.forEach(product => {
        const hasDiscount = product.discount && product.discount.length > 0;
        const hasGift = product.free_gift;
        
        const card = document.createElement('div');
        card.className = 'product-card';
        card.innerHTML = `
            ${hasDiscount ? `<div class="badge discount">${product.discount}</div>` : ''}
            ${hasGift ? `<div class="badge gift">Free Gift</div>` : ''}
            <div class="product-image-container">
                <img src="${product.image || 'https://via.placeholder.com/200'}" alt="${product.name}" class="product-image">
            </div>
            <div class="product-title">${product.name}</div>
            <div class="product-rating">${product.rating} ⭐</div>
            <div class="product-price">₹${product.price.toFixed(2)}</div>
            <button class="add-to-cart-btn" onclick="addToCart('${product._id || product.id}')">Add to Cart</button>
        `;
        productsGrid.appendChild(card);
    });
}

// Search Functionality
if (searchBtn) {
    searchBtn.addEventListener('click', () => {
        if(!searchInput) return;
        const query = searchInput.value.toLowerCase();
        const filtered = products.filter(p => p.name.toLowerCase().includes(query) || (p.description && p.description.toLowerCase().includes(query)));
        renderProducts(filtered);
    });
}

// Cart Functionality
window.addToCart = function(productId) {
    const product = products.find(p => (p._id || p.id) === productId);
    if(!product) return;
    
    const existing = cart.find(item => (item._id || item.id) === productId);
    if(existing) {
        existing.quantity += 1;
    } else {
        cart.push({...product, quantity: 1});
    }
    
    saveCart();
    openCart();
}

function updateCartCount() {
    if(cartCount) {
        cartCount.textContent = cart.reduce((total, item) => total + item.quantity, 0);
    }
}

function saveCart() {
    localStorage.setItem('sumit_cart', JSON.stringify(cart));
    updateCartCount();
    renderCart();
}

function openCart() {
    if(cartSidebar) cartSidebar.classList.add('active');
    if(overlay) overlay.classList.add('active');
    renderCart();
}

function closeCart() {
    if(cartSidebar) cartSidebar.classList.remove('active');
    if(overlay) overlay.classList.remove('active');
}

if(openCartBtn) openCartBtn.addEventListener('click', openCart);
if(closeCartBtn) closeCartBtn.addEventListener('click', closeCart);
if(overlay) overlay.addEventListener('click', () => {
    closeCart();
    closeAuth();
});

function renderCart() {
    if(!cartItemsContainer) return;
    cartItemsContainer.innerHTML = '';
    
    let total = 0;
    cart.forEach(item => {
        total += item.price * item.quantity;
        const div = document.createElement('div');
        div.className = 'cart-item';
        div.innerHTML = `
            <img src="${item.image || 'https://via.placeholder.com/80'}" alt="${item.name}">
            <div class="cart-item-details">
                <div class="cart-item-title">${item.name}</div>
                <div class="cart-item-price">₹${item.price.toFixed(2)}</div>
                <div class="qty-controls">
                    <button class="qty-btn" onclick="updateQty('${item._id || item.id}', -1)">-</button>
                    <span>${item.quantity}</span>
                    <button class="qty-btn" onclick="updateQty('${item._id || item.id}', 1)">+</button>
                </div>
            </div>
        `;
        cartItemsContainer.appendChild(div);
    });
    
    if(cart.length === 0) {
        cartItemsContainer.innerHTML = '<p>Your cart is empty.</p>';
    }
    
    let finalTotal = total * (1 - appliedDiscount);
    if(cartTotalValue) {
        cartTotalValue.textContent = `₹${finalTotal.toFixed(2)}`;
    }
}

window.updateQty = function(id, change) {
    const item = cart.find(i => (i._id || i.id) === id);
    if(item) {
        item.quantity += change;
        if(item.quantity <= 0) {
            cart = cart.filter(i => (i._id || i.id) !== id);
        }
        saveCart();
    }
};

// Coupon System
const applyCouponBtn = document.getElementById('applyCouponBtn');
const couponInput = document.getElementById('couponInput');
const discountMsg = document.getElementById('discountMsg');

if(applyCouponBtn) {
    applyCouponBtn.addEventListener('click', () => {
        const code = couponInput.value.toUpperCase();
        if(code === 'SAVE20') {
            appliedDiscount = 0.20;
            if(discountMsg){
                discountMsg.textContent = "20% Discount Applied!";
                discountMsg.style.display = "block";
                discountMsg.style.color = "green";
            }
        } else {
            appliedDiscount = 0;
            if(discountMsg){
                discountMsg.textContent = "Invalid Coupon.";
                discountMsg.style.color = "red";
                discountMsg.style.display = "block";
                setTimeout(() => { discountMsg.style.display = "none"; }, 3000);
            }
        }
        renderCart();
    });
}

// Authentication
function openAuth() {
    if(currentUser) {
        // Logout feature
        if(confirm("Do you want to log out?")) {
            localStorage.removeItem('sumit_user');
            localStorage.removeItem('sumit_token');
            currentUser = null;
            currentToken = null;
            updateAuthUI();
        }
        return;
    }
    if(authModal) authModal.classList.add('active');
    if(overlay) overlay.classList.add('active');
}

function closeAuth() {
    if(authModal) authModal.classList.remove('active');
    if(overlay) overlay.classList.remove('active');
}

if(authBtn) authBtn.addEventListener('click', openAuth);
if(closeAuthBtn) closeAuthBtn.addEventListener('click', closeAuth);

if(authForm) {
    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        
        try {
            const res = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();
            
            if(res.ok) {
                currentUser = { username: data.username, role: data.role };
                currentToken = data.token;
                localStorage.setItem('sumit_user', JSON.stringify(currentUser));
                localStorage.setItem('sumit_token', currentToken);
                updateAuthUI();
                closeAuth();
                alert(`Welcome, ${data.username}!`);
                if(window.location.pathname.includes('admin.html') && data.role !== 'admin') {
                   window.location.href = 'index.html'; // redirect non-admins
                }
            } else {
                alert(data.message || 'Authentication failed');
            }
        } catch(err) {
            console.error("Auth error", err);
            alert("Error connecting to server.");
        }
    });
}

function updateAuthUI() {
    if(currentUser) {
        if(authGreeting) authGreeting.textContent = `Hello, ${currentUser.username}`;
        if(ordersBtn) ordersBtn.style.display = 'flex';
        // Check for admin
        if(currentUser.role === 'admin' && adminBtn) {
            adminBtn.style.display = 'flex';
        } else if(adminBtn) {
            adminBtn.style.display = 'none';
        }
    } else {
        if(authGreeting) authGreeting.textContent = 'Hello, Sign in';
        if(ordersBtn) ordersBtn.style.display = 'none';
        if(adminBtn) adminBtn.style.display = 'none';
    }
}

// Checkout with Razorpay
if(checkoutBtn) {
    checkoutBtn.addEventListener('click', async () => {
        if(!currentUser) {
            alert("Please sign in to checkout");
            openAuth();
            return;
        }
        if(cart.length === 0) {
            alert("Your cart is empty");
            return;
        }
        
        let total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        let finalTotal = total * (1 - appliedDiscount);

        try {
            // Create payment order
            const res = await fetch(`${API_URL}/payment/create`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${currentToken}`
                },
                body: JSON.stringify({ amount: finalTotal })
            });

            const order = await res.json();
            
            if(order.mock) {
                // Testing without keys flow
                saveOrderToBackend(order.id, finalTotal);
            } else {
                // Real Razorpay Flow
                var options = {
                    "key": razorpayKeyId, // Dynamic key fetched from backend
                    "amount": order.amount,
                    "currency": "INR",
                    "name": "Sumit Life",
                    "description": "Purchase transaction",
                    "order_id": order.id,
                    "handler": function (response){
                        saveOrderToBackend(response.razorpay_payment_id, finalTotal);
                    },
                    "theme": { "color": "#ff9900" }
                };
                var rzp1 = new Razorpay(options);
                rzp1.open();
            }

        } catch(err) {
            console.error(err);
            alert("Error initiating checkout.");
        }
    });
}

async function saveOrderToBackend(paymentId, finalTotal) {
    try {
        const res = await fetch(`${API_URL}/order`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({
                items: cart,
                total_amount: finalTotal,
                payment_id: paymentId
            })
        });
        
        if(res.ok) {
            alert("Order placed successfully!");
            cart = [];
            appliedDiscount = 0;
            saveCart();
            closeCart();
            window.location.href = "order-tracking.html";
        } else {
            alert("Order could not be saved.");
        }
    } catch(err) {
        console.error(err);
    }
}

// Dummy products if backend is not available
function getDummyProducts() {
    return [
        {
            id: '1', name: 'Wireless Noise Cancelling Headphones', description: 'Premium sound quality.',
            price: 12999, rating: 4.8, discount: '20% OFF', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80', free_gift: false
        },
        {
            id: '2', name: 'Smart Fitness Watch Series X', description: 'Track your health and fitness.',
            price: 4999, rating: 4.5, discount: '15% OFF', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80', free_gift: true
        },
        {
            id: '3', name: 'Professional DSLR Camera', description: 'Capture moments beautifully.',
            price: 55000, rating: 4.9, discount: '', image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=500&q=80', free_gift: false
        },
        {
            id: '4', name: 'Gaming Laptop Pro 15"', description: 'High performance gaming.',
            price: 85999, rating: 4.7, discount: '10% OFF', image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=500&q=80', free_gift: true
        }
    ];
}

window.onload = init;
