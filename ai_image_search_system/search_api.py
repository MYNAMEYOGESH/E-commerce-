import os
import io
import numpy as np
from keras.applications.mobilenet_v2 import MobileNetV2, preprocess_input  # type: ignore
from keras.preprocessing import image  # type: ignore
from flask import Flask, request, jsonify
from flask_cors import CORS  # type: ignore

app = Flask(__name__)
CORS(app)  # type: ignore

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
EMBEDDINGS_PATH = os.path.join(BASE_DIR, 'embeddings.npy')
PATHS_PATH = os.path.join(BASE_DIR, 'paths.npy')

# 1. Initialize MobileNetV2 Model (headless)
print("Loading MobileNetV2 feature extractor...")
model = MobileNetV2(
    weights='imagenet', 
    include_top=False, 
    pooling='avg', 
    input_shape=(224, 224, 3)
)

# 2. Load Precomputed Embeddings and Paths
dataset_embeddings = None
dataset_paths = None

if os.path.exists(EMBEDDINGS_PATH) and os.path.exists(PATHS_PATH):
    dataset_embeddings = np.load(EMBEDDINGS_PATH)
    dataset_paths = np.load(PATHS_PATH, allow_pickle=True)
    print(f"Loaded {len(dataset_paths)} dataset embeddings successfully.")
else:
    print("⚠️ WARNING: Embeddings not found. Please run generate_embeddings.py first.")

def extract_query_embedding(img_stream):
    """Preprocess query image stream and extract embedding."""
    if hasattr(img_stream, 'read'):
        img_stream = io.BytesIO(img_stream.read())
    img = image.load_img(img_stream, target_size=(224, 224))
    img_array = image.img_to_array(img)
    img_array = np.expand_dims(img_array, axis=0)
    img_array = preprocess_input(img_array)
    
    embedding = model.predict(img_array, verbose=0)[0]
    norm = np.linalg.norm(embedding)
    return embedding / norm if norm > 0 else embedding

@app.route('/api/search', methods=['POST'])
def search_product():
    global dataset_embeddings, dataset_paths
    
    if dataset_embeddings is None or dataset_paths is None:
        return jsonify({"error": "Similarity index is empty. Model not seeded."}), 503

    if 'image' not in request.files:
        return jsonify({"error": "No image file uploaded in 'image' field."}), 400

    file = request.files['image']
    if file.filename == '':
        return jsonify({"error": "Empty filename."}), 400

    try:
        # 1. Extract query embedding
        query_vec = extract_query_embedding(file.stream)

        # 2. Compute similarity (cosine similarity via dot product since both are L2-normalized)
        similarities = np.dot(dataset_embeddings, query_vec)

        # 3. Find top K matches (sorted by similarity score descending)
        top_k = 12
        sorted_indices = np.argsort(similarities)[::-1][:top_k]
        
        matches = []
        for idx in sorted_indices:
            score = float(similarities[idx])
            matches.append({
                "path": str(dataset_paths[idx]),
                "similarity": round(score, 4)
            })

        # 4. Apply threshold criteria on the best match
        best_score = matches[0]["similarity"] if matches else 0.0
        SIMILARITY_THRESHOLD = 0.70  # Customizable confidence threshold
        
        if best_score >= SIMILARITY_THRESHOLD:
            return jsonify({
                "status": "success",
                "match": matches[0],
                "matches": matches
            }), 200
        else:
            # Under threshold -> Return strict not available response
            return jsonify({
                "status": "not_found",
                "message": "Product Not Available",
                "best_score": best_score
            }), 200

    except Exception as e:
        print(f"Error during search: {e}")
        return jsonify({"error": "Internal server processing error."}), 500

if __name__ == '__main__':
    # Running AI Service on port 5002
    app.run(host='0.0.0.0', port=5002, debug=False)
