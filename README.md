# Sanskriti Boutique

A production-ready ethnic fashion e-commerce web application.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Framer Motion
- **Backend:** Node.js, Express, TypeScript
- **Database:** SQLite (via `better-sqlite3`)
- **Authentication:** JWT with Role-Based Access Control (Admin, Employee, Customer)

## Architecture & Auth Flow
The application uses a monolithic architecture where the Express server serves both the API and the compiled React SPA.
- **Auth Flow:** Users authenticate via `/api/auth/login`. The server issues a JWT. The React frontend stores this token in memory/localStorage and attaches it as a `Bearer` token in the `Authorization` header for subsequent requests.
- **Role Permissions:**
  - **Admin:** Full access to all data, can manage products, orders, and view system stats.
  - **Employee:** Can manage products and update order statuses.
  - **Customer:** Can browse products, manage their cart, add items to their wishlist, and view their own order history.

## Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Variables**
   Copy `.env.example` to `.env` and set your variables.
   ```bash
   cp .env.example .env
   ```

3. **Seed the Database**
   This will create the SQLite database and populate it with sample products and users.
   ```bash
   npm run seed
   ```

4. **Run Development Server**
   ```bash
   npm run dev
   ```
   The app will be available at `http://localhost:3000`.

## Demo Credentials
- **Admin:** `2001yogesh2001yogesh@gmail.com` / `admin123`
- **Customer:** `customer@example.com` / `customer123`

## Scripts
- `npm run dev`: Starts the dev server (Vite + Express).
- `npm run build`: Builds the React frontend for production.
- `npm run start`: Starts the production server.
- `npm run seed`: Seeds the SQLite database.
- `npm run lint`: Runs TypeScript type checking.
- `npm run test`: Runs the Vitest test suite.
