# <img src="./app/icon.png" alt="Healora" width="32" align="absmiddle" /> Healora — Smart Healthcare Platform

An AI-powered healthcare platform connecting patients, doctors, and administrators through smart appointment booking, doctor discovery, digital healthcare management, and AI assistance.

- 🔗 **Live Demo:** https://healora-smart-healthcare.vercel.app
- 🔗 **Backend Repository:** https://github.com/Rakib383/Healora-Backend

## ✨ Key Features

- **AI Healthcare Assistant:** Find doctors through natural-language queries using an AI-powered RAG system.
- **Smart Appointment Booking:** View available slots, reserve appointments temporarily, and track live reservation status.
- **Doctor Discovery:** Search and filter verified doctors by name, specialty, qualification, workplace, and more.
- **Patient Dashboard:** Manage appointments, payments, health records, prescriptions, and doctor reviews.
- **Doctor Dashboard:** Manage schedules, appointments, prescriptions, and patient reviews.
- **Admin Dashboard:** Manage users, doctors, specialties, appointments, payments, and platform operations.

## 🔐 Authentication & Security

- Email/password authentication with OTP verification.
- Google OAuth integration.
- Password reset functionality.
- Secure session management using `HttpOnly` cookies.
- Role-based access control for Patients, Doctors, Admins, and Super Admins.
- Protected routes and automatic token refresh.

## 🧰 Tech Stack

| Category | Technologies |
| :--- | :--- |
| Framework | Next.js 16, React 19 |
| Language | TypeScript |
| Data Fetching | TanStack Query, Axios |
| Forms & Validation | TanStack Form, Zod |
| Package Manager | pnpm |

## ⚙️ Getting Started

### Prerequisites

- Node.js 20+
- pnpm 10+
- Running [Healora Backend](https://github.com/Rakib383/Healora-Backend)

### Installation

```bash
git clone https://github.com/Rakib383/Frontend-Smart-HealthCare.git
cd Frontend-Smart-HealthCare
pnpm install
```

### Environment Variables

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1
JWT_ACCESS_SECRET=your_jwt_access_secret
```

> `JWT_ACCESS_SECRET` must match the backend's `ACCESS_TOKEN_SECRET`.

### Run Locally

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start development server |
| `pnpm build` | Build production application |
| `pnpm start` | Start production server |
| `pnpm lint` | Run ESLint |

---

<p align="center">
  <strong>Healora — Making Healthcare Management Smarter.</strong>
</p>
