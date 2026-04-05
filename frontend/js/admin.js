const API_URL = 'http://localhost:5000/api';
let currentToken = localStorage.getItem('sumit_token') || null;
let currentUser = JSON.parse(localStorage.getItem('sumit_user')) || null;
let adminProducts = [];

// DOM Elements
const showAddFormBtn = document.getElementById('showAddFormBtn');
const productFormContainer = document.getElementById('productFormContainer');
const productForm = document.getElementById('productForm');
const cancelBtn = document.getElementById('cancelBtn');
const adminProductsTable = document.getElementById('adminProductsTable');
const formTitle = document.getElementById('formTitle');

if(!currentUser || currentUser.role !== 'admin') {
    alert('Access Denied. Admins only.');
    window.location.href = 'index.html';
}

async function fetchAdminProducts() {
    try {
        const res = await fetch(`${API_URL}/products`);
        if(res.ok) {
            adminProducts = await res.json();
            renderTable();
        }
    } catch(err) {
        console.error(err);
    }
}

function renderTable() {
    if(!adminProductsTable) return;
    adminProductsTable.innerHTML = '';
    adminProducts.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><img src="${p.image || 'https://via.placeholder.com/50'}" width="50" style="object-fit:cover; border-radius:4px;"></td>
            <td>${p.name}</td>
            <td>₹${p.price.toFixed(2)}</td>
            <td>
                <button class="action-btn edit" onclick="editProduct('${p._id}')">Edit</button>
                <button class="action-btn delete" onclick="deleteProduct('${p._id}')">Delete</button>
            </td>
        `;
        adminProductsTable.appendChild(tr);
    });
}

window.editProduct = function(id) {
    const p = adminProducts.find(item => item._id === id);
    if(!p) return;
    
    document.getElementById('editProductId').value = p._id;
    document.getElementById('pName').value = p.name || '';
    document.getElementById('pDesc').value = p.description || '';
    document.getElementById('pPrice').value = p.price || 0;
    document.getElementById('pImage').value = p.image || '';
    document.getElementById('pRating').value = p.rating || 4.5;
    document.getElementById('pDiscount').value = p.discount || '';
    document.getElementById('pFreeGift').checked = p.free_gift || false;
    
    formTitle.textContent = 'Edit Product';
    productFormContainer.style.display = 'block';
};

window.deleteProduct = async function(id) {
    if(!confirm("Are you sure you want to delete this product?")) return;
    try {
        const res = await fetch(`${API_URL}/products/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        if(res.ok) {
            fetchAdminProducts();
        } else {
            alert('Error deleting product');
        }
    } catch(err) {
        console.error(err);
    }
};

if(showAddFormBtn) {
    showAddFormBtn.addEventListener('click', () => {
        productForm.reset();
        document.getElementById('editProductId').value = '';
        formTitle.textContent = 'Add Product';
        productFormContainer.style.display = 'block';
    });
}

if(cancelBtn) {
    cancelBtn.addEventListener('click', () => {
        productFormContainer.style.display = 'none';
    });
}

if(productForm) {
    productForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('editProductId').value;
        
        const payload = {
            name: document.getElementById('pName').value,
            description: document.getElementById('pDesc').value,
            price: parseFloat(document.getElementById('pPrice').value),
            image: document.getElementById('pImage').value,
            rating: parseFloat(document.getElementById('pRating').value),
            discount: document.getElementById('pDiscount').value,
            free_gift: document.getElementById('pFreeGift').checked
        };
        
        try {
            let res;
            if(id) {
                // Update
                res = await fetch(`${API_URL}/products/${id}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${currentToken}`
                    },
                    body: JSON.stringify(payload)
                });
            } else {
                // Create
                res = await fetch(`${API_URL}/products`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${currentToken}`
                    },
                    body: JSON.stringify(payload)
                });
            }
            
            if(res.ok) {
                productFormContainer.style.display = 'none';
                fetchAdminProducts();
            } else {
                alert('Operation failed');
            }
        } catch(err) {
            console.error(err);
            alert('Server error.');
        }
    });
}

// Initial fetch
fetchAdminProducts();
