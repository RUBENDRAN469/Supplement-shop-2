# Installation & Local Development Guide

## 1. System Prerequisites

- **Node.js**: v20.0.0 or higher (`node -v`)
- **npm**: v10.x (`npm -v`)
- **MongoDB**: Local MongoDB Community Server OR MongoDB Atlas cluster URI

## 2. Clone & Install Dependencies

```powershell
# From the project root directory
npm.cmd install
npm.cmd run install:all
```

> On macOS/Linux terminals, use `npm` instead of `npm.cmd`.

## 3. Environment Setup

1. Create `server/.env` from `server/.env.example`:
   ```powershell
   Copy-Item server\.env.example server\.env
   ```
2. Create `client/.env` from `client/.env.example`:
   ```powershell
   Copy-Item client\.env.example client\.env
   ```
3. Update `server/.env` with your MongoDB URI and 32+ character `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` values (see [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)).

## 4. Seed Initial Product Catalogue (Requires MongoDB)

```powershell
npm.cmd --prefix server run seed
```

Note: In non-production `development` mode, if `MONGODB_URI` is not running, the backend serves the in-memory reference catalog (`30` products across `12` categories and `10` active brands) automatically for local UI testing.

## 5. Run Local Development Servers

```powershell
# Run Express backend (:5000) and Vite React frontend (:5173) concurrently
npm.cmd run dev
```

Or run separately:
```powershell
npm.cmd run dev:server
npm.cmd run dev:client
```

## 6. Verification & Build Commands

```powershell
# Lint backend and frontend
npm.cmd run lint

# Build production frontend bundle (outputs to client/dist)
npm.cmd run build

# Start production backend server
npm.cmd start
```
