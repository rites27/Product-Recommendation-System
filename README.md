# SmartReco

A modern, interactive product recommendation demo powered by **React + Vite + Tailwind CSS** on the frontend and **Python + FastAPI + Scikit-learn** on the backend.

## Features

- **4 Real-Time Recommendation Strategies**:
  - **For You (Hybrid)**: Combines content similarity, collaborative filtering, and popularity.
  - **Similar Items (Content-Based)**: TF-IDF + cosine similarity across product categories, tags, names, and descriptions.
  - **Shoppers Like You (Collaborative)**: User-item interaction matrix + user-user cosine similarity (top-20 neighbors).
  - **Trending Now (Popularity)**: Weighted interaction volume + rating quality (`avg_rating * log1p(rating_count)`).
- **Cold-Start Support**: New demo users with zero interaction history receive category-matched and popularity fallback recommendations.
- **Interactive Feedback**: Like, Dislike, 1–5 Star Rating, and Product Detail views persist to the database and immediately refresh recommendations.
- **Demo User Switcher**: Switch between 200 demo users (including cold-start accounts `#199` and `#200`) with no login required.
- **Recently Viewed & Liked Products**: Live shelves built from real user interaction history.
- **Product Catalogue**: Search, sort, category filter pills, and pagination across 500 products.

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4
- **Backend**: Python 3.12, FastAPI, Uvicorn, Pydantic
- **ML / Data**: Pandas, NumPy, Scikit-learn
- **Database**: Local SQLite (`smartreco.db`) for development; Supabase PostgreSQL (`DATABASE_URL`) supported for production

## Project Structure

```text
SmartReco/
├── backend/
│   ├── config.py          # Environment config (DATABASE_URL, CORS_ORIGINS)
│   ├── database.py        # SQLite & PostgreSQL connection + schema init
│   ├── main.py            # FastAPI routes
│   ├── recommender.py     # RecommendationEngine (4 algorithms + live updates)
│   ├── requirements.txt   # Python dependencies
│   ├── schema.sql         # PostgreSQL / Supabase schema
│   ├── schemas.py         # Pydantic request schemas
│   ├── seed_data.py       # Reproducible synthetic dataset seeder (SEED=42)
│   └── .env.example       # Backend env template
├── frontend/
│   ├── src/
│   │   ├── api/client.js
│   │   ├── components/
│   │   │   ├── ActivityShelves.jsx
│   │   │   ├── Header.jsx
│   │   │   ├── HowItWorks.jsx
│   │   │   ├── ProductCard.jsx
│   │   │   ├── ProductCatalog.jsx
│   │   │   ├── ProductModal.jsx
│   │   │   └── RecommendationSections.jsx
│   │   └── App.jsx
│   ├── vite.config.js     # Vite + Tailwind + /api proxy to 127.0.0.1:8000
│   └── .env.example       # Frontend env template
└── README.md
```

## Synthetic Dataset

Generated reproducibly (`SEED = 42`) via `backend/seed_data.py`:
- **`products`**: 500 products across 8 categories
- **`demo_users`**: 200 demo users (198 active + 2 cold-start users `#199`–`#200`)
- **`user_interactions`**: 100,000 interactions (`view`, `like`, `dislike`, `rating`, `purchase`)

## Local Setup & Run

### 1. Backend

```powershell
cd F:\Python\SmartReco\backend
python -m venv venv
.\venv\Scripts\pip.exe install -r requirements.txt

# Seed local SQLite database (smartreco.db)
.\venv\Scripts\python.exe seed_data.py

# Start FastAPI server
.\venv\Scripts\uvicorn.exe main:app --reload
```

Backend runs at `http://127.0.0.1:8000`.

### 2. Frontend

```powershell
cd F:\Python\SmartReco\frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` (requests to `/api/*` are proxied to `http://127.0.0.1:8000` in `vite.config.js`).

### 3. Build & Lint

```powershell
cd F:\Python\SmartReco\frontend
npm run build
npm run lint
```

## Environment Variables

- **Backend** (`backend/.env`, see `backend/.env.example`):
  - `DATABASE_URL` — Leave empty for local SQLite; set to your PostgreSQL/Supabase connection string for production.
  - `SQLITE_PATH` — Local SQLite file path (default: `smartreco.db`).
  - `CORS_ORIGINS` — Comma-separated allowed origins (default: `http://localhost:5173,http://127.0.0.1:5173`).
- **Frontend** (`frontend/.env`, see `frontend/.env.example`):
  - `VITE_API_URL` — Leave empty locally to use Vite's `/api` proxy; set to your deployed backend URL in production.

## Key API Endpoints

- `GET /api/health` — Service & active database backend status
- `GET /api/stats` — Record counts for `products`, `demo_users`, `user_interactions`
- `GET /api/users` — List demo users with interaction counts
- `GET /api/categories` — List product categories
- `GET /api/products` — Paginated product catalogue (`category`, `search`, `limit`, `offset`)
- `GET /api/products/{product_id}` — Product details + content-based similar products
- `GET /api/users/{user_id}/interactions` — Recent interaction history for a user
- `POST /api/interactions` — Record `view`, `like`, `dislike`, `rating`, or `purchase`
- `GET /api/recommendations/{user_id}` — Recommendations from all 4 algorithms (`hybrid`, `content_based`, `collaborative`, `popularity`)
