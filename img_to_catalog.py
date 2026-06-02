"""
img_to_catalog.py
────────────────────────────────────────────────────────────────────────────
Reads the exact IMG folder structure:
  IMG/
    Women/   <category subfolder>/  <same name>/  *.jpg
    MEN/     <category subfolder>/  <same name>/  *.jpg
    kides/   <category subfolder>/  <same name>/  *.jpg

Maps every DB product category to the right source folder, copies images
into uploads/products/<gender>/<category>/  and updates database.sqlite
so every product has a fresh local image URL.
────────────────────────────────────────────────────────────────────────────
"""

import os, re, shutil, sqlite3
from itertools import cycle

BASE     = os.path.dirname(os.path.abspath(__file__))
IMG_DIR  = os.path.join(BASE, "IMG")
UPL_ROOT = os.path.join(BASE, "uploads", "products")
DB_PATH  = os.path.join(BASE, "database.sqlite")
IMG_EXTS = ('.jpg', '.jpeg', '.png', '.webp')

# ── Helper: sanitise filename ─────────────────────────────────────────────────
def safe(name, maxlen=80):
    stem, ext = os.path.splitext(name)
    stem = re.sub(r'[^a-zA-Z0-9_-]', '_', stem)
    stem = re.sub(r'_+', '_', stem).strip('_')[:maxlen]
    return f"{stem}{ext.lower()}"

# ── Step 1: Walk the deep IMG tree and collect images per category ─────────────
# The structure is: IMG/<Gender>/<Category - Google Search>/<Category - Google Search>/*.jpg
# We need to find the deepest folders that actually contain image files.

def collect_images_from_img():
    """Returns dict:  category_key -> [absolute file paths]"""
    catalog = {}

    for gender_dir in os.listdir(IMG_DIR):
        gender_path = os.path.join(IMG_DIR, gender_dir)
        if not os.path.isdir(gender_path):
            continue

        # Normalise gender label
        g = gender_dir.strip().lower()
        if g in ('women', 'woman'):
            gender_key = 'women'
        elif g in ('men', 'man', 'male'):
            gender_key = 'men'
        elif g in ('kides', 'kids', 'children', 'child'):
            gender_key = 'kids'
        else:
            gender_key = 'women'  # fallback

        # Walk up to 3 levels deep to find image files
        for root, dirs, files in os.walk(gender_path):
            imgs = [os.path.join(root, f) for f in files
                    if f.lower().endswith(IMG_EXTS)]
            if not imgs:
                continue

            # Determine category from the subfolder name
            rel = os.path.relpath(root, gender_path)   # e.g. "men Kurta - Google Search\men Kurta - Google Search"
            # Take the first path component (outermost subfolder name)
            first_part = rel.split(os.sep)[0].lower()

            cat_key = infer_category(first_part, gender_key)
            full_key = f"{gender_key}/{cat_key}"
            catalog.setdefault(full_key, []).extend(imgs)

    return catalog

def infer_category(folder_name: str, gender: str) -> str:
    """Map folder name to a clean category slug matching the DB."""
    f = folder_name.lower()

    # Kids
    if 'casual' in f:             return 'Casual_Wear'
    if 'ethnic kids' in f or 'ethnic kid' in f: return 'Ethnic_Kids'
    if 'girls' in f or 'girl' in f: return 'Girls_Wear'
    if 'boys' in f or 'boy' in f:   return 'Boys_Wear'
    if 'school' in f:             return 'School_Wear'
    if 'party' in f:              return 'Party_Wear_Kids'

    # Men
    if 'ethnic set' in f:         return 'Ethnic_Sets'
    if 'jean' in f:               return 'Jeans'
    if 'kurta' in f:              return 'Kurtas'
    if 'sherwani' in f:           return 'Sherwanis'
    if 'shirt' in f and 't-shirt' not in f: return 'Shirts'
    if 't-shirt' in f or 'tshirt' in f: return 'T-Shirts'
    if 'trouser' in f:            return 'Trousers'

    # Women
    if 'accessories' in f:        return 'Accessories'
    if 'dupatta' in f:            return 'Dupattas'
    if 'kurti' in f:              return 'Kurtis'
    if 'anarkali' in f:           return 'Kurtis'
    if 'lehenga' in f:            return 'Lehengas'
    if 'saree' in f:              return 'Sarees'
    if 'suit' in f:               return 'Suits'

    # Fallbacks by gender
    if gender == 'women': return 'Kurtis'
    if gender == 'men':   return 'Ethnic_Sets'
    return 'Casual_Wear'

# ── Step 2: Map DB categories to our catalog keys ────────────────────────────
# DB: (gender_category, category) -> catalog key
DB_CATEGORY_MAP = {
    # Women
    ('Women', 'Accessories'):  'women/Accessories',
    ('Women', 'Dupattas'):     'women/Dupattas',
    ('Women', 'Kurtis'):       'women/Kurtis',
    ('Women', 'Lehengas'):     'women/Lehengas',
    ('Women', 'Sarees'):       'women/Sarees',
    ('Women', 'Suits'):        'women/Suits',
    # Men
    ('Men', 'Ethnic Sets'):    'men/Ethnic_Sets',
    ('Men', 'Jeans'):          'men/Jeans',
    ('Men', 'Kurtas'):         'men/Kurtas',
    ('Men', 'Sherwani'):       'men/Sherwanis',
    ('Men', 'Sherwanis'):      'men/Sherwanis',
    ('Men', 'Shirts'):         'men/Shirts',
    ('Men', 'T-Shirts'):       'men/T-Shirts',
    ('Men', 'Trousers'):       'men/Trousers',
    # Kids
    ('Kids', 'Boys Wear'):     'kids/Boys_Wear',
    ('Kids', 'Casual Wear'):   'kids/Casual_Wear',
    ('Kids', 'Ethnic Kids'):   'kids/Ethnic_Kids',
    ('Kids', 'Ethnic Kids Wear'): 'kids/Ethnic_Kids',
    ('Kids', 'Girls Wear'):    'kids/Girls_Wear',
    ('Kids', 'Party Wear Kids'): 'kids/Party_Wear_Kids',
    ('Kids', 'School Wear'):   'kids/School_Wear',
}

# ── Main ─────────────────────────────────────────────────────────────────────
print("Scanning IMG folder structure...")
catalog = collect_images_from_img()

print("\nFound image pools:")
for key, imgs in catalog.items():
    print(f"  {key:35s}  {len(imgs):4d} images")

# ── Step 3: Copy images to uploads/products/<gender>/<category>/ ─────────────
print("\nCopying images to uploads/products/ ...")
copied_urls = {}   # catalog_key -> [relative /uploads/ URL]

for full_key, src_paths in catalog.items():
    gender, cat = full_key.split('/', 1)
    dest_dir = os.path.join(UPL_ROOT, gender, cat)
    os.makedirs(dest_dir, exist_ok=True)
    urls = []
    for src in src_paths:
        clean = safe(os.path.basename(src))
        dst = os.path.join(dest_dir, clean)
        if not os.path.exists(dst):
            shutil.copy2(src, dst)
        url = f"/uploads/products/{gender}/{cat}/{clean}"
        urls.append(url)
    copied_urls[full_key] = urls
    print(f"  {full_key:35s}  -> {len(urls)} files in uploads")

# ── Step 4: Build iterators and update DB ─────────────────────────────────────
print("\nUpdating database...")
conn = sqlite3.connect(DB_PATH)
cur  = conn.cursor()
cur.execute("SELECT id, name, gender_category, category FROM products ORDER BY id")
products = cur.fetchall()

# Build cycling iterators per catalog key
iterators = {k: cycle(v) for k, v in copied_urls.items() if v}

# Also build gender-level fallbacks
gender_fallbacks = {}
for key, urls in copied_urls.items():
    g = key.split('/')[0]
    gender_fallbacks.setdefault(g, []).extend(urls)
gender_iters = {g: cycle(urls) for g, urls in gender_fallbacks.items() if urls}

updated = 0
skipped = 0
for pid, name, gender_cat, category in products:
    db_key = (gender_cat, category)
    catalog_key = DB_CATEGORY_MAP.get(db_key)

    if catalog_key and catalog_key in iterators:
        img_url = next(iterators[catalog_key])
    else:
        # fallback to gender pool
        g = gender_cat.lower()
        if g in gender_iters:
            img_url = next(gender_iters[g])
        else:
            img_url = next(next(iter(gender_iters.values())))

    cur.execute("UPDATE products SET image_url = ? WHERE id = ?", (img_url, pid))
    updated += 1
    print(f"  [{pid:3d}] {name[:38]:38s}  =>  {img_url}")

conn.commit()
conn.close()

print(f"\nDone! {updated}/{len(products)} products updated with local category images.")
print("Restart the Node.js server to see the changes.")
