/**
 * express_integration.js
 * 
 * Example Express router integrating the Node.js gateway with the Python 
 * AI service running on port 5002.
 */

import express from 'express';
import multer from 'multer';
import axios from 'axios';
import FormData from 'form-data';

const router = express.Router();

// Initialize Multer to parse image uploads directly into memory buffer
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

router.post('/api/image-search', upload.single('image'), async (req, res) => {
  // 1. Validation
  if (!req.file) {
    return res.status(400).json({ error: 'No image uploaded.' });
  }

  try {
    // 2. Wrap image buffer in Multipart Form Data
    const formData = new FormData();
    formData.append('image', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });

    // 3. Request similarity classification from the Python AI Service (Port 5002)
    const pythonResponse = await axios.post('http://localhost:5002/api/search', formData, {
      headers: {
        ...formData.getHeaders()
      }
    });

    const data = pythonResponse.data;

    // 4. Evaluate AI response status
    if (data.status === 'success') {
      const matchedPath = data.match.path; // e.g. "IMG/Women/Kurti/item123.jpg"

      /**
       * Mongoose DB Fetch Example:
       * 
       * const product = await Product.findOne({ image: matchedPath });
       * if (!product) {
       *   return res.json({ status: 'not_found', message: 'Product Not Available' });
       * }
       * return res.json({ status: 'success', match: product });
       */
      
      return res.json({
        status: 'success',
        match: {
          path: matchedPath,
          similarity: data.match.similarity,
          // Placeholder details - replace with database query details
          name: matchedPath.split('/').pop().replace(/\.[^/.]+$/, "").replace(/[-_]/g, ' '),
          price: 1999
        }
      });
      
    } else {
      // Return 'Product Not Available' as specified in design requirements
      return res.json({
        status: 'not_found',
        message: 'Product Not Available'
      });
    }

  } catch (error) {
    console.error('AI Service communication failed:', error.message);
    res.status(500).json({ error: 'Failed to process AI image search.' });
  }
});

export default router;
