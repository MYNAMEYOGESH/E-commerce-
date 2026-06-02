"""
generate_dataset.py – Sanskriti Boutique Dataset Generator

Generates ecommerce_dataset.csv with synthetic product interactions.
Images are mapped from /uploads/products/{category}/ local storage.
If no local images exist yet, a placeholder relative URL is used.
"""

import csv
import random
import os

BASE_DIR     = os.path.dirname(os.path.abspath(__file__))
UPLOADS_ROOT = os.path.join(BASE_DIR, 'uploads', 'products')

# Configuration
NUM_INTERACTIONS = 5000
NUM_USERS        = 500
NUM_PRODUCTS     = 1200

# ── Catalog ────────────────────────────────────────────────────────────────────
GENDERS = ["Women", "Men", "Kids"]
CATEGORIES = {
    "Women": ["Saree", "Lehenga", "Kurti", "Anarkali", "Suits", "Dupattas"],
    "Men":   ["Shirts", "Kurtas", "Sherwani", "T-Shirts", "Jeans", "Trousers"],
    "Kids":  ["Boys Wear", "Girls Wear", "Ethnic Kids", "Casual Wear", "School Wear"],
}
FABRICS   = ["Cotton", "Silk", "Georgette", "Chiffon", "Linen", "Denim", "Velvet", "Organza"]
COLORS    = ["Red", "Blue", "Green", "Yellow", "Black", "White", "Pink", "Maroon", "Gold", "Navy"]
OCCASIONS = ["Wedding", "Casual", "Festive", "Party", "Formal"]
BRANDS    = ["Sanskriti", "Biba", "Manyavar", "FabIndia", "Aurelia", "W", "Allen Solly", "Peter England"]
KIDS_AGES = ["0-2 years", "3-5 years", "6-10 years", "11-15 years"]
SIZES = {
    "Women": ["XS", "S", "M", "L", "XL", "Free Size"],
    "Men":   ["S", "M", "L", "XL", "XXL", "30", "32", "34"],
    "Kids":  ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-12Y"],
}

# ── Build local image pool per category ────────────────────────────────────────
IMAGE_EXTS = ('.jpg', '.jpeg', '.png', '.webp')

def load_images_for_category(gender: str) -> list:
    folder = os.path.join(UPLOADS_ROOT, gender.lower())
    if not os.path.exists(folder):
        return []
    files = [f for f in os.listdir(folder) if f.lower().endswith(IMAGE_EXTS)]
    # Return relative URL paths like /uploads/products/women/red_lehenga.jpg
    return [f'/uploads/products/{gender.lower()}/{f}' for f in files]

category_images = {g: load_images_for_category(g) for g in GENDERS}
# Fallback pool if no local images yet
all_local_images = [img for imgs in category_images.values() for img in imgs]

def pick_image(gender: str, sub_category: str, color: str) -> str:
    """Pick a local image for the product, preferring same category."""
    pool = category_images.get(gender, [])
    if not pool:
        pool = all_local_images
    if not pool:
        # No local images at all – use a placeholder path that will be populated later
        return f'/uploads/products/{gender.lower()}/placeholder.jpg'
    return random.choice(pool)

total_local = sum(len(v) for v in category_images.values())
print(f"Local images found: {total_local}  (women={len(category_images['Women'])}, "
      f"men={len(category_images['Men'])}, kids={len(category_images['Kids'])})")

# ── Generate Products ──────────────────────────────────────────────────────────
def generate_products(n: int) -> list:
    products = []
    for pid in range(1, n + 1):
        gender       = random.choice(GENDERS)
        sub_category = random.choice(CATEGORIES[gender])
        fabric       = random.choice(FABRICS)
        color        = random.choice(COLORS)
        occasion     = random.choice(OCCASIONS)
        brand        = random.choice(BRANDS)

        if gender == "Kids":
            age_group = random.choice(KIDS_AGES)
            size      = random.choice(SIZES["Kids"])
        else:
            age_group = ""
            size = (random.choice(["30", "32", "34", "36"])
                    if sub_category in ["Jeans", "Trousers"]
                    else random.choice(SIZES[gender]))

        name = f"{brand} {color} {fabric} {sub_category}"
        desc = (f"Premium {fabric} {sub_category.lower()} perfect for "
                f"{occasion.lower()} occasions. Featured in elegant {color.lower()}.")

        base_price = random.randint(500, 5000)
        if sub_category in ["Sherwani", "Lehenga", "Saree"]:
            base_price = random.randint(3000, 25000)
        if gender == "Kids":
            base_price = random.randint(300, 2000)

        discount = random.choice([0, 10, 15, 20, 30, 50])

        # 5% noise
        if random.random() < 0.05: brand  = ""
        if random.random() < 0.05: fabric = ""

        image_url = pick_image(gender, sub_category, color)

        products.append({
            "product_id":          pid,
            "product_name":        name,
            "gender_category":     gender,
            "sub_category":        sub_category,
            "price":               base_price,
            "product_description": desc,
            "fabric":              fabric,
            "color":               color,
            "occasion":            occasion,
            "size":                size,
            "age_group":           age_group,
            "brand":               brand,
            "discount_percentage": discount,
            "image_url":           image_url,
        })
    return products

products = generate_products(NUM_PRODUCTS)

# ── Generate Interactions ──────────────────────────────────────────────────────
out_path = os.path.join(BASE_DIR, 'ecommerce_dataset.csv')
with open(out_path, mode='w', newline='', encoding='utf-8') as f:
    writer = csv.writer(f)
    headers = [
        "user_id", "product_id", "product_name", "gender_category", "sub_category",
        "price", "rating", "purchase_history", "wishlist", "product_description",
        "fabric", "color", "occasion", "size", "age_group", "brand",
        "discount_percentage", "image_url",
    ]
    writer.writerow(headers)

    for _ in range(NUM_INTERACTIONS):
        user_id = random.randint(1, NUM_USERS)
        prod    = random.choice(products)

        purchased = random.choices([0, 1], weights=[0.7, 0.3])[0]
        if purchased:
            wishlist = random.choices([0, 1], weights=[0.9, 0.1])[0]
            rating   = random.choices([4, 5, 3, 1, 2, ''], weights=[0.4, 0.4, 0.1, 0.02, 0.03, 0.05])[0]
        else:
            wishlist = random.choices([0, 1], weights=[0.6, 0.4])[0]
            rating   = random.choices(['', 1, 2, 3, 4, 5], weights=[0.8, 0.05, 0.05, 0.05, 0.02, 0.03])[0]

        writer.writerow([
            user_id, prod["product_id"], prod["product_name"], prod["gender_category"],
            prod["sub_category"], prod["price"], rating, purchased, wishlist,
            prod["product_description"], prod["fabric"], prod["color"], prod["occasion"],
            prod["size"], prod["age_group"], prod["brand"], prod["discount_percentage"],
            prod["image_url"],
        ])

print(f"Dataset generated: {out_path}  ({NUM_INTERACTIONS} interactions, {NUM_PRODUCTS} products)")
