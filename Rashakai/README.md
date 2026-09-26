# Rakshak AI

Rakshak AI is a MERN disaster-safety platform with personalised risk awareness, live hazard data, safer-route planning, shelter discovery, scenario simulation, and AI-assisted safety guidance.

## Project structure

```text
Rashakai/
├── backend/
│   ├── config/          # database setup
│   ├── controllers/     # request handling and integrations
│   ├── middleware/      # authentication and validation
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── utils/           # JWT and shared helpers
│   ├── .env             # local backend credentials (not committed)
│   └── index.js         # Express entry point
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── lib/
│   │   └── pages/
│   ├── .env             # local frontend configuration (not committed)
│   └── vite.config.js
└── package.json         # commands for the complete application
```

## Start locally

```bash
npm run install:all
npm run dev
```

The frontend normally runs at `http://localhost:5173`, and the Express API runs at `http://localhost:5001`.

## Configure credentials

Fill in the placeholders in:

- `backend/.env` — MongoDB, JWT secret, Gemini, and AccuWeather
- `frontend/.env` — API URL and demo-auth setting

Never commit the real `.env` files. Matching `.env.example` files are included for onboarding.

Generate a strong JWT secret with a password manager or a command such as:

```bash
openssl rand -base64 48
```

## Authentication

- Email/password registration and sign-in
- Passwords hashed with bcrypt before MongoDB storage
- JWT stored in an HTTP-only cookie
- Authenticated `/api/auth/me` session check
- Protected data and scenario routes
- Demo entry for the static hosted preview

## Main commands

```bash
npm run dev            # frontend and backend together
npm run dev:frontend   # frontend only
npm run dev:backend    # backend only
npm run build          # production frontend build
npm start              # production-style backend start
```

## Safety note

Rakshak AI supports preparedness and situational awareness. It must not replace instructions from emergency services or verified government authorities.
