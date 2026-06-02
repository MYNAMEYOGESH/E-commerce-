import os
import shutil
import sqlite3
import random
import uuid

BASE = os.path.dirname(os.path.abspath(__file__))
IMG_ROOT = os.path.join(BASE, "IMG")
UPL_ROOT = os.path.join(BASE, "uploads", "products")
DB_PATH = os.path.join(BASE, "database.sqlite")
IMG_EXTS = ('.jpg', '.jpeg', '.png', '.webp')

# Helper to clean category name
def get_clean_category(folder_name):
    lower_name = folder_name.lower()
    if 'accessories' in lower_name: return 'Accessories'
    if 'anarkali' in lower_name: return 'Anarkali'
    if 'dupatta' in lower_name: return 'Dupatta'
    if 'kurti' in lower_name: return 'Kurti'
    if 'lehenga' in lower_name: return 'Lehenga'
    if 'suits' in lower_name: return 'Suits'
    if 'saree' in lower_name: return 'Saree'
    if 'ethnic sets' in lower_name: return 'Ethnic Sets'
    if 'ethnic' in lower_name: return 'Ethnic Wear'
    if 'jeans' in lower_name: return 'Jeans'
    if 'kurta' in lower_name: return 'Kurta'
    if 'sherwani' in lower_name: return 'Sherwanis'
    if 'shirts' in lower_name: return 'Shirts'
    if 't-shirts' in lower_name: return 'T-Shirts'
    if 'trousers' in lower_name: return 'Trousers'
    if 'casual wear' in lower_name: return 'Casual Wear'
    if 'girls wear' in lower_name: return 'Girls Wear'
    if 'party wear' in lower_name: return 'Party Wear'
    if 'school wear' in lower_name: return 'School Wear'
    if 'boys wear' in lower_name: return 'Boys Wear'
    return 'Traditional Wear'

def process_images():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Get all currently used image URLs
    c.execute('SELECT image_url FROM products WHERE image_url IS NOT NULL')
    used_images = {row[0] for row in c.fetchall()}

    inserted_count = 0
    
    # Walk through the IMG directory
    for gender_dir in os.listdir(IMG_ROOT):
        gender_path = os.path.join(IMG_ROOT, gender_dir)
        if not os.path.isdir(gender_path): continue
        
        # Standardize gender
        clean_gender = gender_dir.capitalize()
        if clean_gender.lower() == 'kides': clean_gender = 'Kids'
        
        for search_folder in os.listdir(gender_path):
            search_path = os.path.join(gender_path, search_folder)
            if not os.path.isdir(search_path): continue
            
            clean_category = get_clean_category(search_folder)
            
            # Destination path
            dest_cat_path = os.path.join(UPL_ROOT, clean_gender, clean_category)
            os.makedirs(dest_cat_path, exist_ok=True)
            
            # Recursively find images in the search folder
            for root, _, files in os.walk(search_path):
                for file in files:
                    if file.lower().endswith(IMG_EXTS):
                        src_file_path = os.path.join(root, file)
                        
                        # Generate unique filename to avoid collisions
                        ext = os.path.splitext(file)[1].lower()
                        unique_filename = f"{uuid.uuid4().hex[:8]}_{file}"
                        
                        # However, to prevent re-copying the exact same image over and over,
                        # let's try to keep the original name if it doesn't exist, else append uuid
                        dest_file_path = os.path.join(dest_cat_path, file)
                        if os.path.exists(dest_file_path):
                            dest_file_path = os.path.join(dest_cat_path, unique_filename)
                            final_filename = unique_filename
                        else:
                            final_filename = file
                            
                        # URL
                        # Note: Node.js express static serves uploads at /uploads/...
                        # wait, let me check the existing add_all_images_to_db.py
                        # It uses rel_url = f"/uploads/products/{gender_dir}/{cat_dir}/{file}"
                        # but gender_dir/cat_dir should be URL safe
                        safe_gender = clean_gender
                        safe_cat = clean_category.replace(' ', '_')
                        
                        # Wait, in the existing logic it used gender_dir and cat_dir exactly.
                        # I'll use the clean_gender and clean_category directly. Let's make sure spaces are okay in URLs.
                        # Actually, let's just use what they are. 
                        # Let's save it to dest_cat_path, but maybe replace spaces with underscores for the directory name?
                        dest_cat_path_safe = os.path.join(UPL_ROOT, clean_gender, clean_category.replace(' ', '_'))
                        os.makedirs(dest_cat_path_safe, exist_ok=True)
                        dest_file_path = os.path.join(dest_cat_path_safe, final_filename)
                        
                        # Copy file
                        shutil.copy2(src_file_path, dest_file_path)
                        
                        rel_url = f"/uploads/products/{clean_gender}/{clean_category.replace(' ', '_')}/{final_filename}"
                        
                        if rel_url not in used_images:
                            # Insert into database
                            name_prefix = clean_category
                            file_part = final_filename[:8] if len(final_filename) > 8 else final_filename
                            name = f"{clean_gender} {name_prefix} {file_part}"
                            
                            price = round(random.uniform(500, 5000), 2)
                            stock = random.randint(10, 100)
                            
                            c.execute('''
                                INSERT INTO products (name, category, description, price, stock, image_url, gender_category, brand)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                            ''', (
                                name,
                                clean_category,
                                f"Beautiful {clean_category.lower()} for {clean_gender.lower()}.",
                                price,
                                stock,
                                rel_url,
                                clean_gender,
                                'Sanskriti'
                            ))
                            used_images.add(rel_url)
                            inserted_count += 1
                            
    conn.commit()
    conn.close()
    print(f"Successfully copied images and added {inserted_count} new products to the catalogue!")

if __name__ == '__main__':
    process_images()
