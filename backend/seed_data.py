import argparse
import random
from datetime import datetime, timedelta, timezone
from typing import Optional

import numpy as np
from psycopg2.extras import execute_values

from config import DATABASE_URL
from database import get_connection, get_db_backend, get_table_counts, init_db

SEED = 42
NUM_PRODUCTS = 500
NUM_USERS = 200
NUM_ACTIVE_USERS = 198  # Users 199 and 200 intentionally have 0 interactions for cold-start testing
NUM_INTERACTIONS = 100_000

CATEGORY_TEMPLATES = {
    "Electronics": {
        "brands": ["Voltix", "Aether", "NexaTech", "Lumina", "PulseAudio", "CoreWave"],
        "items": [
            "Wireless Earbuds", "Bluetooth Speaker", "Mechanical Keyboard", "USB-C Hub",
            "4K Webcam", "Smartwatch", "Noise-Canceling Headphones", "Portable SSD",
            "Gaming Mouse", "LED Monitor Light", "Power Bank", "Smart Plug",
        ],
        "adjectives": ["Pro", "Ultra", "Compact", "Studio", "Ergonomic", "Fast-Charge", "Air"],
        "tags": ["wireless", "tech", "portable", "usb-c", "smart", "audio", "gaming"],
        "price_range": (19.99, 349.99),
    },
    "Home & Kitchen": {
        "brands": ["HearthCraft", "PureBrew", "NestWell", "ChefLine", "AeroHome", "CozyLiving"],
        "items": [
            "Espresso Maker", "Air Fryer", "Cast Iron Skillet", "Electric Kettle",
            "Memory Foam Pillow", "Ceramic Mug Set", "Vacuum Sealer", "Chef Knife",
            "French Press", "Aroma Diffuser", "Bamboo Cutting Board", "Smart Scale",
        ],
        "adjectives": ["Artisan", "Stainless", "Precision", "Eco", "Compact", "Classic", "Deluxe"],
        "tags": ["kitchen", "home", "cooking", "coffee", "minimalist", "durable", "eco"],
        "price_range": (14.99, 249.99),
    },
    "Fashion": {
        "brands": ["UrbanThread", "NordicWear", "Verve", "CanvasCo", "Solstice", "Stride"],
        "items": [
            "Denim Jacket", "Running Sneakers", "Merino Sweater", "Canvas Backpack",
            "Polarized Sunglasses", "Leather Belt", "Linen Shirt", "Chino Pants",
            "Rain Parka", "Wool Scarf", "Crossbody Bag", "Cotton Hoodie",
        ],
        "adjectives": ["Tailored", "Lightweight", "Vintage", "All-Weather", "Everyday", "Slim", "Relaxed"],
        "tags": ["apparel", "casual", "streetwear", "comfort", "outdoor", "classic", "travel"],
        "price_range": (24.99, 189.99),
    },
    "Books": {
        "brands": ["NorthStar Press", "Beacon Books", "Apex Publishing", "Harbor House", "Prism"],
        "items": [
            "Python Data Handbook", "Clean System Design", "Modern Culinary Arts",
            "History of Innovation", "Mindful Productivity", "Sci-Fi Anthology",
            "World Atlas", "Behavioral Economics", "Urban Sketching Guide", "Stoic Reflections",
        ],
        "adjectives": ["Illustrated", "Complete", "Revised", "Essential", "Pocket", "Hardcover", "Practical"],
        "tags": ["reading", "nonfiction", "tech", "fiction", "learning", "guide", "reference"],
        "price_range": (11.99, 59.99),
    },
    "Sports & Outdoors": {
        "brands": ["PeakTrail", "SummitGear", "HydroFlow", "Kinetic", "TerraFit", "AeroSport"],
        "items": [
            "Yoga Mat", "Insulated Water Bottle", "Trekking Poles", "Resistance Bands Set",
            "Camping Lantern", "Cycling Helmet", "Foam Roller", "Hydration Pack",
            "Adjustable Dumbbell", "Jump Rope", "Hammock", "Dry Bag",
        ],
        "adjectives": ["All-Terrain", "Ultra-Light", "Grip-Pro", "Thermal", "Heavy-Duty", "Trail"],
        "tags": ["fitness", "outdoor", "hiking", "yoga", "training", "camping", "gear"],
        "price_range": (12.99, 199.99),
    },
    "Beauty & Personal Care": {
        "brands": ["Botanica", "GlowLab", "PureDerm", "VelvetLeaf", "ClearSkin", "Oasis"],
        "items": [
            "Vitamin C Serum", "Hydrating Moisturizer", "Charcoal Cleanser", "Sunscreen SPF 50",
            "Beard Grooming Kit", "Silk Hair Mask", "Lip Balm Trio", "Electric Toothbrush",
            "Mineral Clay Mask", "Body Scrub", "Hand Cream", "Essential Oil Set",
        ],
        "adjectives": ["Organic", "Gentle", "Daily", "Soothing", "Nourishing", "Botanical", "Calming"],
        "tags": ["skincare", "grooming", "organic", "daily", "wellness", "hydrating", "vegan"],
        "price_range": (9.99, 89.99),
    },
    "Toys & Games": {
        "brands": ["PlayForge", "BrainSpark", "BrickWorks", "TableTopia", "WonderLab", "PuzzleCo"],
        "items": [
            "Strategy Board Game", "1000-Piece Puzzle", "STEM Robotics Kit", "Card Game",
            "Wooden Chess Set", "Building Blocks Kit", "RC Stunt Car", "Trivia Deck",
            "Origami Craft Set", "3D Metal Model", "Family Dice Game", "Magnetic Tiles",
        ],
        "adjectives": ["Deluxe", "Family", "Creative", "Collector", "Interactive", "Travel", "Classic"],
        "tags": ["games", "puzzle", "stem", "family", "strategy", "creative", "gift"],
        "price_range": (12.99, 129.99),
    },
    "Office & Stationery": {
        "brands": ["DeskCraft", "InkWell", "MonoLine", "FocusPad", "GridNote", "ErgoDesk"],
        "items": [
            "Fountain Pen", "Dotted Notebook", "Laptop Stand", "Desk Organizer",
            "Gel Pen Pack", "Monitor Riser", "Wireless Presenter", "Whiteboard Kit",
            "Ergonomic Wrist Rest", "Cable Management Tray", "Bookends", "Planner",
        ],
        "adjectives": ["Minimalist", "Aluminum", "Archival", "Executive", "Modular", "Sleek", "Compact"],
        "tags": ["office", "desk", "writing", "productivity", "ergonomic", "stationery", "work"],
        "price_range": (8.99, 149.99),
    },
}

FIRST_NAMES = [
    "Alex", "Jordan", "Taylor", "Morgan", "Casey", "Riley", "Avery", "Quinn",
    "Maya", "Liam", "Noah", "Ethan", "Sophia", "Olivia", "Chloe", "Lucas",
    "Aria", "Zoe", "Mateo", "Priya", "Rohan", "Ananya", "Elena", "Daniel",
]

LAST_NAMES = [
    "Patel", "Kim", "Nguyen", "Garcia", "Miller", "Chen", "Smith", "Johnson",
    "Brown", "Williams", "Davis", "Wilson", "Lopez", "Sharma", "Lee", "Walker",
    "Hall", "Young", "Allen", "King",
]


def generate_synthetic_data():
    rng = random.Random(SEED)
    np_rng = np.random.default_rng(SEED)
    categories = list(CATEGORY_TEMPLATES.keys())

    # 1. Generate 500 products
    products = []
    product_categories = {}
    for pid in range(1, NUM_PRODUCTS + 1):
        cat = categories[(pid - 1) % len(categories)]
        tpl = CATEGORY_TEMPLATES[cat]
        brand = rng.choice(tpl["brands"])
        adj = rng.choice(tpl["adjectives"])
        item = rng.choice(tpl["items"])
        series = f"S{(pid % 9) + 1}"
        name = f"{brand} {adj} {item} {series}"

        chosen_tags = rng.sample(tpl["tags"], k=3)
        description = (
            f"{name} in {cat}. Designed for {chosen_tags[0]} and {chosen_tags[1]} use, "
            f"featuring {adj.lower()} build quality and reliable {chosen_tags[2]} performance."
        )
        low, high = tpl["price_range"]
        price = round(rng.uniform(low, high), 2)
        products.append({
            "id": pid,
            "name": name,
            "category": cat,
            "description": description,
            "price": price,
            "avg_rating": 0.0,
            "rating_count": 0,
            "tags": ",".join(chosen_tags),
        })
        product_categories[pid] = cat

    # Index product IDs by category for realistic preference-based interactions
    products_by_cat = {cat: [] for cat in categories}
    for pid, cat in product_categories.items():
        products_by_cat[cat].append(pid)

    # 2. Generate 200 demo users
    users = []
    user_prefs = {}
    for uid in range(1, NUM_USERS + 1):
        first = FIRST_NAMES[(uid - 1) % len(FIRST_NAMES)]
        last = LAST_NAMES[((uid - 1) // len(FIRST_NAMES)) % len(LAST_NAMES)]
        display_name = f"{first} {last}"
        username = f"{first.lower()}.{last.lower()}.{uid}"
        prefs = rng.sample(categories, k=rng.randint(1, 3))
        if uid > NUM_ACTIVE_USERS:
            bio = "New user account with no interaction history yet (cold-start demo)."
        else:
            bio = f"Interested in {', '.join(prefs)}."
        users.append({
            "id": uid,
            "username": username,
            "display_name": display_name,
            "preferred_categories": ",".join(prefs),
            "bio": bio,
        })
        user_prefs[uid] = prefs

    # 3. Generate 100,000 user interactions across active users (1..198)
    # Popularity skew so popularity-based and collaborative filtering have realistic signal
    pop_weights = np_rng.pareto(a=1.5, size=NUM_PRODUCTS) + 1.0
    pop_weights /= pop_weights.sum()

    interaction_types = ["view", "like", "dislike", "rating", "purchase"]
    interaction_probs = [0.48, 0.20, 0.06, 0.16, 0.10]

    base_time = datetime(2026, 12, 7, 12, 0, 0, tzinfo=timezone.utc)
    interactions = []
    rating_sums = {pid: 0.0 for pid in range(1, NUM_PRODUCTS + 1)}
    rating_counts = {pid: 0 for pid in range(1, NUM_PRODUCTS + 1)}

    # Precompute category product arrays for fast sampling
    cat_arrays = {cat: np.array(pids) for cat, pids in products_by_cat.items()}
    cat_probs = {}
    for cat, pids in products_by_cat.items():
        w = np.array([pop_weights[pid - 1] for pid in pids])
        cat_probs[cat] = w / w.sum()

    all_pids = np.arange(1, NUM_PRODUCTS + 1)

    # Batch-sample user IDs, interaction types, and timestamps
    sampled_uids = np_rng.integers(1, NUM_ACTIVE_USERS + 1, size=NUM_INTERACTIONS)
    sampled_types = np_rng.choice(interaction_types, size=NUM_INTERACTIONS, p=interaction_probs)
    sampled_in_pref = np_rng.random(size=NUM_INTERACTIONS) < 0.72
    sampled_seconds_ago = np_rng.integers(0, 90 * 24 * 3600, size=NUM_INTERACTIONS)

    for i in range(NUM_INTERACTIONS):
        uid = int(sampled_uids[i])
        itype = str(sampled_types[i])
        if sampled_in_pref[i]:
            pref_cat = rng.choice(user_prefs[uid])
            pid = int(np_rng.choice(cat_arrays[pref_cat], p=cat_probs[pref_cat]))
        else:
            pid = int(np_rng.choice(all_pids, p=pop_weights))

        rating = None
        if itype in ("rating", "purchase"):
            # Higher rating when product matches user's preferred category
            in_pref = product_categories[pid] in user_prefs[uid]
            mean_r = 4.2 if in_pref else 3.1
            raw_r = float(np.clip(np_rng.normal(loc=mean_r, scale=0.8), 1.0, 5.0))
            rating = round(raw_r * 2) / 2.0  # 0.5 increments
            rating_sums[pid] += rating
            rating_counts[pid] += 1

        ts = (base_time - timedelta(seconds=int(sampled_seconds_ago[i]))).isoformat()
        interactions.append((uid, pid, itype, rating, ts))

    # Update product avg_rating and rating_count from interactions
    for p in products:
        pid = p["id"]
        cnt = rating_counts[pid]
        p["rating_count"] = cnt
        p["avg_rating"] = round(rating_sums[pid] / cnt, 2) if cnt > 0 else 0.0

    return products, users, interactions


def seed_database(database_url: Optional[str] = None, reset: bool = True) -> dict[str, int]:
    init_db(database_url)
    backend = get_db_backend(database_url)

    if not reset:
        existing = get_table_counts(database_url)
        if existing["products"] == NUM_PRODUCTS and existing["demo_users"] == NUM_USERS:
            return existing

    products, users, interactions = generate_synthetic_data()

    with get_connection(database_url) as conn:
        cur = conn.cursor()
        if reset:
            if backend == "postgres":
                cur.execute("TRUNCATE TABLE user_interactions, demo_users, products RESTART IDENTITY CASCADE;")
            else:
                cur.execute("DELETE FROM user_interactions;")
                cur.execute("DELETE FROM demo_users;")
                cur.execute("DELETE FROM products;")
                cur.execute("DELETE FROM sqlite_sequence WHERE name='user_interactions';")

        product_rows = [
            (
                p["id"],
                p["name"],
                p["category"],
                p["description"],
                p["price"],
                p["avg_rating"],
                p["rating_count"],
                p["tags"],
            )
            for p in products
        ]
        user_rows = [
            (
                u["id"],
                u["username"],
                u["display_name"],
                u["preferred_categories"],
                u["bio"],
            )
            for u in users
        ]

        if backend == "postgres":
            execute_values(
                cur,
                "INSERT INTO products (id, name, category, description, price, avg_rating, rating_count, tags) VALUES %s",
                product_rows,
                page_size=500,
            )
            execute_values(
                cur,
                "INSERT INTO demo_users (id, username, display_name, preferred_categories, bio) VALUES %s",
                user_rows,
                page_size=200,
            )
            execute_values(
                cur,
                "INSERT INTO user_interactions (user_id, product_id, interaction_type, rating, created_at) VALUES %s",
                interactions,
                page_size=5000,
            )
        else:
            cur.executemany(
                "INSERT INTO products (id, name, category, description, price, avg_rating, rating_count, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                product_rows,
            )
            cur.executemany(
                "INSERT INTO demo_users (id, username, display_name, preferred_categories, bio) VALUES (?, ?, ?, ?, ?)",
                user_rows,
            )
            cur.executemany(
                "INSERT INTO user_interactions (user_id, product_id, interaction_type, rating, created_at) VALUES (?, ?, ?, ?, ?)",
                interactions,
            )

    return get_table_counts(database_url)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed SmartReco synthetic dataset.")
    parser.add_argument(
        "--database-url",
        default=None,
        help="Optional PostgreSQL/Supabase connection string (overrides DATABASE_URL env var).",
    )
    parser.add_argument(
        "--no-reset",
        action="store_true",
        help="Skip seeding if expected counts already exist.",
    )
    args = parser.parse_args()

    target_url = args.database_url if args.database_url is not None else DATABASE_URL
    backend_name = get_db_backend(target_url)
    print(f"Seeding SmartReco database ({backend_name})...")
    counts = seed_database(database_url=target_url, reset=not args.no_reset)
    print("Seed complete. Record counts:", counts)
