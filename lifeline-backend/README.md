# LifeLine Backend API

Node.js · Express.js · MongoDB · Mongoose

---

## 📁 Folder Architecture

```
lifeline-backend/
│
├── src/
│   ├── server.js                  ← Express app entry point
│   │
│   ├── config/
│   │   ├── db.js                  ← MongoDB connection (Mongoose)
│   │   └── email.js               ← Nodemailer transporter + HTML email templates
│   │
│   ├── models/
│   │   ├── User.js                ← User schema (bcrypt, JWT, password reset)
│   │   ├── BloodBank.js           ← Blood bank schema (text index, virtual stock)
│   │   ├── BloodStock.js          ← Blood stock schema (auto status calc)
│   │   ├── Camp.js                ← Donation camp schema (registered users)
│   │   ├── Notification.js        ← In-app notification schema
│   │   ├── Message.js             ← Contact message schema
│   │   └── Feedback.js            ← User feedback schema
│   │
│   ├── controllers/
│   │   ├── authController.js      ← register, login, logout, me, updateProfile, changePassword, forgotPassword, resetPassword
│   │   ├── bloodBankController.js ← CRUD + auto-stock creation + user notifications
│   │   ├── bloodStockController.js← CRUD + low-stock alerts
│   │   ├── campController.js      ← CRUD + register for camp + email confirmation
│   │   ├── feedbackController.js  ← submit, list (public/admin), delete
│   │   ├── messageController.js   ← user send + admin inbox + mark read
│   │   ├── notificationController.js ← user notifs + admin broadcast
│   │   └── adminController.js     ← dashboard stats + user management
│   │
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── bloodBankRoutes.js
│   │   ├── bloodStockRoutes.js
│   │   ├── campRoutes.js
│   │   ├── feedbackRoutes.js
│   │   ├── messageRoutes.js
│   │   ├── notificationRoutes.js
│   │   └── adminRoutes.js
│   │
│   ├── middleware/
│   │   ├── auth.js                ← protect (JWT verify) + authorize (role check)
│   │   ├── errorHandler.js        ← global error handler (Mongoose, JWT, 11000)
│   │   └── validate.js            ← express-validator error collector
│   │
│   └── utils/
│       ├── logger.js              ← Winston logger (console + file)
│       ├── apiResponse.js         ← success / error / paginated helpers
│       └── seeder.js              ← seed / destroy database
│
├── logs/                          ← Winston log files (gitignored)
├── .env.example                   ← environment variable template
├── .gitignore
└── package.json
```

---

## 🚀 Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Set up environment
```bash
cp .env.example .env
# Edit .env — set MONGO_URI, JWT_SECRET, SMTP settings
```

### 3. Seed the database
```bash
npm run seed
# Destroys existing data and seeds: admin user, 6 banks, stock, 6 camps
```

### 4. Start the server
```bash
# Development (with nodemon)
npm run dev

# Production
npm start
```

Server runs at: `http://localhost:5000`

---

## 🔑 Default Admin Account
| Field    | Value               |
|----------|---------------------|
| Email    | admin@lifeline.lk   |
| Password | Admin@2025          |
| Role     | admin               |

---

## 📡 API Reference

### Base URL
```
http://localhost:5000/api
```

### Authentication
All protected routes require a JWT in the header:
```
Authorization: Bearer <token>
```
The token is returned on login/register.

---

### Auth Routes — `/api/auth`

| Method | Endpoint                       | Access  | Description              |
|--------|-------------------------------|---------|--------------------------|
| POST   | `/register`                   | Public  | Create account           |
| POST   | `/login`                      | Public  | Sign in, get JWT         |
| POST   | `/logout`                     | Private | Clear cookie             |
| GET    | `/me`                         | Private | Get own profile          |
| PUT    | `/update-profile`             | Private | Update name/address etc  |
| PUT    | `/change-password`            | Private | Change password          |
| POST   | `/forgot-password`            | Public  | Send reset email         |
| PUT    | `/reset-password/:token`      | Public  | Reset with token         |

**Register body:**
```json
{
  "fullName": "Kasun Perera",
  "email": "kasun@example.com",
  "password": "MyPass@123",
  "dob": "1995-06-15",
  "address": "45 Galle Road, Colombo 3",
  "district": "Colombo",
  "bloodType": "O+"
}
```

**Login body:**
```json
{ "email": "kasun@example.com", "password": "MyPass@123" }
```

---

### Blood Banks — `/api/blood-banks`

| Method | Endpoint   | Access       | Description                              |
|--------|------------|--------------|------------------------------------------|
| GET    | `/`        | Private      | List all (filter: province, district, type, capacity, search) |
| GET    | `/:id`     | Private      | Get single bank with stock               |
| POST   | `/`        | Admin        | Create bank + optional initialStock[]    |
| PUT    | `/:id`     | Admin        | Update bank details                      |
| DELETE | `/:id`     | Admin        | Soft-delete bank + hard-delete stock     |

**Create body:**
```json
{
  "name": "Colombo General Hospital",
  "address": "Regent Street, Colombo 8",
  "phone": "011-269-1111",
  "email": "blood@colombogen.lk",
  "district": "Colombo",
  "province": "Western Province",
  "type": "Government",
  "distance": "5.2 km",
  "hours": "24/7",
  "capacity": "High",
  "initialStock": [
    { "type": "O+",  "component": "Whole Blood", "units": 80,  "maxUnits": 200 },
    { "type": "A+",  "component": "Platelets",   "units": 45,  "maxUnits": 100 },
    { "type": "B-",  "component": "Plasma",       "units": 12,  "maxUnits": 60  }
  ]
}
```

**Query params:** `?province=Western+Province&district=Colombo&type=Government&capacity=High&search=national&page=1&limit=20`

---

### Blood Stock — `/api/blood-stock`

| Method | Endpoint   | Access  | Description                         |
|--------|------------|---------|-------------------------------------|
| GET    | `/`        | Private | List (filter: province, district, type, component, status, bankId) |
| GET    | `/:id`     | Private | Get single entry                    |
| POST   | `/`        | Admin   | Create/upsert entry                 |
| PUT    | `/:id`     | Admin   | Update units (auto-recalculates status, sends low-stock alert) |
| DELETE | `/:id`     | Admin   | Delete entry                        |

**Update body:**
```json
{ "units": 25, "maxUnits": 200 }
```

---

### Camps — `/api/camps`

| Method | Endpoint            | Access  | Description                      |
|--------|---------------------|---------|----------------------------------|
| GET    | `/`                 | Private | List (filter: province, district, date, status, upcoming=true) |
| GET    | `/:id`              | Private | Get single camp                  |
| POST   | `/`                 | Admin   | Create camp                      |
| PUT    | `/:id`              | Admin   | Update camp                      |
| DELETE | `/:id`              | Admin   | Delete + notify all users        |
| POST   | `/:id/register`     | User    | Register for camp (sends email)  |

**Create body:**
```json
{
  "name": "Colombo City Blood Drive",
  "date": "2026-05-10",
  "time": "8:00 AM – 4:00 PM",
  "address": "Town Hall, Colombo 7",
  "district": "Colombo",
  "province": "Western Province",
  "contact": "011-269-4500",
  "organizer": "National Blood Centre",
  "capacity": 200
}
```

---

### Feedback — `/api/feedback`

| Method | Endpoint   | Access  | Description                |
|--------|------------|---------|----------------------------|
| GET    | `/public`  | Private | Public list (no emails)    |
| GET    | `/`        | Admin   | Full list with emails      |
| POST   | `/`        | User    | Submit feedback            |
| DELETE | `/:id`     | Admin   | Delete entry               |

**Submit body:**
```json
{
  "rating": 5,
  "category": "Blood Donation Experience",
  "message": "Very smooth process. Highly recommend!"
}
```

---

### Messages — `/api/messages`

| Method | Endpoint                         | Access               | Description |
|--------|----------------------------------|----------------------|-------------|
| POST   | `/`                              | User                 | Create a conversation; legacy response shape |
| POST   | `/conversations`                 | User                 | Create a conversation and return `{ conversation, message }` |
| GET    | `/`                              | Admin                | Legacy message inbox |
| GET    | `/conversations`                 | User / Admin         | User's own conversations or all conversations for admins |
| GET    | `/conversations/unread-count`    | User / Admin         | Count received unread messages |
| GET    | `/unread-count`                  | User / Admin         | Alias for unread message count |
| GET    | `/conversations/:id`             | Owner / Admin        | Get conversation details |
| GET    | `/conversations/:id/messages`    | Owner / Admin        | Get chronological message history |
| POST   | `/conversations/:id/messages`    | Owner / Admin        | Send a message or admin reply |
| PATCH  | `/conversations/:id/status`      | Admin                | Set status to `open` or `closed` |
| PUT    | `/conversations/:id/read`        | Owner / Admin        | Mark received messages and linked notifications read |
| PATCH  | `/conversations/:id/read`        | Owner / Admin        | Read-status compatibility alias |
| PUT    | `/:id/read`                      | Admin                | Legacy single-message read endpoint |
| PATCH  | `/:id/read`                      | Admin                | Read-status compatibility alias |
| DELETE | `/:id`                           | Admin                | Legacy message delete endpoint |

New messages require a non-empty `body` of at most 5,000 characters. Initial conversations require a non-empty `subject` of at most 200 characters. Send an `Idempotency-Key` header (1–128 safe characters) when retrying a create or send request; replaying the same key and payload returns the existing message instead of creating another message or notification. The legacy payload remains supported:

```json
{
  "subject": "Question about camp registration",
  "body": "I tried to register for the Kandy camp but got an error..."
}
```

For conversation creation, `POST /conversations` returns:

```json
{
  "conversation": { "id": "...", "userId": "...", "subject": "...", "status": "open" },
  "message": { "id": "...", "conversationId": "...", "body": "...", "read": false }
}
```

Closing a conversation preserves its history. A new message from either side reopens it. User access is restricted to conversations owned by the authenticated user; admins can access all conversations.

The legacy-message migration is separate and is **not run automatically**. It defaults to a read-only dry run; `--execute` is required to write:

```bash
node src/utils/migrateMessages.js
node src/utils/migrateMessages.js --dry-run
node src/utils/migrateMessages.js --execute
```

---

### Notifications — `/api/notifications`

| Method | Endpoint         | Access  | Description                     |
|--------|------------------|---------|---------------------------------|
| GET    | `/`              | Private | Get own notifications + unreadCount |
| PUT    | `/read-all`      | Private | Mark all as read                |
| PUT    | `/:id/read`      | Private | Mark one as read                |
| DELETE | `/:id`           | Private | Delete notification             |
| POST   | `/broadcast`     | Admin   | Send to all users               |

**Broadcast body:**
```json
{
  "subject": "System Maintenance",
  "message": "LifeLine will be down for maintenance on Sunday 2am–4am."
}
```

---

### Admin — `/api/admin`

| Method | Endpoint          | Access | Description                |
|--------|-------------------|--------|----------------------------|
| GET    | `/dashboard`      | Admin  | Full stats (users, banks, camps, stock, messages) |
| GET    | `/users`          | Admin  | All users (filter: role, district, bloodType, search) |
| GET    | `/users/:id`      | Admin  | Single user with camps     |
| PUT    | `/users/:id`      | Admin  | Update role/status         |
| DELETE | `/users/:id`      | Admin  | Deactivate user            |

---

## 🏗 Response Format

All responses follow this structure:

**Success:**
```json
{
  "success": true,
  "message": "Blood banks fetched",
  "data": [...],
  "pagination": { "total": 6, "page": 1, "limit": 20, "pages": 1 },
  "timestamp": "2026-04-23T08:00:00.000Z"
}
```

**Error:**
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "msg": "Valid email is required" }
  ],
  "timestamp": "2026-04-23T08:00:00.000Z"
}
```

---

## 🔒 Security Features

- **Helmet** — secure HTTP headers
- **CORS** — restricted to CLIENT_URL
- **Rate limiting** — 100 req/15min globally, 10 req/15min on auth routes
- **bcryptjs** — passwords hashed with salt rounds 12
- **JWT** — httpOnly cookie + Authorization header
- **express-mongo-sanitize** — NoSQL injection prevention
- **express-validator** — input validation on all write routes
- **Compression** — gzip response compression

---

## 📧 Email System

In **development**, Nodemailer automatically creates an Ethereal test account. All sent emails are logged to console with a preview URL — no real emails are sent.

In **production**, set real SMTP credentials in `.env`.

**Templates available:**
- `welcome` — account creation confirmation
- `campRegistration` — camp registration confirmation
- `notification` — generic admin broadcast
- `feedbackConfirm` — feedback submission receipt
- `messageConfirm` — contact message receipt
- `passwordReset` — password reset link

---

## 🌱 Seed Commands

```bash
npm run seed           # Import seed data (clears existing)
npm run seed:destroy   # Clear all data
```
