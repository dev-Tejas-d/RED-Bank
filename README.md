# redBank — Privacy-First Blood Donor Connection (MERN)

**redBank** is a no-login hackathon web application that connects people who urgently need blood with verified nearby donors via email — while keeping donor contact details hidden until the donor explicitly clicks **Yes**.

## Key Features
- **No Login Required:** Instant access for both blood requesters and donors.
- **Navbar Layout:** `redBank` logo on the left, navigation links in the middle, and **Become a Donor** / **Need Blood** CTA buttons on the right.
- **Nearest Donor Search (`Need Blood`):** Search by city/area or browser GPS, filter by blood group (with optional medical compatibility matching), and view distance-sorted verified donors.
- **Privacy-First Contact Bridge:** Donor email and phone numbers are never exposed in public listings or tracking views until the donor clicks **Yes, I Can Donate** on their email link.
- **Donor Registration & Email Verification (`Become a Donor`):** Donors register with blood group, location, and email, verify via a one-click email link, and receive email alerts when someone nearby needs blood.
- **Zero-Config Hackathon Demo Mode:** Automatically falls back to an in-memory MongoDB (if local MongoDB isn't running) and provides a built-in **Demo Email Outbox** widget in the UI when SMTP/Gmail credentials aren't configured.

## Project Structure
```text
redBank/
├── client/   # React + Vite frontend
├── server/   # Node.js + Express + MongoDB (Mongoose) + Nodemailer backend
└── package.json
```

## Getting Started

1. **Install dependencies** (already installed if built via setup):
   ```bash
   npm run install:all
   ```

2. **Configure environment (optional):**
   - Edit `server/.env` to set `MONGODB_URI` or add Gmail credentials (`GMAIL_USER` and `GMAIL_APP_PASSWORD`) to send real emails.
   - Without SMTP credentials, redBank uses the **Demo Email Outbox** (floating button at bottom-right of the UI) so you can click verification and donor Yes/No links directly during your demo.

3. **Run both Frontend & Backend:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5001`

4. **Run Backend Integration Tests:**
   ```bash
   npm --prefix server test
   ```
