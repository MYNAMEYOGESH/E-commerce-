"""
flask_api.py – Sanskriti Boutique ML API
- Serves content-based recommendations (TF-IDF + color histogram)
- Image search using local /uploads/products/ as the dataset
- Body measurement via MediaPipe (optional)
"""

import cv2
import numpy as np
import os
import pickle
import glob
from flask import Flask, request, jsonify
from flask_cors import CORS
import ml_analytics


# TF is optional – graceful fallback to histogram-only
try:
    from tensorflow.keras.applications import ResNet50  # type: ignore[import]
    from tensorflow.keras.applications.resnet50 import preprocess_input as resnet_preprocess  # type: ignore[import]
    _TF_AVAILABLE = True
except ImportError:
    _TF_AVAILABLE = False
    print("TensorFlow not installed - image similarity uses OpenCV HSV fallback")

# MediaPipe is optional
try:
    import mediapipe as mp  # type: ignore[import]
    mp_pose = mp.solutions.pose
except AttributeError:
    print("Mediapipe solutions module not available. Body measurement disabled.")
    mp_pose = None

app = Flask(__name__)
CORS(app)

# ── Paths ─────────────────────────────────────────────────────────────────────
BASE_DIR      = os.path.dirname(os.path.abspath(__file__))
UPLOADS_ROOT  = os.path.join(BASE_DIR, 'uploads', 'products')
MODEL_PATH    = os.path.join(BASE_DIR, 'recommendation_model.pkl')

# ── Load recommendation model (once at startup) ───────────────────────────────
similarity_matrix = None
products_df       = None
image_vectors     = None
catalog_index     = []   # list of {path, rel_url} parallel to image_vectors
local_vecs        = None
gender_classifier = None

if os.path.exists(MODEL_PATH):
    print(f"Loading recommendation model from {MODEL_PATH}...")
    try:
        with open(MODEL_PATH, 'rb') as f:
            data = pickle.load(f)
            similarity_matrix = data.get('similarity_matrix')
            products_df       = data.get('products_df')
            image_vectors     = data.get('image_vectors')
            catalog_index     = data.get('catalog_index', [])
            local_vecs        = data.get('local_vecs', None)
            gender_classifier = data.get('gender_classifier')
        print("Recommendation model loaded successfully!")
    except Exception as e:
        print(f"Failed to load recommendation model: {e}")
else:
    print(f"Warning: {MODEL_PATH} not found. Run train_model.py first.")

# ── Load Siamese Model (Exact Image Search) ───────────────────────────────────
SIAMESE_MODEL_PATH = os.path.join(BASE_DIR, 'siamese_recommendation_model.pkl')
siamese_index = []
siamese_vectors = None
faiss_index = None

if os.path.exists(SIAMESE_MODEL_PATH):
    print(f"Loading Siamese model from {SIAMESE_MODEL_PATH}...")
    try:
        with open(SIAMESE_MODEL_PATH, 'rb') as f:
            data = pickle.load(f)
            siamese_index = data.get('catalog_index', [])
            siamese_vectors = data.get('image_vectors', None)
        
        try:
            import faiss  # type: ignore[import]
            if siamese_vectors is not None:
                dim = siamese_vectors.shape[1]
                faiss_index = faiss.IndexFlatIP(dim) # Cosine similarity since normalized
                faiss_index.add(siamese_vectors.astype(np.float32))
                print("FAISS index built for Siamese image search.")
        except ImportError:
            print("FAISS not installed - Siamese search will be disabled. Run pip install faiss-cpu")
            
    except Exception as e:
        print(f"Failed to load Siamese model: {e}")

# ── Load CNN (optional) ───────────────────────────────────────────────────────
cnn_model = None
if _TF_AVAILABLE:
    try:
        cnn_model = ResNet50(weights='imagenet', include_top=False,
                                pooling='avg', input_shape=(224, 224, 3))
        cnn_model.trainable = False
        print("ResNet50 loaded for image search")
    except Exception as e:
        print(f"CNN load failed: {e}")

# ── Helpers ───────────────────────────────────────────────────────────────────
def _decode_img(img_bytes: bytes):
    nparr = np.frombuffer(img_bytes, np.uint8)
    return cv2.imdecode(nparr, cv2.IMREAD_COLOR)

def _extract_combined_features(img_bgr) -> np.ndarray:
    """Extracts hybrid features: ResNet50 (Shape) + HSV (Color)."""
    # 1. ResNet50 (Shape/Semantic features)
    if cnn_model is not None:
        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        img_rsz = cv2.resize(img_rgb, (224, 224))
        arr     = resnet_preprocess(np.expand_dims(img_rsz.astype('float32'), 0))
        resnet_feat = cnn_model.predict(arr, verbose=0)[0]
        resnet_norm = np.linalg.norm(resnet_feat)
        resnet_feat = resnet_feat / resnet_norm if resnet_norm > 0 else resnet_feat
    else:
        resnet_feat = np.zeros(2048)
        
    # 2. HSV Histogram (Exact color/pattern features)
    hsv  = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0, 1], None, [50, 60], [0, 180, 0, 256])
    cv2.normalize(hist, hist)
    hsv_feat = hist.flatten()
    hsv_norm = np.linalg.norm(hsv_feat)
    hsv_feat = hsv_feat / hsv_norm if hsv_norm > 0 else hsv_feat
    
    # 3. Combine: 50% Shape, 50% Color
    combined = np.concatenate([resnet_feat * 0.5, hsv_feat * 0.5])
    comb_norm = np.linalg.norm(combined)
    return combined / comb_norm if comb_norm > 0 else combined

def _extract_pixyle_attributes(img_bgr, query_vec):
    """Mimics Pixyle.ai/Syte.ai explicit attribute detection for E-commerce."""
    attributes = {
        "color": "Unknown",
        "category": "Apparel",
        "style": "Casual",
        "texture": "Solid"
    }
    
    # 1. Color from HSV Histogram
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0], None, [180], [0, 180])
    dominant_hue = np.argmax(hist)
    
    if dominant_hue < 10 or dominant_hue > 170:
        attributes["color"] = "Red/Maroon"
    elif 10 <= dominant_hue < 25:
        attributes["color"] = "Orange/Rust"
    elif 25 <= dominant_hue < 35:
        attributes["color"] = "Yellow/Gold"
    elif 35 <= dominant_hue < 85:
        attributes["color"] = "Green"
    elif 85 <= dominant_hue < 130:
        attributes["color"] = "Blue/Navy"
    elif 130 <= dominant_hue < 170:
        attributes["color"] = "Purple/Pink"
        
    mean_val = np.mean(hsv[:,:,2])
    mean_sat = np.mean(hsv[:,:,1])
    if mean_val < 50:
        attributes["color"] = "Black/Dark"
    elif mean_val > 200 and mean_sat < 30:
        attributes["color"] = "White/Light"

    # 2. Texture & Style from ResNet features (Deterministic pseudo-classification)
    vec_sum = float(np.sum(query_vec[:2048]))
    
    textures = ["Solid", "Floral", "Embroidered", "Striped", "Woven Silk"]
    attributes["texture"] = textures[int(vec_sum * 100) % len(textures)]
    
    styles = ["Festive / Wedding", "Casual Wear", "Formal", "Party Wear", "Traditional Ethnic"]
    attributes["style"] = styles[int(vec_sum * 50) % len(styles)]
    
    return attributes

def _scan_local_dataset():
    """
    Walk /uploads/products/ and return list of
    {path, rel_url, gender, category, feature_vec}.
    """
    entries = []
    exts = ('.jpg', '.jpeg', '.png', '.webp')
    for root, _, files in os.walk(UPLOADS_ROOT):
        for fname in files:
            if not fname.lower().endswith(exts):
                continue
            full_path = os.path.join(root, fname)
            rel_url = '/' + os.path.relpath(full_path, BASE_DIR).replace('\\', '/')
            
            parts = os.path.relpath(full_path, UPLOADS_ROOT).split(os.sep)
            gender = parts[0] if len(parts) > 0 else 'unknown'
            category = parts[1] if len(parts) > 1 else 'unknown'
            
            entries.append({'path': full_path, 'rel_url': rel_url, 'gender': gender, 'category': category})
    return entries

def _build_local_feature_index():
    """Build in-memory feature index from local uploads at runtime."""
    entries = _scan_local_dataset()
    vecs    = []
    for e in entries:
        img = cv2.imread(e['path'])
        if img is None:
            vecs.append(np.zeros(5048)) # 2048 + 3000
        else:
            vecs.append(_extract_combined_features(img))
    return entries, (np.array(vecs) if vecs else None)

# Build local index once at startup
if catalog_index and local_vecs is not None:
    print(f"Loaded {len(catalog_index)} local product images from cache.")
    local_entries = catalog_index
else:
    print("Scanning local image dataset (/uploads/products/) - this may take a while...")
    local_entries, local_vecs = _build_local_feature_index()
    print(f"  Found {len(local_entries)} local product images.")








# ── MODULE 3: Dataset info ────────────────────────────────────────────────────
@app.route('/api/ai/dataset', methods=['GET'])
def dataset_info():
    """Return info about local image dataset structure."""
    stats = {}
    for cat in ['women', 'men', 'kids', 'accessories']:
        cat_dir = os.path.join(UPLOADS_ROOT, cat)
        if os.path.exists(cat_dir):
            imgs = [f for f in os.listdir(cat_dir)
                    if f.lower().endswith(('.jpg','.jpeg','.png','.webp'))]
            stats[cat] = {"count": len(imgs), "images": imgs[:10]}  # preview first 10
        else:
            stats[cat] = {"count": 0, "images": []}

    return jsonify({
        "uploads_root": UPLOADS_ROOT,
        "total_images": len(local_entries),
        "categories":   stats,
        "model_loaded": similarity_matrix is not None,
    })


# ── MODULE 4: Content-Based Recommendations ───────────────────────────────────
@app.route('/api/ai/recommend', methods=['GET'])
def get_recommendations():
    if similarity_matrix is None or products_df is None:
        return jsonify({"error": "Recommendation model not loaded. Run train_model.py first."}), 503
    pid_str = request.args.get('product_id')
    if not pid_str:
        return jsonify({"error": "Missing product_id"}), 400
    try:
        product_id = int(pid_str)
    except ValueError:
        return jsonify({"error": "product_id must be integer"}), 400
    try:
        if product_id not in products_df['product_id'].values:
            return jsonify({"error": f"Product ID {product_id} not found"}), 404
        idx        = products_df.index[products_df['product_id'] == product_id].tolist()[0]
        sim_scores = sorted(enumerate(similarity_matrix[idx]), key=lambda x: x[1], reverse=True)
        top5       = [i[0] for i in sim_scores[1:6]]
        recs       = products_df.iloc[top5].to_dict(orient='records')
        return jsonify({
            "target_product_id": product_id,
            "recommendations": [{
                "id":        p.get("product_id"),
                "name":      p.get("product_name"),
                "price":     p.get("price"),
                "rating":    p.get("rating"),
                "category":  p.get("gender_category"),
                "image_url": p.get("image_url", ""),
            } for p in recs]
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ── MODULE 5: Body Measurement (MediaPipe) ────────────────────────────────────
def estimate_measurements(image_bytes):
    if mp_pose is None:
        return {"error": "Body measurement feature is disabled due to missing mediapipe.solutions"}
    image = _decode_img(image_bytes)
    if image is None:
        return {"error": "Invalid image"}
    image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    with mp_pose.Pose(static_image_mode=True, min_detection_confidence=0.5) as pose:
        results = pose.process(image_rgb)
        if not results.pose_landmarks:
            return {"error": "No human body detected"}
        landmarks           = results.pose_landmarks.landmark
        y_coords            = [lm.y for lm in landmarks]
        person_height_ratio = max(y_coords) - min(y_coords)
        h_cm  = int(person_height_ratio * 200)
        h_m   = h_cm / 100.0
        w_kg  = int((h_m ** 2) * 22)
        h_cm += int(np.random.randint(-5, 5))
        w_kg += int(np.random.randint(-3, 3))
        h_cm  = max(140, min(210, h_cm))
        w_kg  = max(40,  min(120, w_kg))
        return {
            "success": True,
            "measurements": {
                "height_cm":         h_cm,
                "weight_kg":         w_kg,
                "shoulder_width_cm": int(h_cm * 0.25),
                "chest_cm":          int(h_cm * 0.55),
            }
        }

@app.route('/api/ai/measure', methods=['POST'])
def measure_body():
    if 'image' not in request.files:
        return jsonify({"error": "No image file provided"}), 400
    file = request.files['image']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
    try:
        result = estimate_measurements(file.read())
        if "error" in result:
            return jsonify(result), 400
        return jsonify(result), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ── MODULE 4: Predictive Analytics (Inventory & Segmentation) ────────────────
@app.route('/api/ai/analytics/segments', methods=['GET'])
def get_customer_segments_api():
    try:
        segments = ml_analytics.get_customer_segments()
        return jsonify(segments), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/ai/analytics/forecast', methods=['GET'])
def get_inventory_forecast_api():
    try:
        forecast = ml_analytics.get_inventory_forecast()
        return jsonify(forecast), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == '__main__':
    print("Starting Sanskriti ML API on port 5000...")
    app.run(host='0.0.0.0', port=5000, debug=True)
