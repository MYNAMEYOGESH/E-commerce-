"""
train_model.py – Sanskriti Boutique ML Training Script

What it does:
1. Loads ecommerce_dataset.csv (text metadata)
2. Extracts HSV colour-histogram features from local /uploads/products/ images
3. Combines TF-IDF text vectors + image vectors into a joint similarity matrix
4. Saves recommendation_model.pkl for the Flask API

Run:  python train_model.py
"""

import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import pickle
import os
import cv2
from tensorflow.keras.applications import ResNet50
from tensorflow.keras.applications.resnet50 import preprocess_input as resnet_preprocess
from tensorflow.keras.preprocessing import image as keras_image
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.linear_model import LogisticRegression
import pickle
import os
import cv2

BASE_DIR     = os.path.dirname(os.path.abspath(__file__))
UPLOADS_ROOT = os.path.join(BASE_DIR, 'uploads', 'products')

# ── 1. Load Dataset ───────────────────────────────────────────────────────────
print("1. Loading ecommerce_dataset.csv ...")
try:
    df = pd.read_csv(os.path.join(BASE_DIR, 'ecommerce_dataset.csv'))
    print(f"   Loaded {len(df)} rows.")
except FileNotFoundError:
    print("ERROR: ecommerce_dataset.csv not found!  Run generate_dataset.py first.")
    exit(1)

# ── 2. Deduplicate to unique products ─────────────────────────────────────────
print("2. Preprocessing unique products ...")
products_df = df.drop_duplicates(subset=['product_id']).copy()
products_df.reset_index(drop=True, inplace=True)

text_cols = ['product_name', 'gender_category', 'sub_category',
             'product_description', 'fabric', 'color', 'occasion']
for col in text_cols:
    if col in products_df.columns:
        products_df[col] = products_df[col].fillna('')

def combine_features(row):
    parts = [row.get(c, '') for c in text_cols]
    return ' '.join(str(p) for p in parts)

products_df['combined_features'] = products_df.apply(combine_features, axis=1)

# Make sure image_url column exists
if 'image_url' not in products_df.columns:
    products_df['image_url'] = ''
products_df['image_url'] = products_df['image_url'].fillna('')

# ── 3. TF-IDF text vectors ────────────────────────────────────────────────────
print("3. Building TF-IDF text vectors ...")
vectorizer   = TfidfVectorizer(stop_words='english', max_features=5000)
text_vectors = vectorizer.fit_transform(products_df['combined_features']).toarray()
print(f"   Text vector shape: {text_vectors.shape}")

# ── 4. Image feature extraction ───────────────────────────────────────────────
print("4. Loading ResNet50 and extracting image features from local /uploads/products/ ...")

dl_model = ResNet50(weights='imagenet', include_top=False, pooling='avg', input_shape=(224, 224, 3))

def extract_combined_features(img_path: str) -> np.ndarray:
    """Extracts hybrid features: ResNet50 (Shape) + HSV (Color) -> 5048-d vector."""
    zero = np.zeros(5048) # 2048 + 3000
    if not img_path or not os.path.exists(img_path):
        return zero
    try:
        # 1. ResNet50
        img = keras_image.load_img(img_path, target_size=(224, 224))
        img_data = keras_image.img_to_array(img)
        img_data = np.expand_dims(img_data, axis=0)
        img_data = resnet_preprocess(img_data)
        
        resnet_feat = dl_model.predict(img_data, verbose=0)[0]
        resnet_norm = np.linalg.norm(resnet_feat)
        resnet_feat = resnet_feat / resnet_norm if resnet_norm > 0 else resnet_feat
        
        # 2. HSV Color
        img_bgr = cv2.imread(img_path)
        if img_bgr is None:
            return zero
        hsv  = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1], None, [50, 60], [0, 180, 0, 256])
        cv2.normalize(hist, hist)
        hsv_feat = hist.flatten()
        hsv_norm = np.linalg.norm(hsv_feat)
        hsv_feat = hsv_feat / hsv_norm if hsv_norm > 0 else hsv_feat
        
        # 3. Combine
        combined = np.concatenate([resnet_feat * 0.5, hsv_feat * 0.5])
        comb_norm = np.linalg.norm(combined)
        return combined / comb_norm if comb_norm > 0 else combined
    except Exception as e:
        print(f"   WARN: {img_path}: {e}")
        return zero

# Build a mapping: relative url  →  absolute path
url_to_path: dict = {}
exts = ('.jpg', '.jpeg', '.png', '.webp')
for root, _, files in os.walk(UPLOADS_ROOT):
    for fname in files:
        if fname.lower().endswith(exts):
            full = os.path.join(root, fname)
            rel  = '/' + os.path.relpath(full, BASE_DIR).replace('\\', '/')
            url_to_path[rel] = full
            # also try without leading slash
            url_to_path[rel.lstrip('/')] = full

print(f"   Found {len(url_to_path)//2} images in /uploads/products/")

image_vecs = []
hit = miss = 0
for _, row in products_df.iterrows():
    url  = str(row.get('image_url', ''))
    path = url_to_path.get(url) or url_to_path.get(url.lstrip('/'))
    if not path and os.path.exists(url):   # absolute path stored directly
        path = url
    if path:
        hit += 1
    else:
        miss += 1
    image_vecs.append(extract_combined_features(path or ''))

image_vecs = np.array(image_vecs)
# Normalise rows
norms = np.linalg.norm(image_vecs, axis=1, keepdims=True)
norms[norms == 0] = 1
image_vecs = image_vecs / norms

print(f"   Image vectors: {image_vecs.shape}  (hits={hit}, misses={miss})")

# ── 5. Build catalog_index for live local-search in Flask ─────────────────────
print("5. Building local catalog index and Gender Classifier ...")
catalog_index = []
local_vecs    = []
gender_labels = []

for url, fpath in url_to_path.items():
    if not url.startswith('/'):
        continue   # skip the de-slash duplicates
    
    # Path is like: uploads/products/women/lehengas/img.jpg
    parts = os.path.relpath(fpath, UPLOADS_ROOT).split(os.sep)
    gender = parts[0] if len(parts) > 0 else 'unknown'
    category = parts[1] if len(parts) > 1 else 'unknown'
    
    vec      = extract_combined_features(fpath)
    catalog_index.append({'path': fpath, 'rel_url': url, 'gender': gender, 'category': category})
    local_vecs.append(vec)
    gender_labels.append(gender)

local_vecs_arr = np.array(local_vecs) if local_vecs else None

# Train Gender Classifier
gender_classifier = None
if local_vecs_arr is not None and len(set(gender_labels)) > 1:
    print("   Training Logistic Regression Gender Classifier...")
    # We use only the first 2048 features (ResNet50 shape) for classification
    resnet_features = local_vecs_arr[:, :2048]
    gender_classifier = LogisticRegression(max_iter=1000, class_weight='balanced')
    gender_classifier.fit(resnet_features, gender_labels)
    print(f"   Gender Classifier Trained on {len(gender_labels)} images.")

# ── 6. Combine vectors & compute similarity ───────────────────────────────────
print("6. Computing combined similarity matrix ...")
# Weight: 60% text, 40% image
combined_vectors = np.hstack((text_vectors, image_vecs * 0.67))
similarity_matrix = cosine_similarity(combined_vectors)
print(f"   Similarity matrix: {similarity_matrix.shape}")

# ── 7. Save model ─────────────────────────────────────────────────────────────
print("7. Saving model ...")
keep_cols = [c for c in ['product_id', 'product_name', 'price', 'rating',
                          'gender_category', 'sub_category', 'color', 'image_url']
             if c in products_df.columns]

model_data = {
    'similarity_matrix': similarity_matrix,
    'products_df':       products_df[keep_cols],
    'image_vectors':     image_vecs,       # per-product (parallel to products_df)
    'catalog_index':     catalog_index,    # all local files (for Flask live-index)
    'local_vecs':        local_vecs_arr,   # parallel to catalog_index
    'gender_classifier': gender_classifier
}

out_path = os.path.join(BASE_DIR, 'recommendation_model.pkl')
with open(out_path, 'wb') as f:
    pickle.dump(model_data, f)

size_mb = os.path.getsize(out_path) / (1024 * 1024)
print(f"\nTraining Complete!")
print(f"Model saved to: {out_path}  ({size_mb:.1f} MB)")
print(f"Products:       {len(products_df)}")
print(f"Local images:   {len(catalog_index)}")
