import os
import cv2
import numpy as np
import tensorflow as tf
from tensorflow.keras.applications import ResNet50
from tensorflow.keras.layers import Dense, GlobalAveragePooling2D, Input, Lambda
from tensorflow.keras.models import Model
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from sklearn.model_selection import train_test_split
import pickle

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOADS_ROOT = os.path.join(BASE_DIR, 'uploads', 'products')
MODEL_OUT = os.path.join(BASE_DIR, 'siamese_recommendation_model.pkl')

# ── 1. Siamese Network Architecture ──────────────────────────────────────────
def build_base_network():
    """Base ResNet50 model for feature extraction."""
    base_model = ResNet50(weights='imagenet', include_top=False, input_shape=(224, 224, 3))
    # Freeze the base model to prevent destroying pretrained weights initially
    base_model.trainable = False
    
    x = base_model.output
    x = GlobalAveragePooling2D()(x)
    x = Dense(1024, activation='relu')(x)
    # L2 Normalization layer for cosine distance compatibility
    embeddings = Lambda(lambda t: tf.math.l2_normalize(t, axis=1))(x)
    
    return Model(inputs=base_model.input, outputs=embeddings, name="base_feature_extractor")

# Triplet Loss Function
def triplet_loss(y_true, y_pred, alpha=0.2):
    """
    Calculates triplet loss. 
    y_pred contains anchor, positive, and negative embeddings concatenated.
    """
    total_length = y_pred.shape[-1]
    emb_size = total_length // 3
    
    anchor = y_pred[:, :emb_size]
    positive = y_pred[:, emb_size:2*emb_size]
    negative = y_pred[:, 2*emb_size:]
    
    pos_dist = tf.reduce_sum(tf.square(anchor - positive), axis=-1)
    neg_dist = tf.reduce_sum(tf.square(anchor - negative), axis=-1)
    
    basic_loss = pos_dist - neg_dist + alpha
    loss = tf.maximum(basic_loss, 0.0)
    return loss

def build_siamese_model(base_network):
    """Combines base network into a Siamese architecture."""
    anchor_input = Input(shape=(224, 224, 3), name='anchor_input')
    pos_input = Input(shape=(224, 224, 3), name='positive_input')
    neg_input = Input(shape=(224, 224, 3), name='negative_input')
    
    emb_a = base_network(anchor_input)
    emb_p = base_network(pos_input)
    emb_n = base_network(neg_input)
    
    # Concatenate embeddings for the custom loss function
    output = tf.keras.layers.Concatenate(axis=-1)([emb_a, emb_p, emb_n])
    
    siamese_net = Model(inputs=[anchor_input, pos_input, neg_input], outputs=output)
    siamese_net.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=0.0001), loss=triplet_loss)
    return siamese_net

# ── 2. Data Preparation & Hard Negative Generation ───────────────────────────
def load_dataset_paths():
    """Loads all image paths. Treats each unique image as its own product class."""
    paths = []
    labels = []
    categories = []
    
    exts = ('.jpg', '.jpeg', '.png', '.webp')
    class_id = 0
    for root, _, files in os.walk(UPLOADS_ROOT):
        for f in files:
            if f.lower().endswith(exts):
                full_path = os.path.join(root, f)
                category = os.path.basename(root)
                paths.append(full_path)
                labels.append(class_id)
                categories.append(category)
                class_id += 1 # Each image is unique product in our current dataset
    return paths, labels, categories

# Data Augmentation to simulate multiple views of the SAME product
data_aug = ImageDataGenerator(
    rotation_range=30,
    zoom_range=0.2,
    brightness_range=[0.8, 1.2],
    horizontal_flip=True
)

def load_and_preprocess(img_path):
    img = cv2.imread(img_path)
    if img is None:
        return np.zeros((224, 224, 3))
    img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    img = cv2.resize(img, (224, 224))
    img = tf.keras.applications.resnet50.preprocess_input(img.astype(np.float32))
    return img

def generate_triplets(paths, labels, categories, batch_size=16):
    """Generates Anchor, Positive (augmented), and Negative (hard/random) triplets."""
    paths = np.array(paths)
    labels = np.array(labels)
    categories = np.array(categories)
    num_samples = len(paths)
    
    while True:
        anchor_batch = []
        pos_batch = []
        neg_batch = []
        
        for _ in range(batch_size):
            # Anchor
            idx_a = np.random.randint(0, num_samples)
            anchor_path = paths[idx_a]
            anchor_img = load_and_preprocess(anchor_path)
            
            # Positive: Augmented version of the anchor (simulating another view)
            pos_img = data_aug.random_transform(anchor_img)
            
            # Negative: Different product. Try to find a "hard" negative (same category, different product)
            anchor_cat = categories[idx_a]
            same_cat_indices = np.where(categories == anchor_cat)[0]
            
            if len(same_cat_indices) > 1:
                idx_n = np.random.choice(same_cat_indices)
                while idx_n == idx_a:
                    idx_n = np.random.choice(same_cat_indices)
            else:
                idx_n = np.random.randint(0, num_samples)
                
            neg_path = paths[idx_n]
            neg_img = load_and_preprocess(neg_path)
            
            anchor_batch.append(anchor_img)
            pos_batch.append(pos_img)
            neg_batch.append(neg_img)
            
        yield [np.array(anchor_batch), np.array(pos_batch), np.array(neg_batch)], np.zeros((batch_size, 1))

# ── 3. Training & Embedding Extraction ───────────────────────────────────────
if __name__ == "__main__":
    print("1. Loading Dataset Paths...")
    paths, labels, categories = load_dataset_paths()
    print(f"   Found {len(paths)} product images.")
    
    print("2. Building Siamese Network...")
    base_net = build_base_network()
    siamese_model = build_siamese_model(base_net)
    
    print("3. Training Siamese Network (Triplet Loss)...")
    epochs = 3 
    steps_per_epoch = max(1, len(paths) // 16)
    
    triplet_generator = generate_triplets(paths, labels, categories, batch_size=16)
    
    siamese_model.fit(
        triplet_generator,
        steps_per_epoch=steps_per_epoch,
        epochs=epochs
    )
    
    print("4. Extracting Final Product Embeddings...")
    embeddings = []
    catalog_index = []
    
    for i, path in enumerate(paths):
        img = load_and_preprocess(path)
        img_batch = np.expand_dims(img, axis=0)
        emb = base_net.predict(img_batch, verbose=0)[0]
        embeddings.append(emb)
        
        rel_url = '/' + os.path.relpath(path, BASE_DIR).replace('\\', '/')
        catalog_index.append({
            'product_id': labels[i],
            'path': path,
            'rel_url': rel_url,
            'category': categories[i]
        })
        
        if (i+1) % 100 == 0:
            print(f"   Extracted {i+1}/{len(paths)}")
            
    embeddings_arr = np.array(embeddings)
    
    print("5. Saving Siamese Model and Embeddings...")
    model_data = {
        'catalog_index': catalog_index,
        'image_vectors': embeddings_arr
    }
    
    with open(MODEL_OUT, 'wb') as f:
        pickle.dump(model_data, f)
        
    base_net.save_weights(os.path.join(BASE_DIR, 'siamese_base_weights.h5'))
    print(f"Done! Model saved to {MODEL_OUT}")
