# Cybersecurity Implementation Report
**Project:** Sanskriti Boutique - AI-Powered E-commerce Web Application  
**Tech Stack:** MERN (React, Node.js, Express, SQLite) + Python Flask  
**Prepared For:** MCA Final Year Project Documentation  

---

## 1. Authentication & Authorization Security
We implemented a robust role-based JWT authentication system.

### Best Practices Applied:
- **Password Hashing:** `bcryptjs` is used to hash passwords with a salt factor of 10 before saving to SQLite.
- **JWT Tokens:** Issued on login, signed with a secure `JWT_SECRET`. Tokens expire in 24 hours.
- **Role-Based Access Control (RBAC):** Middleware checks `req.user.role` to protect Admin (`/api/admin/*`) and Employee routes.
- **Rate Limiting (Brute Force Protection):** Implemented `express-rate-limit` on `/api/auth/login` and `/api/auth/register` (max 20 requests per 15 minutes) to mitigate credential stuffing and dictionary attacks.

---

## 2. Express API Security & Middleware
We integrated multiple security layers at the Node.js API level.

### Implementation:
```typescript
import helmet from 'helmet';
import xss from 'xss';
import hpp from 'hpp';
import mongoSanitize from 'express-mongo-sanitize';

// 1. HTTP Headers Security
app.use(helmet({
  contentSecurityPolicy: false, // Customized for local Vite dev server
  crossOriginEmbedderPolicy: false
}));

// 2. Data Sanitization (NoSQL / Object Injection)
app.use(mongoSanitize());

// 3. Custom XSS Sanitization
app.use((req, res, next) => {
  if (req.body) {
    for (const key in req.body) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = xss(req.body[key]);
      }
    }
  }
  next();
});

// 4. Prevent HTTP Parameter Pollution
app.use(hpp());

// 5. Global Rate Limiting (DDoS mitigation)
const globalLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 1000 });
app.use('/api', globalLimiter);
```
- **SQL Injection Prevention:** The system uses `better-sqlite3` prepared statements (`db.prepare('...').run(params)`). By passing parameters as bindings rather than string interpolation, SQL injection is completely prevented.
- **Data Validation:** Zod schemas (`registerSchema`, `loginSchema`) validate the strict type and length of incoming payloads.

---

## 3. Secure File Uploads (Image Search)
To secure the image search feature against malicious file uploads (e.g., uploading a reverse shell script disguised as an image), we implemented **Multer**.

### Backend Implementation:
```typescript
import multer from 'multer';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPG, PNG, and WEBP are allowed.'));
    }
  }
});

app.post('/api/ai/image-search', upload.single('image'), async (req, res) => {
  // File is safely in req.file.buffer. Proceed to send to Python Flask.
});
```

### Frontend Implementation:
We added client-side validation to provide immediate feedback before uploading:
```typescript
const processFile = (f: File) => {
  const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!validTypes.includes(f.type)) return setErrorMsg('Invalid file type.');
  if (f.size > 5 * 1024 * 1024) return setErrorMsg('File size too large. Max 5MB.');
  // Proceed with upload
};
```

---

## 4. AI/ML Flask API Security
The Python Flask API (handling heavy ML tasks like Image Similarity) is not exposed directly to the public internet. Instead, the Node.js backend acts as a **Secure Proxy**. 

### Security Strategy:
1. **API Key Authentication:** Flask verifies an internal token sent by Node.js.
2. **Input Validation:** Flask re-validates the image signature (magic numbers) using `python-magic` to ensure it's a real image, not just a renamed `.exe` or `.py` script.

### Flask Secure Implementation Example:
```python
from flask import Flask, request, jsonify
import magic # python-magic
import os
from functools import wraps

app = Flask(__name__)
INTERNAL_API_KEY = os.getenv("FLASK_INTERNAL_SECRET", "super-secret-key")

def require_api_key(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_header = request.headers.get("Authorization")
        if not auth_header or auth_header != f"Bearer {INTERNAL_API_KEY}":
            return jsonify({"error": "Unauthorized Access"}), 401
        return f(*args, **kwargs)
    return decorated_function

@app.route('/predict', methods=['POST'])
@require_api_key
def predict():
    if 'image' not in request.files:
        return jsonify({"error": "No file part"}), 400
        
    file = request.files['image']
    file_bytes = file.read()
    
    # Security: Verify magic numbers (MIME type via file content, not extension)
    mime_type = magic.from_buffer(file_bytes, mime=True)
    if mime_type not in ['image/jpeg', 'image/png', 'image/webp']:
        return jsonify({"error": "Spoofed file detected"}), 400
        
    # Process image through ResNet50...
    return jsonify({"predictions": [...]}), 200
```

---

## 5. Network & Deployment Security Best Practices
For the production deployment of this MCA project, the following standards apply:
1. **HTTPS/TLS:** All data in transit must be encrypted. Deploy using Nginx or Caddy with Let's Encrypt SSL certificates.
2. **Environment Variables:** Secrets (`JWT_SECRET`, `GEMINI_API_KEY`) are managed via `.env` files and are excluded from version control (`.gitignore`).
3. **CORS:** Cross-Origin Resource Sharing is strictly bound to the frontend production domain (e.g., `https://sanskritiboutique.com`) instead of wildcard `*`.
4. **Body Parsing Limits:** `express.json({ limit: '1mb' })` prevents DoS attacks through massive payload parsing.

## Conclusion
By integrating Helmet, Rate Limiting, strict Input Sanitization, parameterized SQLite queries, RBAC, and a proxy-based internal Flask architecture, the Sanskriti Boutique application demonstrates an industry-standard "Defense in Depth" cybersecurity posture.
