import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

// 1. Example Product Schema
const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  image: { type: String, required: true }, // Saved path like '/images/filename.jpg' or '/images/category/filename.jpg'
  category: { type: String, default: 'default' },
  stock: { type: Number, default: 50 },
  description: { type: String, default: 'A beautiful item from our boutique collection.' }
}, { timestamps: true });

// Check if model already exists to avoid Mongoose OverwriteModelError
const Product = mongoose.models.Product || mongoose.model('Product', productSchema);

// Connection URI - uses env variable or defaults to local development URI
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/sanskriti_boutique';

async function seedProducts() {
  try {
    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB successfully.');

    // Path to your local IMG folder (assumed to be in the backend root)
    const imgDir = path.join(process.cwd(), 'IMG');
    
    if (!fs.existsSync(imgDir)) {
      console.error(`❌ Error: 'IMG' directory not found at ${imgDir}`);
      process.exit(1);
    }

    const productsToInsert = [];
    const supportedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];

    /**
     * Recursively reads files from a directory and populates the products array.
     * Use subfolder names (like MEN, Women, kids) as product categories automatically.
     */
    function scanDirectory(dir, currentCategory = 'default') {
      const files = fs.readdirSync(dir);
      
      for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          // If directory, walk into it recursively and use its name as category
          scanDirectory(fullPath, file.toLowerCase());
        } else {
          const ext = path.extname(file).toLowerCase();
          if (supportedExtensions.includes(ext)) {
            // Format product name from filename (e.g. "red-party-wear_suit.jpg" -> "Red Party Wear Suit")
            const baseName = path.basename(file, ext);
            const formattedName = baseName
              .split(/[-_]/)
              .map(word => word.charAt(0).toUpperCase() + word.slice(1))
              .join(' ');

            // Calculate relative image URL under the Express static folder prefix (/images)
            const relativePathFromImg = path.relative(imgDir, fullPath).replace(/\\/g, '/');
            const imageUrl = `/images/${relativePathFromImg}`;

            // Generate a random price between 500 and 5000 (typical range)
            const randomPrice = Math.floor(Math.random() * (5000 - 500 + 1)) + 500;

            productsToInsert.push({
              name: formattedName,
              price: randomPrice,
              image: imageUrl,
              category: currentCategory
            });
          }
        }
      }
    }

    console.log('Scanning IMG folder...');
    scanDirectory(imgDir);

    if (productsToInsert.length === 0) {
      console.log('⚠️ No valid images found in the IMG folder.');
      return;
    }

    console.log(`Found ${productsToInsert.length} images. Inserting products into MongoDB...`);

    // Optional: Clear existing products in the collection before seeding
    // await Product.deleteMany({});
    
    // Bulk insert for optimal performance
    const insertedProducts = await Product.insertMany(productsToInsert);
    console.log(`✅ Success! Inserted ${insertedProducts.length} products into MongoDB database.`);

  } catch (error) {
    console.error('❌ Database seeding failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

seedProducts();
