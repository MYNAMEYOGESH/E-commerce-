import os
import logging
import sqlite3
import numpy as np
from keras.applications.mobilenet_v2 import MobileNetV2, preprocess_input  # type: ignore
from keras.preprocessing import image  # type: ignore

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Base directory setup
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
EMBEDDINGS_OUT = os.path.join(BASE_DIR, 'embeddings.npy')
PATHS_OUT = os.path.join(BASE_DIR, 'paths.npy')

# Supported image types
SUPPORTED_EXTS = ('.jpg', '.jpeg', '.png', '.webp')
BATCH_SIZE = 64  # Highly optimized batch size for CPU feature extraction

# 1. Initialize Pre-trained MobileNetV2 (headless feature extractor)
logger.info("Initializing MobileNetV2 model...")
try:
    model = MobileNetV2(
        weights='imagenet', 
        include_top=False, 
        pooling='avg', 
        input_shape=(224, 224, 3)
    )
    logger.info("MobileNetV2 loaded successfully.")
except Exception as e:
    logger.error(f"Failed to load MobileNetV2 model: {e}")
    exit(1)

def load_and_preprocess_batch(batch_items):
    """Loads a list of (local_path, db_url) and stacks them into a batch tensor."""
    batch_images = []
    valid_items = []
    
    for local_path, db_url in batch_items:
        try:
            # Safely check image size and validity before loading
            if not os.path.exists(local_path):
                logger.warning(f"File does not exist: {local_path}")
                continue
            if os.path.getsize(local_path) == 0:
                logger.warning(f"Skipping empty file: {local_path}")
                continue
                
            img = image.load_img(local_path, target_size=(224, 224))
            img_arr = image.img_to_array(img)
            batch_images.append(img_arr)
            valid_items.append((local_path, db_url))
        except Exception as exc:
            logger.warning(f"Skipping corrupted or unreadable image {local_path}: {exc}")
            
    if not batch_images:
        return None, []
        
    # Convert list of images to float32 batch tensor (N, 224, 224, 3)
    batch_tensor = np.array(batch_images, dtype=np.float32)
    # Apply standard MobileNetV2 scaling (-1 to 1 range)
    batch_tensor = preprocess_input(batch_tensor)
    
    return batch_tensor, valid_items

def process_dataset():
    db_path = os.path.join(os.path.dirname(BASE_DIR), 'database.sqlite')
    if not os.path.exists(db_path):
        logger.error(f"SQLite database not found at: {db_path}")
        return

    # 1. Scan the database for active product image URLs
    logger.info(f"Connecting to database: {db_path}...")
    try:
        conn = sqlite3.connect(db_path)
        c = conn.cursor()
        c.execute('SELECT DISTINCT image_url FROM products WHERE image_url IS NOT NULL')
        db_urls = [row[0] for row in c.fetchall()]
        conn.close()
    except Exception as e:
        logger.error(f"Failed to query database: {e}")
        return

    logger.info(f"Found {len(db_urls)} product image URLs in database. Resolving local paths...")

    # Resolve local files
    all_items = []
    for url in db_urls:
        # Resolve path relative to MERN root (parent directory of BASE_DIR)
        local_path = os.path.join(os.path.dirname(BASE_DIR), url.lstrip('/'))
        if os.path.exists(local_path):
            all_items.append((local_path, url))
        else:
            # Fallback check - replace backslashes with slashes just in case
            local_path_alt = os.path.join(os.path.dirname(BASE_DIR), url.lstrip('/').replace('/', os.sep))
            if os.path.exists(local_path_alt):
                all_items.append((local_path_alt, url))
            else:
                logger.warning(f"Database references missing file: {local_path} (URL: {url})")

    total_images = len(all_items)
    logger.info(f"Found {total_images} active local product images. Starting batch feature extraction...")

    if total_images == 0:
        logger.warning("No image files to process. Aborting.")
        return

    embeddings = []
    paths = []

    # 2. Batch loop processing
    for i in range(0, total_images, BATCH_SIZE):
        batch_slice = all_items[i : i + BATCH_SIZE]
        
        # Preprocess files in the batch
        batch_tensor, valid_items = load_and_preprocess_batch(batch_slice)
        
        if batch_tensor is not None:
            try:
                # Vectorized batch prediction (substantially faster than individual calls)
                batch_embeddings = model.predict(batch_tensor, batch_size=len(valid_items), verbose=0)
                
                # Apply L2-normalization for each output vector in the batch
                for emb, (local_path, db_url) in zip(batch_embeddings, valid_items):
                    norm = np.linalg.norm(emb)
                    normalized_emb = emb / norm if norm > 0 else emb
                    embeddings.append(normalized_emb)
                    
                    # Store the database URL directly
                    paths.append(db_url)
            except Exception as e:
                logger.error(f"Inference failed on batch slice starting at index {i}: {e}")
                
        # Print neat progress index
        progress = min(i + BATCH_SIZE, total_images)
        percent = (progress / total_images) * 100
        logger.info(f"Progress: {progress}/{total_images} images processed ({percent:.1f}%)")

    if not embeddings:
        logger.error("No valid embeddings were extracted.")
        return

    # 3. Save serialized arrays
    embeddings_arr = np.array(embeddings, dtype=np.float32)
    paths_arr = np.array(paths, dtype=object)

    np.save(EMBEDDINGS_OUT, embeddings_arr)
    np.save(PATHS_OUT, paths_arr)

    logger.info("\n==================================================")
    logger.info("Embedding Batch Generation Successful!")
    logger.info(f"Saved Embeddings Matrix: {EMBEDDINGS_OUT} (Shape: {embeddings_arr.shape})")
    logger.info(f"Saved Paths Array: {PATHS_OUT} (Count: {len(paths_arr)})")
    logger.info("==================================================")

if __name__ == '__main__':
    process_dataset()
