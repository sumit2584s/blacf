import os
import datetime
from functools import wraps
from flask import Flask, request, jsonify
from flask_pymongo import PyMongo
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from dotenv import load_dotenv
import jwt
import razorpay
from bson.objectid import ObjectId

load_dotenv()

app = Flask(__name__)
CORS(app) # Allow cross-origin requests from frontend

# Configuration
app.config["MONGO_URI"] = os.getenv("MONGO_URI", "mongodb://localhost:27017/sumit_life")
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET", "super_secret_jwt_key")
RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "dummy_key")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "dummy_secret")

# Extensions
mongo = PyMongo(app)
bcrypt = Bcrypt(app)
razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)) if RAZORPAY_KEY_ID != "dummy_key" else None

# Helper to serialize ObjectId
def serialize_doc(doc):
    if doc and '_id' in doc:
        doc['_id'] = str(doc['_id'])
    return doc

# Auth Decorator
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get("Authorization")
        if not token:
            return jsonify({"message": "Token is missing!"}), 401
        try:
            token = token.split(" ")[1] # Bearer Token
            data = jwt.decode(token, app.config["JWT_SECRET_KEY"], algorithms=["HS256"])
            current_user = mongo.db.users.find_one({"username": data["username"]})
            if not current_user:
                 return jsonify({"message": "Invalid token!"}), 401
        except Exception as e:
            return jsonify({"message": "Token is invalid!", "error": str(e)}), 401
        return f(current_user, *args, **kwargs)
    return decorated

@app.route('/api/login', methods=['POST'])
def login():
    """Handles both login and auto-signup as requested"""
    data = request.get_json()
    if not data or not data.get('username') or not data.get('password'):
        return jsonify({"message": "Could not verify"}), 400

    users = mongo.db.users
    user = users.find_one({'username': data['username']})

    if not user:
        # Auto-signup
        hashed_password = bcrypt.generate_password_hash(data['password']).decode('utf-8')
        new_user = {'username': data['username'], 'password': hashed_password, 'role': 'user'}
        result = users.insert_one(new_user)
        user = users.find_one({'_id': result.inserted_id})
    
    if bcrypt.check_password_hash(user['password'], data['password']):
        token = jwt.encode(
            {'username': user['username'], 'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=24)},
            app.config['JWT_SECRET_KEY'],
            algorithm="HS256"
        )
        return jsonify({
            "token": token,
            "username": user['username'],
            "role": user.get('role', 'user')
        })

    return jsonify({"message": "Invalid credentials"}), 401

@app.route('/api/products', methods=['GET'])
def get_products():
    products = mongo.db.products.find()
    result = [serialize_doc(p) for p in products]
    return jsonify(result), 200

@app.route('/api/products', methods=['POST'])
@token_required
def add_product(current_user):
    data = request.get_json()
    if not data:
        return jsonify({"message": "No data provided"}), 400
    
    new_product = {
        'name': data.get('name'),
        'description': data.get('description'),
        'price': float(data.get('price', 0)),
        'image': data.get('image'),
        'rating': data.get('rating', 4.5),
        'discount': data.get('discount', ''),
        'free_gift': data.get('free_gift', False)
    }
    result = mongo.db.products.insert_one(new_product)
    new_product['_id'] = str(result.inserted_id)
    return jsonify(new_product), 201

@app.route('/api/products/<product_id>', methods=['PUT', 'DELETE'])
@token_required
def modify_product(current_user, product_id):
    if request.method == 'PUT':
        data = request.get_json()
        # Remove _id if it's in data
        data.pop('_id', None)
        mongo.db.products.update_one({'_id': ObjectId(product_id)}, {'$set': data})
        updated = mongo.db.products.find_one({'_id': ObjectId(product_id)})
        return jsonify(serialize_doc(updated)), 200
        
    elif request.method == 'DELETE':
        mongo.db.products.delete_one({'_id': ObjectId(product_id)})
        return jsonify({"message": "Product deleted successfully"}), 200

@app.route('/api/payment/create', methods=['POST'])
@token_required
def create_payment(current_user):
    data = request.get_json()
    amount = data.get('amount')
    if not amount:
        return jsonify({"message": "Amount is required"}), 400
        
    if razorpay_client:
        try:
            payment = razorpay_client.order.create({
                "amount": int(amount * 100), # Amount in paise
                "currency": "INR",
                "payment_capture": "1"
            })
            return jsonify(payment), 200
        except Exception as e:
            return jsonify({"message": str(e)}), 500
    else:
        # Mock payment order for testing without keys
        return jsonify({
            "id": "order_mock_" + str(datetime.datetime.now().timestamp()),
            "amount": int(amount * 100),
            "currency": "INR",
            "mock": True
        }), 200

@app.route('/api/order', methods=['POST'])
@token_required
def save_order(current_user):
    data = request.get_json()
    items = data.get('items', [])
    total_amount = data.get('total_amount')
    payment_id = data.get('payment_id') # From razorpay or mock
    
    order = {
        'user_id': str(current_user['_id']),
        'items': items,
        'total_amount': total_amount,
        'payment_id': payment_id,
        'status': 'Pending',
        'created_at': datetime.datetime.utcnow()
    }
    
    result = mongo.db.orders.insert_one(order)
    order['_id'] = str(result.inserted_id)
    return jsonify(order), 201

@app.route('/api/orders', methods=['GET'])
@token_required
def get_user_orders(current_user):
    orders = mongo.db.orders.find({'user_id': str(current_user['_id'])}).sort('created_at', -1)
    result = [serialize_doc(o) for o in orders]
    return jsonify(result), 200

@app.route('/api/config', methods=['GET'])
def get_config():
    return jsonify({
        "razorpay_key_id": RAZORPAY_KEY_ID
    }), 200

if __name__ == '__main__':
    app.run(debug=True, port=5000)
