import os
import sqlite3
import random

BASE = os.path.dirname(os.path.abspath(__file__))
UPL_ROOT = os.path.join(BASE, "uploads", "products")
DB_PATH = os.path.join(BASE, "database.sqlite")
IMG_EXTS = ('.jpg', '.jpeg', '.png', '.webp')

conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# 1. Get all currently used image URLs
c.execute('SELECT image_url FROM products WHERE image_url IS NOT NULL')
used_images = {row[0] for row in c.fetchall()}

# 2. Find all images in uploads/products
all_images = []
for gender_dir in os.listdir(UPL_ROOT):
    gender_path = os.path.join(UPL_ROOT, gender_dir)
    if not os.path.isdir(gender_path): continue
    
    for cat_dir in os.listdir(gender_path):
        cat_path = os.path.join(gender_path, cat_dir)
        if not os.path.isdir(cat_path): continue
        
        for file in os.listdir(cat_path):
            if file.lower().endswith(IMG_EXTS):
                rel_url = f"/uploads/products/{gender_dir}/{cat_dir}/{file}"
                all_images.append({
                    'url': rel_url,
                    'gender': gender_dir.capitalize(),
                    'category': cat_dir.replace('_', ' '),
                    'file': file
                })

# 3. Filter out already used images
unused_images = [img for img in all_images if img['url'] not in used_images]

print(f"Total images available: {len(all_images)}")
print(f"Already in database: {len(used_images)}")
print(f"New images to add: {len(unused_images)}")

if not unused_images:
    print("All images are already in the database!")
    conn.close()
    exit(0)

# 4. Insert new products
print("Adding new products to the database...")
inserted_count = 0
for img in unused_images:
    # Generate a dummy name based on category
    # E.g. "Kurtas - 1a2b3c" or just a generic name
    name_prefix = img['category']
    # Use part of filename to make it somewhat unique but readable
    file_part = img['file'][:8] if len(img['file']) > 8 else img['file']
    name = f"{img['gender']} {name_prefix} {file_part}"
    
    price = round(random.uniform(500, 5000), 2)
    stock = random.randint(10, 100)
    
    c.execute('''
        INSERT INTO products (name, category, description, price, stock, image_url, gender_category, brand)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        name,
        img['category'],
        f"Beautiful {img['category'].lower()} for {img['gender'].lower()}.",
        price,
        stock,
        img['url'],
        img['gender'],
        'Sanskriti'
    ))
    inserted_count += 1

conn.commit()
conn.close()

print(f"Successfully added {inserted_count} new products to the catalogue!")
