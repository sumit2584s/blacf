Build a full-stack e-commerce web application named "Sumit Life".

Frontend:
- Create a modern Amazon-style UI
- Include product cards with:
  - Image
  - Name
  - Price
  - Rating (4.8 ⭐ style)
  - Discount badge (e.g. 20% OFF)
  - “Free Gift” tag
- Add search bar and filters
- Add hover zoom effect on product images
- Add cart sidebar (right side)
- Add quantity (+ / - buttons)
- Add coupon discount system
- Add image slider/banner at top
- Mobile responsive design

User Features:
- Login / Signup system (username + password)
- Auto signup if user not exists
- Save user session (localStorage or token)
- Add to cart and remove items
- Checkout button

Backend (Python Flask):
- Create API endpoints:
  - /login (login + signup)
  - /order (save order)
  - /orders/<user> (get user orders)
- Connect MongoDB database
- Store users and orders

Payment:
- Integrate Razorpay payment gateway
- Create order from backend
- Verify payment before saving order

Admin Panel:
- Add dashboard to:
  - Add product
  - Edit product
  - Delete product

Security:
- Use bcrypt for password hashing
- Use JWT for authentication

Extras:
- Order tracking system (Pending, Shipped, Delivered)
- Clean UI like real e-commerce site
- Separate frontend and backend files
- Provide full working code

Tech Stack:
- Frontend: HTML, CSS, JavaScript
- Backend: Python Flask
- Database: MongoDB

Goal:
Make it production-level, clean, modern, and fully functional like a real online store.