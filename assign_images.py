"""
assign_images.py
─────────────────────────────────────────────────────────────────────────────
Scans the IMG/ folder, picks the best real-product photos,
copies them into uploads/products/{category}/ with clean filenames,
then updates every product row in database.sqlite with a local /uploads/ path.

Categories mapped:
  Women  → Sarees, Suits, Lehengas, Kurtis, Dupattas, Accessories
  Men    → Kurtas, Sherwani, Shirts, T-Shirts, Jeans, Trousers, Ethnic Sets
  Kids   → Boys Wear, Girls Wear, Ethnic Kids, Casual Wear, School Wear
"""

import os, shutil, sqlite3, random

BASE      = os.path.dirname(os.path.abspath(__file__))
IMG_DIR   = os.path.join(BASE, "IMG")
UPL_ROOT  = os.path.join(BASE, "uploads", "products")
DB_PATH   = os.path.join(BASE, "database.sqlite")

# ── 1. Curated image lists from IMG/ (filename → category keyword) ────────────
# Each tuple: (filename, gender_hint)   gender_hint: 'women'|'men'|'kids'|'any'

CURATED = {
    "women": [
        # Sarees / ethnic women
        "imgi_164_south-indian-style-slub-cotton4-1688108605.jpg",
        "imgi_205_south-indian-style-slub-cotton15-1688108615.jpg",
        "imgi_220_Ultimate Guide to Indian Wedding Clothes for Men What to Wear_Blog 1.jpg",
        "imgi_212_10 Engagement Outfits for Men Balancing Style and Comfort_blog 2 copy.jpg",
        "imgi_146_Indian Attire for Men A Complete Guide_blog 2 copy.jpg",
        "imgi_138_Exploring All Kinds of Indian Menswear_blog 2 copy.jpg",
        "imgi_127_Exploring All Kinds of Indian Menswear_blog 2 copy.jpg",
        "imgi_139_Exploring All Kinds of Indian Menswear_D copy.jpg",
        "imgi_159_Exploring All Kinds of Indian Menswear_D copy.jpg",
        "imgi_244_Bright_Whites.jpg",
        "imgi_221_034___6788__1_17f77ea8-cf3b-475b-906a-f2d42f0baae1.jpg",
        "imgi_221_Shirts_4.jpg",
        "imgi_221_What2Wear-2.jpg",
        "imgi_195_Vintage-Edinburgh-Street-Style-Jan-22-Melody-Joy-Co-21.jpg",
        "imgi_200_1_f9af20f5-15a3-4861-94cb-5a36bf071e82.jpg",
        "imgi_156_1-1.jpg",
        "imgi_168_men-accessories-trends-gold-chains-1920x1121.jpg",
    ],
    "men": [
        # Kurtas / Sherwanis
        "imgi_173_SF_9027Peacock_1_4751e00c-5450-488d-9732-254df70b98c3.jpg",
        "imgi_180_navy-blue-resham-embroidered-knit-jodhpuri-suit-iw1547.jpg",
        "imgi_178_navy_suede_jodhpuri_suit_for_reception_167773657827_j_4808.jpg",
        "imgi_165_navy_suede_jodhpuri_suit_for_reception_167773657827_j_4808.jpg",
        "imgi_181_green-art-silk-achkan-sherwani--shmssmwd3098-u.jpg",
        "imgi_151_green-art-silk-achkan-sherwani--shmssmwd3098-u.jpg",
        "imgi_130_392dfc3VASMSH002MDnMMU001new_1.jpg",
        "imgi_135_392dfc3VASMSH002WHnMMU001new_1.jpg",
        "imgi_143_392dfc3VASMSHBL001nMMU001new_3.jpg",
        "imgi_133_TMKU9066NVYOS_1_1ced3570-f708-422e-89e7-1c53dc94d7d6_480x480.jpg",
        "imgi_134_TMBD9012KHAOS_6_0c303e3a-4938-45f8-88c6-3218c84bacf3_480x480.jpg",
        # Shirts / Casual
        "imgi_230_2601-ICM-POLO5912_1.jpg",
        "imgi_284_mens-casual-shirts.jpg",
        "imgi_218_mens-casual-wear.jpg",
        "imgi_240_Mens-Casual-Outing-Style.jpg",
        "imgi_132_great-indian-men-shirt-mydesignation-8730273.jpg",
        "imgi_238_men-s-blue-casual-pants-617401-1703671021-4.jpg",
        # Street / Formal
        "imgi_225_Casual-Tailoring_Mobile_Final.jpg",
        "imgi_218_0810-trends-varsity.jpg",
        "imgi_219_39946323-19334394.jpg",
        "imgi_217_1Q1A0250.jpg",
        "imgi_176_11-5-2422519.jpg",
        "imgi_154_Indian-Man-Dhoti.jpg",
        "imgi_150_180711_NYFWMSS19_DR17-0814.jpg",
        "imgi_149_5_COOL_STREET_STYLE_LOOKS_TO_LOOK_SHARP_5.jpg",
        "imgi_186_5_COOL_STREET_STYLE_LOOKS_TO_LOOK_SHARP_7.jpg",
        "imgi_159_urban-fashionable-men-clothing.jpg",
        "imgi_170_sg252495_2.jpg",
        "imgi_158_019___6772_1_ceb40ce8-67f8-4a74-8471-3b51d3c6cfdd.jpg",
        "imgi_153_9eec5ba9dc7af054356a5d1a0f6f99bf.jpg",
        "imgi_188_MMDV-1591_4cf1cad3-5bb5-4f8e-979c-10ad3f3b6837.jpg",
        "imgi_173_MFW20london-8508973.jpg",
        "imgi_202_14a69ae13f20f3c62aab8adecfb5d239.jpg",
        "imgi_254_741964-15344345.jpg",
        "imgi_227_LP-376-dsadf.jpg",
        "imgi_256_smart-shop-data.jpg",
    ],
    "kids": [
        "imgi_207_Ethinic-scaled.png",
        "imgi_241_Mughal_Empire_480x480.jpg",
        "imgi_175_TMKU9066NVYOS_1_1ced3570-f708-422e-89e7-1c53dc94d7d6_480x480.jpg",
        "imgi_248_644_964_19623jrm27-1.jpg",
        "imgi_152_644_964_19623jrm27-1.jpg",
        "imgi_170_mens-street-style-paris-fall-outfits-1-of-1.jpg",
        "imgi_147_navy-blue-pant-arctic-colour-shirt-and-brown-loafer-shoes.jpg",
        "imgi_161_kurta-pajama-collection_orig.jpg",
        "imgi_176_kurta_29a2fbaf-dcfb-4e4a-854d-7322e8bbf4bb.jpg",
        "imgi_209_indian-kurta-clothing-fashion-shirt-mens-short-kurta-cottonindian-traditional.jpg",
        "imgi_223_dj1191.jpg",
        "imgi_206_mens-pic2a.jpg",
        "imgi_223_mens-pic1.jpg",
        "imgi_194_anm-25-26_1.jpg",
    ],
    "accessories": [
        "imgi_168_men-accessories-trends-gold-chains-1920x1121.jpg",
        "imgi_256_smart-shop-data.jpg",
        "imgi_207_mens-handrolled-large-silk-pocket-square.jpg",
        "imgi_263_young-handsome-man-choosing-hat-shop_1303-19840.jpg",
    ],
}

# ── 2. Copy images to uploads/products/{category}/ ───────────────────────────
def safe_name(fname):
    """Make a clean filename: keep alphanumeric, dash, dot, underscore."""
    import re
    name, ext = os.path.splitext(fname)
    name = re.sub(r'[^a-zA-Z0-9_-]', '_', name)
    name = re.sub(r'_+', '_', name).strip('_')[:80]
    return f"{name}{ext.lower()}"

copied = {}   # category → [list of /uploads/... relative URLs]

for category, files in CURATED.items():
    dest_dir = os.path.join(UPL_ROOT, category)
    os.makedirs(dest_dir, exist_ok=True)
    urls = []
    for fname in files:
        src = os.path.join(IMG_DIR, fname)
        if not os.path.exists(src):
            print(f"  SKIP (not found): {fname}")
            continue
        clean  = safe_name(fname)
        dst    = os.path.join(dest_dir, clean)
        if not os.path.exists(dst):
            shutil.copy2(src, dst)
        rel_url = f"/uploads/products/{category}/{clean}"
        urls.append(rel_url)
        print(f"  OK  {rel_url}")
    copied[category] = urls

print(f"\nImages copied: { {k: len(v) for k, v in copied.items()} }")

# ── 3. Map product categories → upload category folder ───────────────────────
CATEGORY_TO_FOLDER = {
    # Women
    "Sarees":       "women",
    "Lehengas":     "women",
    "Suits":        "women",
    "Kurtis":       "women",
    "Dupattas":     "women",
    # Men
    "Kurtas":       "men",
    "Sherwani":     "men",
    "Sherwanis":    "men",
    "Shirts":       "men",
    "T-Shirts":     "men",
    "Jeans":        "men",
    "Trousers":     "men",
    "Ethnic Sets":  "men",
    # Kids
    "Boys Wear":    "kids",
    "Girls Wear":   "kids",
    "Ethnic Kids":  "kids",
    "Ethnic Kids Wear": "kids",
    "Casual Wear":  "kids",
    "School Wear":  "kids",
    "Party Wear Kids": "kids",
    # Accessories
    "Accessories":  "accessories",
}

def get_folder(gender_category, category):
    """Resolve which uploads folder to use for a product."""
    if category in CATEGORY_TO_FOLDER:
        return CATEGORY_TO_FOLDER[category]
    g = gender_category.lower()
    if g in copied:
        return g
    return "women"

# ── 4. Update database ────────────────────────────────────────────────────────
conn   = sqlite3.connect(DB_PATH)
cursor = conn.cursor()
cursor.execute("SELECT id, name, gender_category, category FROM products ORDER BY id")
products = cursor.fetchall()

# Build per-folder iterators (cycling)
from itertools import cycle
iterators = {k: cycle(v) for k, v in copied.items() if v}

updated = 0
for pid, name, gender, cat in products:
    folder = get_folder(gender, cat)
    if folder not in iterators:
        # Fallback to any available folder
        folder = next(iter(iterators.keys()), None)
    if not folder:
        print(f"  NO IMAGES AVAILABLE for {name}")
        continue
    img_url = next(iterators[folder])
    cursor.execute("UPDATE products SET image_url = ? WHERE id = ?", (img_url, pid))
    updated += 1
    print(f"  [{pid}] {name[:40]:40s}  =>  {img_url}")

conn.commit()
conn.close()

print(f"\nDone! Updated {updated}/{len(products)} products in database.sqlite")
print("Restart the Node.js server to see changes.")
