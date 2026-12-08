from datetime import datetime, timezone
import logging
import re
from threading import Lock
from typing import Optional

import numpy as np
import pandas as pd
import psycopg2.extensions
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from database import get_connection

logger = logging.getLogger("smartreco")

MIN_COLLAB_INTERACTIONS = 3
MIN_COLLAB_NEIGHBORS = 2
MIN_COLLAB_SIM_SUM = 0.05

INTERACTION_WEIGHTS = {
    "view": 0.5,
    "like": 2.5,
    "dislike": -3.0,
    "purchase": 4.0,
}


def _minmax(arr: np.ndarray) -> np.ndarray:
    if arr.size == 0:
        return arr
    mn = float(arr.min())
    mx = float(arr.max())
    if mx - mn < 1e-9:
        return np.zeros_like(arr, dtype=np.float32)
    return ((arr - mn) / (mx - mn)).astype(np.float32)


class RecommendationEngine:
    """Lazy-loaded, memory-efficient recommendation engine for SmartReco."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._loaded = False
        self._warmup_started = False
        self.products_df: pd.DataFrame = pd.DataFrame()
        self.users_df: pd.DataFrame = pd.DataFrame()
        self.pid_to_idx: dict[int, int] = {}
        self.uid_to_idx: dict[int, int] = {}
        self.item_sim_matrix: np.ndarray = np.empty((0, 0), dtype=np.float32)
        self.user_item_matrix: np.ndarray = np.empty((0, 0), dtype=np.float32)
        self.user_sim_matrix: np.ndarray = np.empty((0, 0), dtype=np.float32)
        self.popularity_scores: np.ndarray = np.empty(0, dtype=np.float32)
        self.interaction_counts: np.ndarray = np.empty(0, dtype=np.int32)
        self.user_disliked: dict[int, set[int]] = {}
        self.user_interacted: dict[int, set[int]] = {}

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    def warmup_safely(self) -> None:
        """Pre-warm recommendation matrices without crashing startup on transient DB errors."""
        if self._loaded or self._warmup_started:
            return
        self._warmup_started = True
        try:
            self.ensure_loaded()
        except Exception as exc:
            logger.warning("Background warmup deferred due to DB error: %s", exc)
            self._warmup_started = False

    def ensure_loaded(self, force_reload: bool = False) -> None:
        if self._loaded and not force_reload:
            return
        with self._lock:
            if self._loaded and not force_reload:
                return
            self._load_and_prepare()
            self._loaded = True

    def _load_and_prepare(self) -> None:
        weight_case = """
            CASE
                WHEN interaction_type = 'rating' AND rating IS NOT NULL THEN rating - 2.5
                WHEN interaction_type = 'purchase' AND rating IS NOT NULL THEN 3.0 + (rating - 2.5)
                WHEN interaction_type = 'view' THEN 0.5
                WHEN interaction_type = 'like' THEN 2.5
                WHEN interaction_type = 'dislike' THEN -3.0
                WHEN interaction_type = 'purchase' THEN 4.0
                ELSE 0.5
            END
        """
        pop_case = f"""
            CASE
                WHEN interaction_type = 'dislike' THEN 0.0
                WHEN ({weight_case}) < 0.25 THEN 0.25
                ELSE ({weight_case})
            END
        """

        with get_connection() as conn:
            cur = conn.cursor()
            cur.execute(
                "SELECT id, name, category, description, price, avg_rating, rating_count, tags FROM products ORDER BY id"
            )
            products_rows = [dict(r) for r in cur.fetchall()]

            cur.execute(
                "SELECT id, username, display_name, preferred_categories, bio FROM demo_users ORDER BY id"
            )
            users_rows = [dict(r) for r in cur.fetchall()]

            # Use a plain tuple cursor and SQL aggregation to minimize network & memory overhead
            agg_cur = (
                conn.cursor(cursor_factory=psycopg2.extensions.cursor)
                if hasattr(conn, "encoding")
                else conn.cursor()
            )
            agg_cur.execute(
                f"""
                SELECT
                    user_id,
                    product_id,
                    SUM({weight_case}) AS ui_weight,
                    SUM({pop_case}) AS pop_weight,
                    MAX(CASE WHEN interaction_type = 'dislike' THEN 1 ELSE 0 END) AS has_dislike,
                    COUNT(*) AS cnt
                FROM user_interactions
                GROUP BY user_id, product_id
                """
            )
            agg_rows = agg_cur.fetchall()

        self.products_df = pd.DataFrame(products_rows)
        self.users_df = pd.DataFrame(users_rows)

        if self.products_df.empty or self.users_df.empty:
            return

        n_products = len(self.products_df)
        n_users = len(self.users_df)

        self.pid_to_idx = {int(pid): idx for idx, pid in enumerate(self.products_df["id"])}
        self.uid_to_idx = {int(uid): idx for idx, uid in enumerate(self.users_df["id"])}

        # 1. Content-Based TF-IDF similarity matrix (500 x 500)
        corpus = (
            self.products_df["category"].fillna("")
            + " "
            + self.products_df["tags"].fillna("").str.replace(",", " ", regex=False)
            + " "
            + self.products_df["name"].fillna("")
            + " "
            + self.products_df["description"].fillna("")
        )
        vectorizer = TfidfVectorizer(stop_words="english", max_features=2000)
        tfidf_matrix = vectorizer.fit_transform(corpus)
        self.item_sim_matrix = cosine_similarity(tfidf_matrix).astype(np.float32)

        # 2. User-Item interaction matrix and Popularity counts from aggregated rows
        ui_mat = np.zeros((n_users, n_products), dtype=np.float32)
        pop_raw = np.zeros(n_products, dtype=np.float32)
        inter_counts = np.zeros(n_products, dtype=np.int32)
        user_disliked: dict[int, set[int]] = {}
        user_interacted: dict[int, set[int]] = {}

        for row in agg_rows:
            uid = int(row[0])
            pid = int(row[1])
            u_idx = self.uid_to_idx.get(uid)
            p_idx = self.pid_to_idx.get(pid)
            if u_idx is None or p_idx is None:
                continue

            ui_mat[u_idx, p_idx] = float(row[2])
            pop_raw[p_idx] += float(row[3])
            inter_counts[p_idx] += int(row[5])
            user_interacted.setdefault(uid, set()).add(pid)
            if int(row[4]) == 1:
                user_disliked.setdefault(uid, set()).add(pid)

        self.user_item_matrix = ui_mat
        self.user_sim_matrix = cosine_similarity(ui_mat).astype(np.float32)
        np.fill_diagonal(self.user_sim_matrix, 0.0)

        # Combine interaction volume with average rating quality
        avg_ratings = self.products_df["avg_rating"].to_numpy(dtype=np.float32)
        rating_counts = self.products_df["rating_count"].to_numpy(dtype=np.float32)
        quality_boost = avg_ratings * np.log1p(rating_counts)
        self.popularity_scores = _minmax(0.65 * _minmax(pop_raw) + 0.35 * _minmax(quality_boost))
        self.interaction_counts = inter_counts
        self.user_disliked = user_disliked
        self.user_interacted = user_interacted

    def _format_product(self, p_idx: int, score: float, reason: str) -> dict:
        row = self.products_df.iloc[p_idx]
        return {
            "id": int(row["id"]),
            "name": str(row["name"]),
            "category": str(row["category"]),
            "description": str(row["description"]),
            "price": float(row["price"]),
            "avg_rating": float(row["avg_rating"]),
            "rating_count": int(row["rating_count"]),
            "tags": [t for t in str(row["tags"]).split(",") if t],
            "score": round(float(score), 4),
            "reason": reason,
        }

    def _disliked_indices(self, user_id: Optional[int]) -> set[int]:
        if user_id is None:
            return set()
        return {
            self.pid_to_idx[pid]
            for pid in self.user_disliked.get(user_id, set())
            if pid in self.pid_to_idx
        }

    def _interacted_indices(self, user_id: Optional[int]) -> set[int]:
        if user_id is None:
            return set()
        return {
            self.pid_to_idx[pid]
            for pid in self.user_interacted.get(user_id, set())
            if pid in self.pid_to_idx
        }

    def _user_preferred_categories(self, user_id: int) -> list[str]:
        u_idx = self.uid_to_idx.get(user_id)
        if u_idx is None:
            return []
        raw = str(self.users_df.iloc[u_idx]["preferred_categories"] or "")
        return [c.strip() for c in raw.split(",") if c.strip()]

    def has_history(self, user_id: int) -> bool:
        return len(self.user_interacted.get(user_id, set())) > 0

    def recommend_popularity(
        self,
        user_id: Optional[int] = None,
        limit: int = 8,
        category: Optional[str] = None,
    ) -> list[dict]:
        self.ensure_loaded()
        if self.products_df.empty:
            return []

        disliked = self._disliked_indices(user_id)
        scores = self.popularity_scores.copy()

        if category and category != "All":
            mask = (self.products_df["category"] == category).to_numpy()
            scores = np.where(mask, scores, -1.0)

        for idx in disliked:
            scores[idx] = -1.0

        top_indices = np.argsort(scores)[::-1]
        results = []
        for idx in top_indices:
            if scores[idx] < 0:
                continue
            row = self.products_df.iloc[idx]
            reason = (
                f"Popular in {row['category']} • {row['avg_rating']:.1f}★ "
                f"({int(row['rating_count'])} ratings, {int(self.interaction_counts[idx])} interactions)"
            )
            results.append(self._format_product(int(idx), float(scores[idx]), reason))
            if len(results) >= limit:
                break
        return results

    def _content_score_vector(self, user_id: int) -> tuple[np.ndarray, bool, Optional[str]]:
        """Returns (normalized_scores, is_cold_start, top_liked_product_name)."""
        u_idx = self.uid_to_idx.get(user_id)
        if u_idx is None:
            return self.popularity_scores.copy(), True, None

        user_vec = self.user_item_matrix[u_idx]
        pos_mask = user_vec > 0
        if not np.any(pos_mask):
            # Cold-start: boost products matching user's preferred categories if available
            prefs = self._user_preferred_categories(user_id)
            if prefs:
                cat_match = self.products_df["category"].isin(prefs).to_numpy(dtype=np.float32)
                cold_scores = _minmax(0.7 * cat_match + 0.3 * self.popularity_scores)
                return cold_scores, True, None
            return self.popularity_scores.copy(), True, None

        weights = np.where(pos_mask, user_vec, 0.0)
        raw_scores = weights @ self.item_sim_matrix
        top_anchor_idx = int(np.argmax(weights))
        anchor_name = str(self.products_df.iloc[top_anchor_idx]["name"])
        return _minmax(raw_scores), False, anchor_name

    def recommend_content_based(
        self,
        user_id: int,
        limit: int = 8,
        product_id: Optional[int] = None,
    ) -> list[dict]:
        self.ensure_loaded()
        if self.products_df.empty:
            return []

        if product_id is not None and product_id in self.pid_to_idx:
            p_idx = self.pid_to_idx[product_id]
            anchor_name = str(self.products_df.iloc[p_idx]["name"])
            scores = self.item_sim_matrix[p_idx].copy()
            scores[p_idx] = -1.0
            for idx in self._disliked_indices(user_id):
                scores[idx] = -1.0
            top_indices = np.argsort(scores)[::-1][:limit]
            return [
                self._format_product(
                    int(idx),
                    float(scores[idx]),
                    f"Similar attributes & description to {anchor_name}",
                )
                for idx in top_indices
                if scores[idx] >= 0
            ]

        scores, is_cold, anchor_name = self._content_score_vector(user_id)
        scores = scores.copy()
        for idx in self._interacted_indices(user_id):
            scores[idx] = -1.0

        top_indices = np.argsort(scores)[::-1]
        prefs = self._user_preferred_categories(user_id)
        results = []
        for idx in top_indices:
            if scores[idx] < 0:
                continue
            cat = str(self.products_df.iloc[idx]["category"])
            if is_cold:
                reason = (
                    f"Cold-start match for your {cat} interest"
                    if cat in prefs
                    else "Cold-start fallback: trending top-rated product"
                )
            else:
                reason = f"Similar to items you liked (e.g., {anchor_name})"
            results.append(self._format_product(int(idx), float(scores[idx]), reason))
            if len(results) >= limit:
                break
        return results

    def _collaborative_score_vector(self, user_id: int, top_k_users: int = 20) -> tuple[np.ndarray, bool]:
        u_idx = self.uid_to_idx.get(user_id)
        if u_idx is None or len(self.user_interacted.get(user_id, set())) < MIN_COLLAB_INTERACTIONS:
            prefs = self._user_preferred_categories(user_id)
            if prefs:
                cat_match = self.products_df["category"].isin(prefs).to_numpy(dtype=np.float32)
                return _minmax(0.6 * cat_match + 0.4 * self.popularity_scores), True
            return self.popularity_scores.copy(), True

        sims = self.user_sim_matrix[u_idx]
        pos_users = np.where(sims > 0.01)[0]
        if pos_users.size < MIN_COLLAB_NEIGHBORS:
            prefs = self._user_preferred_categories(user_id)
            if prefs:
                cat_match = self.products_df["category"].isin(prefs).to_numpy(dtype=np.float32)
                return _minmax(0.6 * cat_match + 0.4 * self.popularity_scores), True
            return self.popularity_scores.copy(), True

        top_neighbors = pos_users[np.argsort(sims[pos_users])[::-1][:top_k_users]]
        neighbor_sims = sims[top_neighbors]
        sim_sum = float(neighbor_sims.sum())
        if sim_sum < MIN_COLLAB_SIM_SUM:
            return self.popularity_scores.copy(), True

        raw_scores = (neighbor_sims @ self.user_item_matrix[top_neighbors]) / sim_sum
        return _minmax(raw_scores), False

    def recommend_collaborative(self, user_id: int, limit: int = 8) -> list[dict]:
        self.ensure_loaded()
        if self.products_df.empty:
            return []

        scores, is_cold = self._collaborative_score_vector(user_id)
        scores = scores.copy()
        for idx in self._interacted_indices(user_id):
            scores[idx] = -1.0

        prefs = self._user_preferred_categories(user_id)
        top_indices = np.argsort(scores)[::-1]
        results = []
        for idx in top_indices:
            if scores[idx] < 0:
                continue
            row = self.products_df.iloc[idx]
            if is_cold:
                reason = (
                    f"Fallback: matches your {row['category']} interest & store popularity (needs more overlap for peer filtering)"
                    if row["category"] in prefs
                    else f"Fallback: popular in {row['category']} (insufficient peer overlap yet)"
                )
            else:
                reason = f"Liked by shoppers with similar taste in {row['category']}"
            results.append(self._format_product(int(idx), float(scores[idx]), reason))
            if len(results) >= limit:
                break
        return results

    def get_user_strategy(self, user_id: int) -> dict:
        self.ensure_loaded()
        interacted_count = len(self.user_interacted.get(user_id, set()))
        prefs = self._user_preferred_categories(user_id)
        _, is_cold_c, anchor_name = self._content_score_vector(user_id)
        _, is_cold_cf = self._collaborative_score_vector(user_id)

        if interacted_count == 0:
            return {
                "status": "cold_start",
                "label": "New / Cold-Start",
                "strategy_name": "Interest & Popularity Fallback",
                "explanation": (
                    f"No interaction history yet. Using selected interests ({', '.join(prefs)}) and store popularity."
                    if prefs
                    else "No interaction history or interests yet. Using store-wide popularity."
                ),
                "signals_available": ["preferred_categories", "popularity"] if prefs else ["popularity"],
                "collaborative_active": False,
                "content_active": False,
            }
        if is_cold_cf:
            signals = ["content_based", "popularity"]
            if prefs:
                signals.append("preferred_categories")
            return {
                "status": "warming_up",
                "label": "Gradual Personalization",
                "strategy_name": "Content + Popularity (Peer Overlap Pending)",
                "explanation": (
                    f"Personalizing from your item interactions (e.g., {anchor_name}) and popularity. "
                    f"Collaborative filtering activates once ≥{MIN_COLLAB_INTERACTIONS} interactions overlap with ≥{MIN_COLLAB_NEIGHBORS} similar shoppers."
                ),
                "signals_available": signals,
                "collaborative_active": False,
                "content_active": not is_cold_c,
            }
        return {
            "status": "active",
            "label": "Active Profile",
            "strategy_name": "Full Hybrid (Content + Collaborative + Popularity)",
            "explanation": "All signals active: item similarity from your history, peer overlap from similar shoppers, and store popularity.",
            "signals_available": ["content_based", "collaborative", "popularity"],
            "collaborative_active": True,
            "content_active": True,
        }

    def recommend_hybrid(self, user_id: int, limit: int = 8) -> list[dict]:
        self.ensure_loaded()
        if self.products_df.empty:
            return []

        content_scores, is_cold_c, anchor_name = self._content_score_vector(user_id)
        collab_scores, is_cold_cf = self._collaborative_score_vector(user_id)
        pop_scores = self.popularity_scores

        if is_cold_c and is_cold_cf:
            hybrid = 0.45 * content_scores + 0.55 * pop_scores
        elif is_cold_cf:
            hybrid = 0.60 * content_scores + 0.40 * pop_scores
        else:
            hybrid = 0.40 * content_scores + 0.40 * collab_scores + 0.20 * pop_scores

        hybrid = hybrid.copy()
        for idx in self._interacted_indices(user_id):
            hybrid[idx] = -1.0

        prefs = self._user_preferred_categories(user_id)
        top_indices = np.argsort(hybrid)[::-1]
        results = []
        for idx in top_indices:
            if hybrid[idx] < 0:
                continue
            row = self.products_df.iloc[idx]
            if is_cold_c and is_cold_cf:
                reason = (
                    f"Matches your {row['category']} interest & trending ({row['avg_rating']:.1f}★)"
                    if row["category"] in prefs
                    else f"Cold-start popular pick in {row['category']} ({row['avg_rating']:.1f}★)"
                )
            elif is_cold_cf:
                reason = f"Matches your interest in {anchor_name} & store popularity ({row['avg_rating']:.1f}★)"
            else:
                reason = f"Best overall match combining your taste, peer activity & {row['avg_rating']:.1f}★ rating"
            results.append(self._format_product(int(idx), float(hybrid[idx]), reason))
            if len(results) >= limit:
                break
        return results

    def create_demo_user(self, display_name: str, preferred_categories: list[str]) -> dict:
        self.ensure_loaded()
        clean_name = " ".join(display_name.strip().split())
        if len(clean_name) < 2:
            raise ValueError("Display name must be at least 2 characters")

        valid_cats = set(self.products_df["category"].unique()) if not self.products_df.empty else set()
        clean_prefs = [c.strip() for c in preferred_categories if c.strip() in valid_cats]
        if not clean_prefs:
            raise ValueError("Select at least one valid product category")

        pref_str = ",".join(clean_prefs)
        bio = f"Interested in {', '.join(clean_prefs)}."
        slug = re.sub(r"[^a-z0-9]+", ".", clean_name.lower()).strip(".") or "user"

        with get_connection() as conn:
            cur = conn.cursor()
            cur.execute("SELECT COALESCE(MAX(id), 0) AS max_id FROM demo_users")
            row = cur.fetchone()
            next_id = int(row["max_id"] if isinstance(row, dict) else row[0]) + 1
            username = f"{slug}.{next_id}"
            cur.execute(
                """
                INSERT INTO demo_users (id, username, display_name, preferred_categories, bio)
                VALUES (%s, %s, %s, %s, %s)
                """
                if hasattr(conn, "encoding")
                else """
                INSERT INTO demo_users (id, username, display_name, preferred_categories, bio)
                VALUES (?, ?, ?, ?, ?)
                """,
                (next_id, username, clean_name, pref_str, bio),
            )

        with self._lock:
            new_row = pd.DataFrame(
                [
                    {
                        "id": next_id,
                        "username": username,
                        "display_name": clean_name,
                        "preferred_categories": pref_str,
                        "bio": bio,
                    }
                ]
            )
            self.users_df = pd.concat([self.users_df, new_row], ignore_index=True)
            new_u_idx = len(self.users_df) - 1
            self.uid_to_idx[next_id] = new_u_idx

            n_products = len(self.products_df)
            zero_row = np.zeros((1, n_products), dtype=np.float32)
            self.user_item_matrix = np.vstack([self.user_item_matrix, zero_row])

            n_users = len(self.users_df)
            new_sim = np.zeros((n_users, n_users), dtype=np.float32)
            new_sim[: n_users - 1, : n_users - 1] = self.user_sim_matrix
            self.user_sim_matrix = new_sim

        return {
            "id": next_id,
            "username": username,
            "display_name": clean_name,
            "preferred_categories": clean_prefs,
            "bio": bio,
            "interaction_count": 0,
            "likes_count": 0,
            "views_count": 0,
            "ratings_count": 0,
        }

    def record_interaction(
        self,
        user_id: int,
        product_id: int,
        interaction_type: str,
        rating: Optional[float] = None,
    ) -> dict:
        self.ensure_loaded()
        if user_id not in self.uid_to_idx:
            raise ValueError(f"Demo user {user_id} not found")
        if product_id not in self.pid_to_idx:
            raise ValueError(f"Product {product_id} not found")

        if interaction_type == "rating" and rating is None:
            rating = 4.0

        now_iso = datetime.now(timezone.utc).isoformat()
        with get_connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO user_interactions (user_id, product_id, interaction_type, rating, created_at)
                VALUES (%s, %s, %s, %s, %s)
                """
                if hasattr(conn, "encoding")
                else """
                INSERT INTO user_interactions (user_id, product_id, interaction_type, rating, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (user_id, product_id, interaction_type, rating, now_iso),
            )

            if interaction_type in ("rating", "purchase") and rating is not None:
                p_idx = self.pid_to_idx[product_id]
                old_count = int(self.products_df.at[p_idx, "rating_count"])
                old_avg = float(self.products_df.at[p_idx, "avg_rating"])
                new_count = old_count + 1
                new_avg = round(((old_avg * old_count) + float(rating)) / new_count, 2)
                cur.execute(
                    "UPDATE products SET avg_rating = %s, rating_count = %s WHERE id = %s"
                    if hasattr(conn, "encoding")
                    else "UPDATE products SET avg_rating = ?, rating_count = ? WHERE id = ?",
                    (new_avg, new_count, product_id),
                )
                self.products_df.at[p_idx, "avg_rating"] = new_avg
                self.products_df.at[p_idx, "rating_count"] = new_count

        # Update in-memory matrices incrementally so recommendations reflect immediately
        with self._lock:
            u_idx = self.uid_to_idx[user_id]
            p_idx = self.pid_to_idx[product_id]
            if interaction_type == "rating" and rating is not None:
                weight = float(rating) - 2.5
            elif interaction_type == "purchase" and rating is not None:
                weight = 3.0 + (float(rating) - 2.5)
            else:
                weight = INTERACTION_WEIGHTS.get(interaction_type, 0.5)

            self.user_item_matrix[u_idx, p_idx] += weight
            self.user_interacted.setdefault(user_id, set()).add(product_id)
            if interaction_type == "dislike":
                self.user_disliked.setdefault(user_id, set()).add(product_id)
            else:
                self.user_disliked.get(user_id, set()).discard(product_id)
            self.interaction_counts[p_idx] += 1

            # Recompute similarity only for the affected user row
            user_row = self.user_item_matrix[u_idx : u_idx + 1]
            sims = cosine_similarity(user_row, self.user_item_matrix)[0].astype(np.float32)
            sims[u_idx] = 0.0
            self.user_sim_matrix[u_idx] = sims
            self.user_sim_matrix[:, u_idx] = sims

        return {
            "status": "recorded",
            "user_id": user_id,
            "product_id": product_id,
            "interaction_type": interaction_type,
            "rating": rating,
            "created_at": now_iso,
        }


engine = RecommendationEngine()
