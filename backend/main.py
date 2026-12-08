import logging
import threading
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from config import CORS_ORIGINS
from database import get_connection, get_db_backend, get_table_counts, init_db
from recommender import engine
from schemas import DemoUserCreate, InteractionCreate

logger = logging.getLogger("smartreco")

app = FastAPI(title="SmartReco API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _ph(conn) -> str:
    return "%s" if hasattr(conn, "encoding") else "?"


@app.on_event("startup")
def on_startup():
    try:
        init_db()
    except Exception as exc:
        logger.warning("Startup init_db failed (will retry on request): %s", exc)
    threading.Thread(target=engine.warmup_safely, daemon=True).start()


@app.get("/")
def read_root():
    return {"message": "Welcome to SmartReco API", "status": "ok"}


@app.api_route("/api/health", methods=["GET", "HEAD"])
def health_check():
    return {
        "status": "healthy",
        "service": "SmartReco Backend",
        "database": get_db_backend(),
        "engine_ready": engine.is_loaded,
    }

@app.get("/api/stats")
def database_stats():
    return {
        "database": get_db_backend(),
        "counts": get_table_counts(),
    }


@app.get("/api/users")
def list_demo_users(limit: int = Query(default=500, ge=1, le=1000)):
    with get_connection() as conn:
        cur = conn.cursor()
        p = _ph(conn)
        cur.execute(
            f"""
            SELECT u.id, u.username, u.display_name, u.preferred_categories, u.bio,
                   COUNT(i.id) AS interaction_count,
                   COALESCE(SUM(CASE WHEN i.interaction_type = 'like' THEN 1 ELSE 0 END), 0) AS likes_count,
                   COALESCE(SUM(CASE WHEN i.interaction_type = 'view' THEN 1 ELSE 0 END), 0) AS views_count,
                   COALESCE(SUM(CASE WHEN i.interaction_type = 'rating' THEN 1 ELSE 0 END), 0) AS ratings_count
            FROM demo_users u
            LEFT JOIN user_interactions i ON i.user_id = u.id
            GROUP BY u.id, u.username, u.display_name, u.preferred_categories, u.bio
            ORDER BY u.id
            LIMIT {p}
            """,
            (limit,),
        )
        users = [dict(r) for r in cur.fetchall()]
    for u in users:
        u["preferred_categories"] = [
            c.strip() for c in (u["preferred_categories"] or "").split(",") if c.strip()
        ]
    return {"users": users, "total": len(users)}


@app.post("/api/users", status_code=201)
def create_demo_user(payload: DemoUserCreate):
    try:
        user = engine.create_demo_user(
            display_name=payload.display_name,
            preferred_categories=payload.preferred_categories,
        )
        return {"user": user}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/categories")
def list_categories():
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("SELECT DISTINCT category FROM products ORDER BY category")
        categories = [r["category"] if isinstance(r, dict) else r[0] for r in cur.fetchall()]
    return {"categories": categories}


@app.get("/api/products")
def list_products(
    category: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(default=24, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    with get_connection() as conn:
        cur = conn.cursor()
        p = _ph(conn)
        conditions = []
        params = []

        if category and category != "All":
            conditions.append(f"category = {p}")
            params.append(category)
        if search and search.strip():
            term = f"%{search.strip().lower()}%"
            conditions.append(f"(LOWER(name) LIKE {p} OR LOWER(description) LIKE {p} OR LOWER(tags) LIKE {p})")
            params.extend([term, term, term])

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""

        cur.execute(f"SELECT COUNT(*) AS cnt FROM products {where_clause}", tuple(params))
        row = cur.fetchone()
        total = int(row["cnt"] if isinstance(row, dict) else row[0])

        cur.execute(
            f"""
            SELECT id, name, category, description, price, avg_rating, rating_count, tags
            FROM products
            {where_clause}
            ORDER BY avg_rating DESC, rating_count DESC, id ASC
            LIMIT {p} OFFSET {p}
            """,
            tuple(params + [limit, offset]),
        )
        items = [dict(r) for r in cur.fetchall()]

    for item in items:
        item["tags"] = [t for t in (item["tags"] or "").split(",") if t]
    return {"products": items, "total": total, "limit": limit, "offset": offset}


@app.get("/api/products/{product_id}")
def get_product_detail(product_id: int, user_id: int = Query(default=1, ge=1)):
    _ensure_engine_ready()
    if product_id not in engine.pid_to_idx:
        raise HTTPException(status_code=404, detail="Product not found")
    p_idx = engine.pid_to_idx[product_id]
    product = engine._format_product(p_idx, 1.0, "Selected product")
    similar = engine.recommend_content_based(user_id=user_id, limit=6, product_id=product_id)
    return {"product": product, "similar_products": similar}


@app.get("/api/users/{user_id}/interactions")
def get_user_interactions(user_id: int, limit: int = Query(default=20, ge=1, le=100)):
    with get_connection() as conn:
        cur = conn.cursor()
        p = _ph(conn)
        cur.execute(
            f"""
            SELECT i.id, i.user_id, i.product_id, i.interaction_type, i.rating, i.created_at,
                   p.name AS product_name, p.category AS product_category
            FROM user_interactions i
            JOIN products p ON p.id = i.product_id
            WHERE i.user_id = {p}
            ORDER BY i.id DESC
            LIMIT {p}
            """,
            (user_id, limit),
        )
        rows = [dict(r) for r in cur.fetchall()]
    return {"user_id": user_id, "interactions": rows}


@app.post("/api/interactions")
def create_interaction(payload: InteractionCreate):
    try:
        return engine.record_interaction(
            user_id=payload.user_id,
            product_id=payload.product_id,
            interaction_type=payload.interaction_type,
            rating=payload.rating,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


def _ensure_engine_ready() -> None:
    try:
        engine.ensure_loaded()
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Recommendation engine is temporarily unavailable while connecting to the database.",
        ) from exc


def _validate_user(user_id: int) -> None:
    _ensure_engine_ready()
    if user_id not in engine.uid_to_idx:
        raise HTTPException(status_code=404, detail=f"Demo user {user_id} not found")


@app.get("/api/recommendations/{user_id}")
def get_all_recommendations(user_id: int, limit: int = Query(default=8, ge=1, le=24)):
    _validate_user(user_id)
    return {
        "user_id": user_id,
        "has_history": engine.has_history(user_id),
        "strategy": engine.get_user_strategy(user_id),
        "algorithms": {
            "hybrid": engine.recommend_hybrid(user_id=user_id, limit=limit),
            "content_based": engine.recommend_content_based(user_id=user_id, limit=limit),
            "collaborative": engine.recommend_collaborative(user_id=user_id, limit=limit),
            "popularity": engine.recommend_popularity(user_id=user_id, limit=limit),
        },
    }


@app.get("/api/recommendations/{user_id}/content")
def get_content_recommendations(
    user_id: int,
    limit: int = Query(default=8, ge=1, le=24),
    product_id: Optional[int] = None,
):
    _validate_user(user_id)
    return {
        "user_id": user_id,
        "algorithm": "content_based",
        "items": engine.recommend_content_based(user_id=user_id, limit=limit, product_id=product_id),
    }


@app.get("/api/recommendations/{user_id}/collaborative")
def get_collaborative_recommendations(user_id: int, limit: int = Query(default=8, ge=1, le=24)):
    _validate_user(user_id)
    return {
        "user_id": user_id,
        "algorithm": "collaborative",
        "items": engine.recommend_collaborative(user_id=user_id, limit=limit),
    }


@app.get("/api/recommendations/{user_id}/popularity")
def get_popularity_recommendations(
    user_id: int,
    limit: int = Query(default=8, ge=1, le=24),
    category: Optional[str] = None,
):
    _validate_user(user_id)
    return {
        "user_id": user_id,
        "algorithm": "popularity",
        "items": engine.recommend_popularity(user_id=user_id, limit=limit, category=category),
    }


@app.get("/api/recommendations/{user_id}/hybrid")
def get_hybrid_recommendations(user_id: int, limit: int = Query(default=8, ge=1, le=24)):
    _validate_user(user_id)
    return {
        "user_id": user_id,
        "algorithm": "hybrid",
        "items": engine.recommend_hybrid(user_id=user_id, limit=limit),
    }
