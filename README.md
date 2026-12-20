# Kamm Wale — *Ghar ka har kaam, ek app mein*

Full-stack **React Native (Expo)** platform for **Web, Android, and iOS**, backed by a **Node.js + Express + Socket.IO** API.

## Project Structure

- `backend/` — Express REST API + Socket.IO real-time dispatch server (`http://localhost:4000`)
- `app/` — Unified Expo React Native app (Customer App, Partner App for Contractor Teams & Self Contractors, and Web Admin Panel)

## Quick Start

### 1. Start Backend Server
```bash
cd backend
npm install
npm start
```

### 2. Start React Native App (Web + Mobile)
```bash
cd app
npm install
npm run web      # Run in Web Browser
npm run start    # Open Expo DevTools for Android / iOS / Expo Go
```

## Demo Login Accounts (OTP: `1234`)

- **Customer**: `9876543210` (Rajesh Sharma — instant login, saved addresses, Kamm Wale Plus toggle)
- **Self Contractor (Approved)**: `9876543211` (Ramesh Verma — Electrician/Plumber/Appliance)
- **Contractor Team (Approved)**: `9876543212` (Mahesh Home Care — 3 team members)
- **Rejected Partner (KYC Re-upload flow)**: `9876543214` (Manoj Singh — shows rejection reason & re-upload)
- **Admin Ops Panel**: `9999999999` (via "Admin Panel Login" at the bottom of the login screen)
