# AvaTrace

AI-powered project funding forecasts and transparent fund distribution on Avalanche.

AvaTrace helps estimate budgets for road, healthcare, and housing projects, review suggested allocations, and distribute funds to recipient wallets on Avalanche Fuji.

## Live deployment

- Frontend: [AvaTrace on Vercel](https://ava-trace.vercel.app)
- Guided project app: [Launch AvaTrace](https://ava-trace.vercel.app/app)

The Vercel deployment hosts the frontend. The frontend currently sends API requests to `http://localhost:5000`, so predictions and distributions require the Flask backend to be running locally. Production API use requires hosting the backend separately and configuring the frontend to use its HTTPS URL.

## Getting started

Install the frontend dependencies and start the development server:

```sh
npm install
npm start
```

The frontend runs at [http://localhost:3000](http://localhost:3000) and expects the backend API at `http://localhost:5000`.

## Start the backend

From the repository root, copy `backend/.env.example` to `backend/.env` and set the Fuji RPC URL, testnet private key, and deployed contract address. Keep `backend/.env` private.

Start the Flask API from the repository root:

```sh
python backend/app.py
```

The backend requires Flask, Flask-Cors, Web3.py, python-dotenv, joblib, pandas, and scikit-learn in the selected Python environment. Check `http://localhost:5000/health` to confirm it connected to Fuji.

## Available scripts

- `npm start` starts the development server.
- `npm test` runs the test suite.
- `npm run build` creates an optimized production build in `build/`.
