# VoiceBank Node.js Backend (`node-backend`)

A lightweight, zero-framework Node.js HTTP backend for **VoiceBank** (People's Link), built with native `node:http`, `mysql2/promise`, and `bcryptjs`. It provides user authentication, account management, PIN-protected transfers, transaction history, voice/accessibility settings, and a Gemini-powered voice assistant endpoint.

---

## 1. Tech Stack & Dependencies

- **Runtime:** Node.js (ES Modules, `"type": "module"`)
- **HTTP Server:** Native `node:http` (`server.js`)
- **Database:** MySQL via `mysql2/promise` (`db.js`)
- **Password & PIN Hashing:** `bcryptjs` (`^2.4.3`)
- **Token Hashing:** `node:crypto` (SHA-256)
- **Voice AI:** Google Gemini API (`gemini-3.5-flash-lite`) via `fetch`

---

## 2. Project Structure

```text
node-backend/
├── db.js          # MySQL connection pool factory
├── server.js      # HTTP server, Bearer token auth middleware, and route table
├── handlers.js    # Route handlers, validation, PIN lockout, transfers, and voice service
├── test.js        # Node built-in test runner suite (`node --test test.js`)
└── package.json   # Scripts and dependencies
```

---

## 3. Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port the HTTP server listens on |
| `DB_HOST` | `localhost` | MySQL host |
| `DB_NAME` | `voicebank` | MySQL database name |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | `""` | MySQL password |
| `GEMINI_API_KEY` | *(fallback key)* | Google Gemini API key for `/voice_service` |

---

## 4. Database & Security Model

- **Connection Pool (`db.js`):** Configured with `utf8mb4` charset, `waitForConnections: true`, and `connectionLimit: 10`.
- **Sessions:** `POST /api/login` issues a Bearer token. `server.js` hashes incoming `Authorization: Bearer <token>` headers with SHA-256 and checks `sessions.token_hash` where `expires_at > NOW()`.
- **PIN Security (`verifyPinLogic`):**
  - 4-digit PINs (`^\d{4}$`) are hashed with `bcryptjs`.
  - Uses `FOR UPDATE` row locking during verification.
  - **Lockout:** 3 failed PIN attempts lock verification/transfers for **15 minutes**.
- **Monetary Precision:** Amounts are validated (`^(0|[1-9]\d{0,11})(\.\d{1,2})?$`) and converted to **kobo** (`toKobo`) for integer-safe calculations.

---

## 5. API Reference

### Public Routes

| Method | Path | Handler | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/register` | `register` | Register a new user account |
| `POST` | `/api/login` | `login` | Authenticate user and issue a Bearer session token |
| `POST` | `/voice_service` or `/voice_service.php` | `voiceService` | Gemini-powered banking voice assistant (supports tool calls: `check_balance`, `get_transaction_history`, `transfer_money`) |

### Authenticated Routes (`Authorization: Bearer <token>`)

| Method | Path | Handler | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/logout` | `logout` | Invalidate the current session token |
| `POST` | `/api/account` | `createAccount` | Create/link a bank account (10-digit account number) |
| `GET` | `/api/account` | `getAccounts` | List all accounts belonging to the authenticated user |
| `GET` | `/api/balance` | `getBalance` | Retrieve current account balance |
| `POST` | `/api/verify-pin` | `verifyPin` | Verify the 4-digit transaction PIN (with 3-attempt / 15-min lockout) |
| `POST` | `/api/transfer` | `transfer` | Execute a PIN-verified funds transfer |
| `GET` | `/api/transactions` | `getTransactions` | Fetch transaction history for the user |
| `GET` | `/api/settings` | `getSettings` | Retrieve user preferences (e.g., voice speed/volume) |
| `PUT` | `/api/settings` | `updateSettings` | Update user preferences |

---

## 6. Running & Testing

```bash
# Install dependencies
npm install

# Start the server (default port 3000)
npm start

# Run the test suite
npm test
```

<!-- Updated by clintonsochima -->

## 7. Endpoint Request & Response Examples

### `POST /api/register`
```json
// Request
{
  "username": "clinton",
  "email": "clinton@example.com",
  "phone": "08012345678",
  "pin": "1234"
}

// Response (201 Created)
{
  "status": "success",
  "message": "Registration successful."
}
```

### `POST /api/login`
```json
// Request
{
  "username": "clinton",
  "pin": "1234"
}

// Response (200 OK)
{
  "status": "success",
  "token": "<bearer_token>",
  "user": { "user_id": 1, "username": "clinton" }
}
```

### `POST /api/account` *(Authenticated)*
```json
// Request
{
  "bank_name": "Zenith Bank",
  "account_number": "0123456789",
  "account_name": "Clinton Sochima"
}

// Response (201 Created)
{
  "status": "success",
  "message": "Account linked successfully."
}
```

### `GET /api/balance` *(Authenticated)*
```json
// Response (200 OK)
{
  "status": "success",
  "balance": 50000
}
```

### `POST /api/transfer` *(Authenticated)*
```json
// Request
{
  "from_account": "0123456789",
  "to_account": "0987654321",
  "bank_name": "UBA",
  "amount": "2500.00",
  "pin": "1234"
}

// Response (200 OK)
{
  "status": "success",
  "message": "Transfer successful."
}
```

### `POST /voice_service`
```json
// Request
{
  "text": "What is my balance?"
}

// Response (200 OK)
{
  "status": "success",
  "reply": "Your current balance is 50,000 naira."
}
```
