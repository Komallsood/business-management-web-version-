# Lemon Crate Distributor Management System

A real-time management system for lemon crate distribution with separate dashboards for shopkeepers and owners.

## Features

### Shopkeeper Dashboard
- Login/Authentication
- View crate prices and available flavours
- Place orders with crate quantity and flavour selection
- Choose preferred delivery date
- Track order status (pending → delivered)
- View payment ledger (total, paid, pending)
- Check past orders
- View sales summaries

### Owner Dashboard
- Real-time order management
- Accept/reject orders
- Automatic bottle calculation from crates
- Assign delivery dates and times
- Update order status
- Color-coded payment ledger (green=paid, red=pending)
- Sales reports (daily and date-range)
- View total crates delivered, income, and outstanding payments

## Tech Stack

- **Frontend**: Next.js 14 with TypeScript, Tailwind CSS
- **Backend**: Node.js with Express
- **Database**: MongoDB Atlas
- **Authentication**: JWT with role-based access
- **Real-time**: Socket.io
- **Deployment**: Vercel (frontend), Render/Railway (backend)

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
```

3. Run development server:
```bash
npm run dev
```

4. Run backend server (in separate terminal):
```bash
npm run server:dev
```

For production, use:
```bash
npm run server
```

## Environment Variables

- `MONGODB_URI`: MongoDB Atlas connection string
- `JWT_SECRET`: Secret key for JWT tokens
- `NEXT_PUBLIC_API_URL`: Backend API URL (default: http://localhost:5000)
- `NEXT_PUBLIC_FRONTEND_URL`: Frontend URL for Socket.io CORS (default: http://localhost:3000)
- `PORT`: Backend server port (default: 5000)
