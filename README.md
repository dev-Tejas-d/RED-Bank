# redBank — Privacy-First Blood Donor Connection (MERN)

**redBank** is a no-login hackathon web application that connects people who urgently need blood with verified nearby donors via email — while keeping donor contact details hidden until the donor explicitly clicks **Yes**.

## Key Features
- **No Login Required (Email + OTP Auth):** Instant access for donors and requesters. Sensitive actions (donor registration, **Track Request**, and **Donor Rewards**) are protected by 6-digit email OTPs with a 1-minute expiry.
- **Nearest Donor Search (`Need Blood`):** Search by city/area or browser GPS, filter by blood group (with optional medical compatibility matching), and view distance-sorted verified donors.
- **GPS Auto-Fill (`Become a Donor`):** Reverse-geocodes GPS coordinates into City and Area automatically.
- **Privacy-First Contact Bridge:** Donor email and phone numbers are never exposed in public listings or tracking views until the donor clicks **Yes, I Can Donate** on their email link.
- **Donor Rewards & Reimbursements (`Rewards`):** Once a requester confirms blood received in **Track Request**, donors earn reward points (`+100` / `+150 pts`) redeemable for travel & refreshment UPI reimbursements or partner health/pharmacy vouchers.

## Project Structure
```text
redBank/
├── client/   # React + Vite frontend
├── server/   # Node.js + Express + MongoDB (Mongoose) + Nodemailer backend
└── package.json
```

## Local Development

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```

2. **Configure `server/.env` (optional for local demo):**
   - Set `MONGODB_URI` (falls back to in-memory MongoDB locally if not running).
   - Add `GMAIL_USER` and `GMAIL_APP_PASSWORD` for real Gmail delivery (otherwise uses the built-in **Demo Email Outbox**).

3. **Run Frontend + Backend together:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5001`

4. **Run Backend Integration Tests:**
   ```bash
   npm --prefix server test
   ```

---

## Single-Server Production Deployment (Render / Railway)

In production, Express automatically serves the built React app from `client/dist/` so both frontend and backend run from **one URL**:

- **Root Directory:** `.` (repo root)
- **Build Command:** `npm run build:prod`
- **Start Command:** `npm start`
- **Environment Variables:**
  - `NODE_ENV=production`
  - `MONGODB_URI=<your MongoDB Atlas connection string>`
  - `CLIENT_URL=<your live app URL, e.g. https://redbank.onrender.com>`
  - `SESSION_SECRET=<random secret string>`
  - `GMAIL_USER=<your gmail address>`
  - `GMAIL_APP_PASSWORD=<your 16-char Google App Password>`
