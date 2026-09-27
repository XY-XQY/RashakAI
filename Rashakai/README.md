# Rakshak AI

Rakshak AI is a MERN safety-intelligence web application. It combines a signed-in user's browser location with live AccuWeather responses and AI-assisted analysis to provide local situational awareness.

The application currently contains two authenticated workspaces:

- **Live Analysis** — current conditions, forecasts, a 5 km geographic context map, official weather-alert notifications, and on-demand in-depth analysis.
- **What If?** — a searchable, user-selected region workspace whose scenario conversation is stored per user in MongoDB.

The application does not substitute sample weather when a live request fails. It shows an error instead.

## Technology

- **Frontend:** React, Vite, Tailwind CSS, React Router, Leaflet
- **Backend:** Node.js, Express, MongoDB, Mongoose
- **Authentication:** bcrypt password hashing and an HTTP-only JWT cookie
- **External services:** AccuWeather, Open-Meteo Geocoding, and Google Gemini

## Repository structure

```text
Rashakai/
├── backend/
│   ├── config/          # MongoDB connection
│   ├── controllers/     # authentication, live data, analysis, and chat handlers
│   ├── middleware/      # authentication and validation middleware
│   ├── models/          # User and Conversation models
│   ├── routes/          # Express API routes
│   ├── utils/           # AccuWeather, geocoding, Gemini, and JWT helpers
│   ├── .env.example     # safe backend configuration template
│   └── index.js         # Express entry point
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── lib/
│   │   └── pages/
│   ├── .env.example     # safe local frontend configuration template
│   └── vite.config.js
├── .gitignore
├── package.json         # optional root convenience commands
└── README.md
```

## Prerequisites

Before starting, install or create:

- [Node.js](https://nodejs.org/) `20.19+` or `22.12+`
- npm
- A [MongoDB Atlas](https://www.mongodb.com/atlas/database) cluster and database user
- A [Google AI Studio](https://aistudio.google.com/app/apikey) API key
- An [AccuWeather Developer](https://developer.accuweather.com/) API key

## Clone the repository

```bash
git clone https://github.com/XY-XQY/RashakAI.git
cd RashakAI/Rashakai
```

## 1. Configure the backend

From the `Rashakai` project root, create a private backend environment file from the committed template:

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and replace every placeholder:

```env
NODE_ENV=development
PORT=5001
CLIENT_ORIGIN=http://localhost:5173,http://localhost:5174
MONGO_URL=mongodb+srv://YOUR_MONGODB_USERNAME:YOUR_MONGODB_PASSWORD@YOUR_CLUSTER.mongodb.net/rakshak_ai?retryWrites=true&w=majority
JWT_SECRET=REPLACE_WITH_A_LONG_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
JWT_EXPIRES_IN=7d
COOKIE_NAME=rakshak_token
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.5-flash-lite
ACCUWEATHER_API_KEY=YOUR_ACCUWEATHER_API_KEY
```

Generate a strong JWT secret with:

```bash
openssl rand -base64 48
```

Notes:

- If the MongoDB username or password contains special characters, URL-encode them in `MONGO_URL`.
- In MongoDB Atlas, add your current IP address under **Network Access** and grant the database user read/write access.
- Keep the Gemini and AccuWeather keys in the backend only. Never expose them through a `VITE_` variable.
- `GEMINI_MODEL` is configurable. The included value is the project's lightweight model setting.

## 2. Configure the frontend

From the project root, create the local frontend environment file:

```bash
cp frontend/.env.example frontend/.env
```

For local development it should contain:

```env
VITE_API_URL=http://localhost:5001/api
```

## 3. Install dependencies separately

Run installation once inside each application folder:

```bash
cd backend
npm install

cd ../frontend
npm install

cd ..
```

## 4. Start the application

Run the backend and frontend in separate terminals.

### Terminal 1 — backend

```bash
cd backend
npm run dev
```

The API starts at `http://localhost:5001`.

### Terminal 2 — frontend

```bash
cd frontend
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`. Allow browser location access when prompted; localhost is treated as a secure context by modern browsers.

## Verify the setup

Open the backend health endpoint:

```text
http://localhost:5001/api/health
```

A correctly configured response should resemble:

```json
{
  "ok": true,
  "database": "connected",
  "gemini": true,
  "weather": true
}
```

Then create an account, sign in, allow location access, and open **Live Analysis**. Weather data is requested by the backend; the API keys are never sent to the browser.

## Getting API keys

### MongoDB Atlas

1. Create or open a cluster in [MongoDB Atlas](https://cloud.mongodb.com/).
2. Create a database user under **Database Access**.
3. Add your development IP under **Network Access**.
4. Choose **Connect → Drivers → Node.js** and copy the connection string.
5. Replace the username, password, cluster, and database name, then assign it to `MONGO_URL`.

### Gemini

1. Open [Google AI Studio API keys](https://aistudio.google.com/app/apikey).
2. Create an API key for your Google project.
3. Copy it into `GEMINI_API_KEY` in `backend/.env`.

### AccuWeather

1. Register or sign in at the [AccuWeather Developer portal](https://developer.accuweather.com/).
2. Create an application/subscription with the weather APIs needed by the project.
3. Copy the generated key into `ACCUWEATHER_API_KEY` in `backend/.env`.
4. Review the portal's current quota and endpoint entitlements. Some feeds, including official alerts or weather alarms, may depend on the subscription and location.

## Data flow

### Live Analysis

1. The signed-in user's browser requests geolocation permission.
2. Coordinates are sent to a protected backend route.
3. The backend resolves the location and requests available AccuWeather conditions, forecasts, alerts, and alarms.
4. The frontend displays returned fields and a 5 km geographic context circle. The circle is not a predicted impact zone.
5. **Run in-depth AI analysis** refreshes weather data before producing structured guidance.

### What If?

1. The user searches for a city, town, or postcode through Open-Meteo's geocoding service.
2. The selected region and its coordinates, administrative areas, country, and timezone are stored with the user's MongoDB conversation.
3. Each question sends the selected geographic context and recent chat history to the AI service.
4. What If does not call AccuWeather and does not claim live conditions.
5. **Clear context** removes the selected region and its conversation before the user explores another area.

## Useful commands

### Frontend

```bash
npm run dev       # start Vite development server
npm run lint      # run ESLint
npm run build     # create a production build
npm run preview   # preview the production build locally
```

### Backend

```bash
npm run dev       # start Express with Node watch mode
npm start         # start Express without watch mode
```

The root package also provides convenience commands such as `npm run dev`, but installing and running `frontend` and `backend` separately is the recommended local workflow for this project.

## Environment-file safety

Real environment files are ignored by Git. Only placeholder templates such as `.env.example` and `.env.production.example` should be committed.

Before committing, verify with:

```bash
git status --short
git check-ignore -v backend/.env frontend/.env
git ls-files | grep -E '(^|/)\.env($|\.)'
```

The final command may list `*.env.example` templates, but it must not list `backend/.env` or `frontend/.env`. If a real secret is ever committed, removing the file later is not enough—rotate the exposed key immediately.

## Troubleshooting

- **Database reports `not configured`:** confirm `MONGO_URL`, Atlas Network Access, database-user credentials, and URL encoding.
- **Login works inconsistently:** use the same hostname for both apps (`localhost`, not a mix of `localhost` and `127.0.0.1`) and confirm `CLIENT_ORIGIN`.
- **Location is unavailable:** allow location permission in the browser and reload the page.
- **Weather request fails:** confirm the key, quota, and AccuWeather endpoint access. The app intentionally does not display dummy weather.
- **AI analysis fails:** confirm `GEMINI_API_KEY` and that `GEMINI_MODEL` is available to that key.
- **Port already in use:** stop the existing process or update `PORT`, `CLIENT_ORIGIN`, and `VITE_API_URL` consistently.

## Safety disclaimer

Rakshak AI supports preparedness and situational awareness. AI-generated guidance can be incomplete or incorrect and must not replace instructions from emergency services or verified government authorities. In an active emergency in India, call `112` and follow official local directions.
