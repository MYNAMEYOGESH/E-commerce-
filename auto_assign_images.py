"""
auto_assign_images.py
─────────────────────────────────────────────────────────────────────────────
Scans the entire IMG/ folder, copies each image into the appropriate
uploads/products/<gender>/ directory based on simple keyword heuristics,
and updates every product row in database.sqlite with a local /uploads/ path.
If a product's gender matches a folder, the image is assigned in a round‑robin
fashion. Any images that cannot be classified default to the "women" folder.
"""

import os, shutil, sqlite3, re
from itertools import cycle

BASE      = os.path.dirname(os.path.abspath(__file__))
IMG_DIR   = os.path.join(BASE, "IMG")
UPL_ROOT  = os.path.join(BASE, "uploads", "products")
DB_PATH   = os.path.join(BASE, "database.sqlite")

# --------------------------------------------------------------------------
# 1. Gather all image files
# --------------------------------------------------------------------------
IMG_EXTS = ('.jpg', '.jpeg', '.png', '.webp')
all_images = [f for f in os.listdir(IMG_DIR) if f.lower().endswith(IMG_EXTS)]
print(f"Found {len(all_images)} image files in IMG/")

# --------------------------------------------------------------------------
# 2. Simple keyword tables for gender inference
# --------------------------------------------------------------------------
GENDER_KEYWORDS = {
    'women': ['women', 'female', 'lady', 'saree', 'lehenga', 'kurti', 'dupatta', 'accessories'],
    'men':   ['men', 'male', 'gentleman', 'kurta', 'sherwani', 'shirt', 'tshirt', 'jeans', 'trousers'],
    'kids':  ['kid', 'children', 'boy', 'girl', 'toddl', 'infant', 'toddler']
}

def infer_gender(fname: str) -> str:
    name = fname.lower()
    for gender, keys in GENDER_KEYWORDS.items():
        if any(k in name for k in keys):
            return gender
    return 'women'  # fallback

# --------------------------------------------------------------------------
# 3. Copy images to the appropriate uploads folder
# --------------------------------------------------------------------------
def safe_name(fname):
    name, ext = os.path.splitext(fname)
    name = re.sub(r'[^a-zA-Z0-9_-]', '_', name)
    name = re.sub(r'_+', '_', name).strip('_')[:80]
    return f"{name}{ext.lower()}"

copied = {}  # gender -> list of relative URLs
for img in all_images:
    gender = infer_gender(img)
    dest_dir = os.path.join(UPL_ROOT, gender)
    os.makedirs(dest_dir, exist_ok=True)
    clean = safe_name(img)
    src_path = os.path.join(IMG_DIR, img)
    dst_path = os.path.join(dest_dir, clean)
    if not os.path.exists(dst_path):
        shutil.copy2(src_path, dst_path)
    rel_url = f"/uploads/products/{gender}/{clean}"
    copied.setdefault(gender, []).append(rel_url)
    print(f"Copied {img} -> {rel_url}")

print("\nImages copied per gender:", {k: len(v) for k, v in copied.items()})

# --------------------------------------------------------------------------
# 4. Update the product catalog – round‑robin per gender folder
# --------------------------------------------------------------------------
conn = sqlite3.connect(DB_PATH)
cur = conn.cursor()
cur.execute('SELECT id, gender_category FROM products ORDER BY id')
products = cur.fetchall()

# Create iterators for each gender
iterators = {g: cycle(urls) for g, urls in copied.items() if urls}

updated = 0
for pid, gender_cat in products:
    gender_key = gender_cat.lower()
    if gender_key not in iterators:
        # fallback to any available iterator
        gender_key = next(iter(iterators))
    img_url = next(iterators[gender_key])
    cur.execute('UPDATE products SET image_url = ? WHERE id = ?', (img_url, pid))
    updated += 1
    print(f"[{pid}] → {img_url}")

conn.commit()
conn.close()
print(f"\nDone! Updated {updated} products with local image URLs.")
