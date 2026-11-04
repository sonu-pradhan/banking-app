# Ledge Meridian

A modern banking platform built with **Next.js, TypeScript, PostgreSQL,
Tailwind CSS, and shadcn/ui**.

demo- https://ledge-meridian.vercel.app

Ledge Meridian allows users to securely manage connected bank accounts,
view balances, transfer funds between users, and track transaction
history. The project was built to understand and implement the backend
and authentication logic manually rather than relying on managed
services such as Appwrite, Clerk, or an ORM.

## Features

### Authentication & Sessions

-   User registration and login
-   Password hashing with `bcryptjs`
-   Server-side session management
-   HTTP-only session cookie
-   Protected application routes
-   Logout functionality
-   Current-user retrieval on the server

### Bank Account Management

-   Connect multiple bank accounts
-   Seven supported banks:
    -   State Bank of India (SBI)
    -   HDFC Bank
    -   ICICI Bank
    -   Union Bank of India (UBI)
    -   Axis Bank
    -   Punjab National Bank (PNB)
    -   Bank of India (BOI)
-   Maximum one connected account per supported bank
-   Primary bank account selection
-   Account number and balance display
-   Account overview dashboard

### Transfers

-   Transfer money between users
-   Select the sending bank account
-   Recipient lookup using email
-   Payment PIN verification
-   Balance validation
-   Sender ownership validation
-   Receiver account validation
-   Database transaction for atomic money movement
-   Idempotency protection against duplicate transfers
-   Transaction status tracking

### Transaction History

-   Credit and debit transactions
-   Account filtering
-   Newest-to-oldest ordering
-   Pagination
-   Counterparty name and email
-   Transaction amount and timestamp
-   Successful/failed transaction handling

### Dashboard

-   Total balance across connected accounts
-   Total connected accounts
-   Recent activity
-   Financial activity visualization
-   Primary account information
-   Responsive banking interface

## Tech Stack

### Frontend

-   Next.js
-   React
-   TypeScript
-   Tailwind CSS
-   shadcn/ui
-   Lucide React
-   Recharts

### Backend

-   Next.js App Router API routes
-   PostgreSQL
-   `pg`
-   `bcryptjs`

### Authentication

-   Custom session-based authentication
-   HTTP-only cookies
-   Server-side session validation

### Database

-   PostgreSQL
-   Raw SQL queries
-   Foreign-key relationships
-   Database transactions
-   Unique constraints
-   Transaction idempotency

## Architecture

The application uses the Next.js App Router with server-side data access
and API routes.

``` text
Ledge Meridian
│
├── Authentication
│   ├── Register
│   ├── Login
│   ├── Session
│   └── Logout
│
├── Accounts
│   ├── Connect account
│   ├── Set primary account
│   └── Account overview
│
├── Transfers
│   ├── Validate sender
│   ├── Find recipient
│   ├── Validate balance
│   ├── Verify PIN
│   ├── Execute database transaction
│   └── Prevent duplicate transfers
│
└── Transactions
    ├── Record transfer
    ├── Credit/debit history
    ├── Filtering
    └── Pagination
```

## Database Design

The core database is built around users, bank accounts, banks, sessions,
and transactions.

### Users

Stores user identity and authentication information.

Important fields include:

-   `id`
-   `first_name`
-   `last_name`
-   `email`
-   `password_hash`
-   `address`
-   `city`
-   `state`
-   `pin_code`
-   `date_of_birth`
-   `primary_account_id`

### Banks

Contains the supported banking institutions.

### Accounts

Each account belongs to a user and references a bank.

Important relationships:

``` text
User
  │
  └──< Accounts
          │
          ├── Bank
          │
          └──< Transactions
```

The user's `primary_account_id` points to the account selected as their
primary account.

### Sessions

Stores active authentication sessions associated with users.

### Transactions

Transfers reference **account IDs**, not account numbers or user IDs.

``` text
sender_account_id
receiver_account_id
amount
status
idempotency_key
created_at
```

This allows the transaction system to preserve the relationship between
the accounts involved in a transfer.

## Transfer Flow

A transfer follows this general process:

``` text
User submits transfer
        ↓
Authenticate current user
        ↓
Validate sender account ownership
        ↓
Validate amount
        ↓
Verify payment PIN
        ↓
Find recipient
        ↓
Find recipient's primary account
        ↓
Check sender balance
        ↓
Begin database transaction
        ↓
Debit sender
        ↓
Credit receiver
        ↓
Create transaction record
        ↓
Commit
```

If any critical operation fails, the database transaction is rolled back
so that the sender and receiver balances cannot become inconsistent.

## Idempotency

Transfers use an idempotency key to protect against accidental duplicate
submissions.

A unique database constraint is used on the idempotency key:

``` text
transactions_idempotency_key_unique
```

This protects against situations such as a user submitting the same
transfer multiple times because of a repeated request.

## Security Considerations

The project implements several security-related practices:

-   Passwords are stored as hashes rather than plaintext.
-   Authentication uses HTTP-only cookies.
-   Server-side authentication checks are performed before protected
    operations.
-   Account ownership is verified before transfers or account
    operations.
-   Payment PINs are verified using password hashing.
-   Transfer amounts are validated before modifying balances.
-   Database transactions protect multi-step balance updates.
-   Idempotency prevents duplicate transfer processing.
-   SQL queries use parameterized values rather than string
    interpolation.

> This is an educational banking application and is not intended for
> handling real financial transactions or production banking data.

## Project Structure

A simplified structure:

``` text
.
├── app/
│   ├── (auth)/
│   ├── api/
│   │   ├── accounts/
│   │   └── auth/
│   ├── my-banks/
│   ├── payment-transfer/
│   ├── transaction-history/
│   └── page.tsx
│
├── components/
│   ├── BalanceBox
│   ├── HeaderBox
│   ├── Sidebar
│   ├── MobileNav
│   ├── RightSidebar
│   ├── OtherAccounts
│   ├── ConnectAccount
│   ├── FinancialActivity
│   └── RecentActivity
│
├── lib/
│   ├── db.ts
│   ├── user.action.ts
│   ├── auth.ts
│   └── transaction.action.ts
│
├── public/
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

Make sure you have installed:

-   Node.js
-   npm
-   PostgreSQL

### 1. Clone the repository

``` bash
git clone <your-repository-url>
cd ledge-meridian
```

### 2. Install dependencies

``` bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file:

``` env
DATABASE_URL=your_postgresql_connection_string
```

Add any other environment variables required by your local
configuration.

### 4. Set up PostgreSQL

Create a PostgreSQL database and execute the project's database
schema/migrations.

Make sure the required tables and relationships exist before starting
the application.

### 5. Start the development server

``` bash
npm run dev
```

Open:

``` text
http://localhost:3000
```

## Available Scripts

``` bash
npm run dev
```

Starts the development server.

``` bash
npm run build
```

Creates a production build.

``` bash
npm run start
```

Starts the production server.

``` bash
npm run lint
```

Runs the project's linting checks.

## What I Learned

This project was built as a deeper exploration of full-stack application
development rather than simply consuming third-party backend services.

Key concepts practiced:

-   Next.js App Router
-   Server Components
-   Client Components
-   Server-side authentication
-   Cookie-based sessions
-   PostgreSQL schema design
-   Raw SQL
-   SQL joins
-   Foreign keys
-   Database transactions
-   ACID principles
-   Idempotency
-   Race-condition considerations
-   Authorization
-   Password hashing
-   API route design
-   Pagination
-   Data aggregation
-   Responsive UI design
-   Component architecture
-   TypeScript

## Future Improvements

Potential improvements include:

-   Automated testing
-   More comprehensive validation
-   Improved error logging and monitoring
-   Rate limiting
-   Stronger session management policies
-   Transaction notifications
-   More detailed financial analytics
-   Production-grade deployment configuration

## Disclaimer

Ledge Meridian is a portfolio and learning project. It simulates banking
functionality using a PostgreSQL database and should not be used to
process real money, real banking credentials, or sensitive financial
information.
