# flask_image_search.py - Sanskriti Boutique Visual Search API (Port 5001)
#
# Architecture (v3 - OpenCV-only, no TensorFlow):
#   Feature vector = HSV colour histogram (8x8x8 = 512d) + gradient histogram (128d)
#   Total: 640 dimensions per image, L2-normalized.
#
# Why OpenCV instead of MobileNetV2:
#   MobileNetV2 : ~1-2 img/s  ->  10k images = 80-160 min to index (503 the whole time)
#   OpenCV hist : ~80 img/s   ->  10k images = ~2 min first run, then instant from cache
#
# Startup flow:
#   1. Load cache if it exists and is valid -> dataset_status = "ready" immediately
#   2. Otherwise build in a background thread (~2 min for 10k images)
#   3. GET /api/ml/status reports progress; search returns 503 only during build.

import os
import pickle
import threading
import time
from typing import Optional
from functools import wraps

import cv2
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

FLASK_API_KEY = os.getenv("FLASK_API_KEY", "super-secret-key")


def require_api_key(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if request.method == 'OPTIONS':
            return f(*args, **kwargs)
        auth_header = request.headers.get("Authorization")
        if not auth_header or auth_header != f"Bearer {FLASK_API_KEY}":
            return jsonify({"error": "Unauthorized Access"}), 401
        return f(*args, **kwargs)
    return decorated_function


def verify_image_signature(file_bytes: bytes) -> bool:
    """Validate image format based on magic bytes signature (JPEG, PNG, WEBP)."""
    if len(file_bytes) < 12:
        return False
    # JPEG
    if file_bytes[:3] == b'\xFF\xD8\xFF':
        return True
    # PNG
    if file_bytes[:8] == b'\x89PNG\r\n\x1a\n':
        return True
    # WEBP
    if file_bytes[:4] == b'RIFF' and file_bytes[8:12] == b'WEBP':
        return True
    return False

BASE_DIR   = os.path.dirname(os.path.abspath(__file__))
CACHE_FILE = os.path.join(BASE_DIR, 'features_cache_v3.pkl')

# Image source directories - ordered by priority
IMAGE_SOURCES = [
    {
        'dir':        os.path.join(BASE_DIR, 'uploads', 'products'),
        'url_prefix': '/uploads/products',
        'label':      'uploads',
    },
]

VALID_EXTS = ('.jpg', '.jpeg', '.png', '.webp')

# --- Global state ---
feature_matrix: Optional[np.ndarray] = None   # shape: (N, 640) float32, L2-normalised
image_paths: list = []                         # relative URL strings served to client
dataset_status: str = "starting"               # starting | building | ready | empty
dataset_progress: int = 0
_lock = threading.Lock()


# --- Feature extraction (pure OpenCV, no TensorFlow) ---

def extract_features(img_path: str) -> Optional[np.ndarray]:
    """
    Returns a 640-dim L2-normalised feature vector.

    Part 1 - HSV colour histogram (512 dims):
        8 bins for H, 8 for S, 8 for V = 512 total.
        Captures dominant colour and saturation.

    Part 2 - Gradient orientation histogram (128 dims):
        4x2 spatial grid, 16 orientation bins each = 128 total.
        Captures edge patterns, embroidery, stripes.

    Both parts are concatenated and L2-normalised so cosine similarity
    can be computed via a fast dot product.
    """
    try:
        img_bgr = cv2.imread(img_path)
        if img_bgr is None:
            return None

        # Resize to fixed size for consistent histograms
        img_bgr = cv2.resize(img_bgr, (128, 128), interpolation=cv2.INTER_AREA)

        # Part 1: HSV colour histogram (512 dims)
        hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
        hist_color = cv2.calcHist(
            [hsv], [0, 1, 2], None, [8, 8, 8],
            [0, 180, 0, 256, 0, 256]
        ).flatten().astype(np.float32)

        # Part 2: Gradient orientation histogram (128 dims)
        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
        gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
        mag, ang = cv2.cartToPolar(gx, gy, angleInDegrees=True)

        # 4x2 spatial grid = 8 cells, 16 orientation bins each = 128 dims
        h, w = gray.shape
        cell_h = h // 4
        cell_w = w // 2
        hist_grad = []
        for r in range(4):
            for c in range(2):
                cell_mag = mag[r * cell_h:(r + 1) * cell_h, c * cell_w:(c + 1) * cell_w]
                cell_ang = ang[r * cell_h:(r + 1) * cell_h, c * cell_w:(c + 1) * cell_w]
                cell_hist, _ = np.histogram(
                    cell_ang, bins=16, range=(0, 360), weights=cell_mag
                )
                hist_grad.append(cell_hist)
        hist_grad_arr = np.concatenate(hist_grad).astype(np.float32)

        # Combine and L2-normalize
        feat = np.concatenate([hist_color, hist_grad_arr])
        norm = np.linalg.norm(feat)
        return feat / norm if norm > 0 else feat

    except Exception as exc:
        print(f"  [WARN] extract_features({img_path}): {exc}", flush=True)
        return None


def extract_features_from_bytes(img_bytes: bytes) -> Optional[np.ndarray]:
    """Extract features from raw image bytes (for uploaded query images)."""
    try:
        # Check image signature (magic number)
        if not verify_image_signature(img_bytes):
            print("  [WARN] extract_features_from_bytes: Invalid image signature", flush=True)
            return None

        nparr = np.frombuffer(img_bytes, np.uint8)
        img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img_bgr is None:
            return None
        tmp = os.path.join(BASE_DIR, f'_tmp_query_{os.getpid()}_{int(time.time() * 1000)}.jpg')
        try:
            cv2.imwrite(tmp, img_bgr)
            vec = extract_features(tmp)
            return vec
        finally:
            if os.path.exists(tmp):
                os.remove(tmp)
    except Exception as exc:
        print(f"  [WARN] extract_features_from_bytes: {exc}", flush=True)
        return None


# --- Dataset builder ---

def collect_image_paths() -> list:
    """Walk all IMAGE_SOURCES. Returns list of (abs_path, rel_url) tuples, deduplicated."""
    import sqlite3
    
    db_path = os.path.join(BASE_DIR, 'database.sqlite')
    valid_urls = set()
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        cursor.execute("SELECT DISTINCT image_url FROM products WHERE image_url LIKE '/uploads/%'")
        for row in cursor.fetchall():
            url = row[0]
            if url:
                valid_urls.add(url.replace('\\', '/').strip().lower())
        conn.close()
        print(f"  [DB] Loaded {len(valid_urls)} active product image URLs from database", flush=True)
    except Exception as e:
        print(f"  [DB] Warning: could not load image URLs from database: {e}", flush=True)

    seen: set = set()
    results: list = []
    for src in IMAGE_SOURCES:
        if not os.path.isdir(src['dir']):
            print(f"  [SKIP] Directory not found: {src['dir']}", flush=True)
            continue
        count = 0
        for root, _, files in os.walk(src['dir']):
            for fname in sorted(files):
                if not fname.lower().endswith(VALID_EXTS):
                    continue
                abs_path = os.path.join(root, fname)
                rel = os.path.relpath(abs_path, BASE_DIR).replace('\\', '/')
                key = rel.lower()
                if key in seen:
                    continue
                seen.add(key)
                
                rel_url = '/' + rel
                # Filter: Only index the image if it exists in the active database catalog
                if valid_urls and rel_url.lower() not in valid_urls:
                    continue
                    
                results.append((abs_path, rel_url))
                count += 1
        print(f"  [{src['label']}] Found {count} matching active images in {src['dir']}", flush=True)
    return results


def build_dataset() -> None:
    """Index all catalog images and save cache. Runs in a background thread."""
    global feature_matrix, image_paths, dataset_status, dataset_progress

    with _lock:
        dataset_status = "building"
        dataset_progress = 0

    print("\n[image_search] === Building catalog index (OpenCV mode) ===", flush=True)
    t0 = time.time()
    pairs = collect_image_paths()
    total = len(pairs)
    print(f"[image_search] Total images to index: {total}", flush=True)

    if total == 0:
        print("[image_search] No images found - aborting.", flush=True)
        with _lock:
            dataset_status = "empty"
        return

    vectors: list = []
    rel_paths: list = []

    for i, (abs_path, rel_url) in enumerate(pairs):
        vec = extract_features(abs_path)
        if vec is not None:
            vectors.append(vec)
            rel_paths.append(rel_url)

        prog = int((i + 1) / total * 100)
        with _lock:
            dataset_progress = prog

        if (i + 1) % 500 == 0 or (i + 1) == total:
            elapsed = time.time() - t0
            rate = (i + 1) / elapsed if elapsed > 0 else 0
            eta = (total - i - 1) / rate if rate > 0 else 0
            print(
                f"  Progress: {i + 1}/{total} ({prog}%) | "
                f"{rate:.0f} img/s | ETA {eta:.0f}s",
                flush=True,
            )

    if not vectors:
        print("[image_search] ERROR: No valid vectors extracted.", flush=True)
        with _lock:
            dataset_status = "empty"
        return

    mat = np.array(vectors, dtype=np.float32)

    # Save cache to disk so next restart loads instantly
    try:
        cache = {
            'feature_vectors': mat,
            'image_paths': rel_paths,
            'version': 3,
        }
        with open(CACHE_FILE, 'wb') as f:
            pickle.dump(cache, f, protocol=4)
        elapsed = time.time() - t0
        print(
            f"[image_search] Cache saved ({mat.nbytes / 1e6:.1f} MB) in {elapsed:.1f}s",
            flush=True,
        )
    except Exception as exc:
        print(f"[image_search] Cache save failed: {exc}", flush=True)

    with _lock:
        feature_matrix = mat
        image_paths = rel_paths
        dataset_status = "ready"
        dataset_progress = 100

    elapsed = time.time() - t0
    print(
        f"[image_search] Catalog ready: {len(rel_paths)} images indexed in {elapsed:.1f}s",
        flush=True,
    )


def load_or_build() -> None:
    """Load cache if valid; otherwise start a background build thread."""
    global feature_matrix, image_paths, dataset_status

    if os.path.exists(CACHE_FILE):
        print(f"[image_search] Loading cache from {CACHE_FILE}", flush=True)
        try:
            with open(CACHE_FILE, 'rb') as f:
                cache = pickle.load(f)

            vecs = cache.get('feature_vectors', [])
            paths = cache.get('image_paths', [])
            ver = cache.get('version', 0)

            if len(vecs) == 0 or len(paths) == 0:
                raise ValueError("Cache is empty")

            if not isinstance(vecs, np.ndarray):
                vecs = np.array(vecs, dtype=np.float32)
            else:
                vecs = vecs.astype(np.float32)

            # Re-normalise (idempotent for already-normalised vectors)
            norms = np.linalg.norm(vecs, axis=1, keepdims=True)
            norms[norms == 0] = 1
            vecs = vecs / norms

            with _lock:
                feature_matrix = vecs
                image_paths = paths
                dataset_status = "ready"

            print(
                f"[image_search] Loaded {len(paths)} images from cache (v{ver}) - ready!",
                flush=True,
            )
            return

        except Exception as exc:
            print(f"[image_search] Cache invalid ({exc}). Starting background build...", flush=True)

    # No valid cache - build in background so server starts immediately
    t = threading.Thread(target=build_dataset, daemon=True)
    t.start()


# --- API Routes ---

@app.route('/api/ml/status', methods=['GET'])
@require_api_key
def status():
    """Health and progress endpoint. Poll while building."""
    with _lock:
        s = dataset_status
        p = dataset_progress
        n = len(image_paths)
    return jsonify({'status': s, 'indexed': n, 'progress': p})


@app.route('/api/ml/image-search', methods=['POST'])
@require_api_key
def image_search():
    """
    Accept a multipart image upload (field name: 'image').
    Returns top-N catalog matches ordered by similarity score.
    """
    with _lock:
        s = dataset_status
        fm = feature_matrix
        ip = list(image_paths)

    if s in ("building", "starting"):
        return jsonify({
            'error': 'Catalog is still being indexed. Please wait a moment.',
            'progress': dataset_progress,
            'status': s,
        }), 503

    if s == "empty" or fm is None or len(ip) == 0:
        return jsonify({
            'error': 'No images found in catalog. Check /uploads/products/ and /IMG/ directories.'
        }), 400

    if 'image' not in request.files:
        return jsonify({'error': 'No image provided. Send as multipart field named "image".'}), 400

    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'Empty filename'}), 400

    img_bytes = file.read()
    query_vec = extract_features_from_bytes(img_bytes)

    if query_vec is None:
        return jsonify({'error': 'Could not read the uploaded image. Send a valid JPG/PNG.'}), 400

    # Cosine similarity via dot product (vectors are L2-normalised)
    similarities = fm.dot(query_vec)
    top_n = 10
    top_indices = np.argsort(similarities)[::-1][:top_n]
    top_scores = similarities[top_indices]

    print(f"[search] top scores: {top_scores[:5].tolist()}", flush=True)

    # Adaptive threshold: always return at least some results
    if len(top_scores) >= 5:
        threshold = max(0.25, float(top_scores[:5].mean()) * 0.70)
    else:
        threshold = 0.25

    matches = []
    for idx in top_indices:
        score = float(similarities[idx])
        if score < threshold:
            break
        matches.append({
            'image_url': ip[idx],
            'similarity_score': round(score, 4),
        })

    print(f"[search] returning {len(matches)} matches (threshold={threshold:.3f})", flush=True)
    return jsonify({
        'matches': matches,
        'total_indexed': len(ip),
        'message': 'Image search successful',
    })


@app.route('/api/ml/rebuild', methods=['POST'])
@require_api_key
def rebuild():
    """Force a full cache rebuild (Admin use). Deletes old cache and rebuilds."""
    with _lock:
        s = dataset_status
    if s == "building":
        return jsonify({'message': 'Already building'}), 409
    if os.path.exists(CACHE_FILE):
        os.remove(CACHE_FILE)
    t = threading.Thread(target=build_dataset, daemon=True)
    t.start()
    return jsonify({'message': 'Rebuild started. Poll /api/ml/status for progress.'})


# --- Entry point ---
if __name__ == '__main__':
    load_or_build()
    print("[image_search] Starting server on port 5001...", flush=True)
    app.run(host='0.0.0.0', port=5001, debug=False, threaded=True)
