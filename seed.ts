import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

const db = new Database('database.sqlite');

// Pexels CDN helper
const px = (id: number, w = 800) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

// Verified Pexels IDs for each section
const W = { S1:37054325, S2:9419023, S3:30703869, S4:28135787, S5:8750028, L1:33343580, L2:12062663, L3:33343604, T1:33824984, T2:33363057, T3:19271174 };
// Men & Kids: using general fashion/clothing Pexels IDs that reliably exist
const M = { K1:1536619, K2:1040945, K3:3807517, K4:2955380, K5:2896840, SH1:3622608, SH2:1183266, SH3:1040894 };
const K = { B1:1620698, B2:1682462, G1:1620779, G2:1622959, E1:2880823, E2:2880849 };

async function seed() {
  // ─── Schema ────────────────────────────────────────────────────────────────
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin', 'employee', 'customer')) NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, category TEXT NOT NULL,
      gender_category TEXT DEFAULT 'Women',
      sub_category TEXT, size TEXT DEFAULT 'Free Size', age_group TEXT,
      description TEXT, price REAL NOT NULL, stock INTEGER NOT NULL,
      image_url TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Safe migrations
  const existingCols = (db.pragma('table_info(products)') as any[]).map((c: any) => c.name);
  const migrate = (col: string, def: string) => {
    if (!existingCols.includes(col)) {
      db.exec(`ALTER TABLE products ADD COLUMN ${col} ${def}`);
      console.log(`  ✅ Migrated: products.${col}`);
    }
  };
  migrate('gender_category', "TEXT DEFAULT 'Women'");
  migrate('sub_category', 'TEXT');
  migrate('size', "TEXT DEFAULT 'Free Size'");
  migrate('age_group', 'TEXT');

  db.exec(`CREATE TABLE IF NOT EXISTS wishlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, product_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id), FOREIGN KEY (product_id) REFERENCES products(id),
    UNIQUE(user_id, product_id)
  )`);

  // ─── Users ─────────────────────────────────────────────────────────────────
  const adminEmail    = '2001yogesh2001yogesh@gmail.com';
  const customerEmail = 'customer@example.com';
  if (!db.prepare('SELECT id FROM users WHERE email=?').get(adminEmail)) {
    db.prepare('INSERT INTO users (name,email,password,role) VALUES(?,?,?,?)')
      .run('Admin Yogesh', adminEmail, await bcrypt.hash('admin123',10), 'admin');
    console.log('✅ Admin created');
  }
  if (!db.prepare('SELECT id FROM users WHERE email=?').get(customerEmail)) {
    db.prepare('INSERT INTO users (name,email,password,role) VALUES(?,?,?,?)')
      .run('Sample Customer', customerEmail, await bcrypt.hash('customer123',10), 'customer');
    console.log('✅ Customer created');
  }

  // ─── Products ──────────────────────────────────────────────────────────────
  type P = { name:string; category:string; gender_category:string; sub_category:string;
             size:string; age_group:string; description:string; price:number; stock:number; image_url:string; };

  const products: P[] = [
    // ── WOMEN ──────────────────────────────────────────────────────────────────
    // Sarees
    { name:'Royal Banarasi Silk Saree',   category:'Sarees',   gender_category:'Women', sub_category:'Silk',    size:'Free Size', age_group:'', description:'Handwoven pure silk with intricate zari work.',           price:15000, stock:10, image_url:px(W.S1) },
    { name:'Kanjeevaram Silk Saree',      category:'Sarees',   gender_category:'Women', sub_category:'Silk',    size:'Free Size', age_group:'', description:'Temple-bordered Kanjeevaram in jewel tones.',              price:22000, stock:8,  image_url:px(W.S2) },
    { name:'Chiffon Party Saree',         category:'Sarees',   gender_category:'Women', sub_category:'Chiffon', size:'Free Size', age_group:'', description:'Light flowy chiffon with floral prints.',                  price:3200,  stock:25, image_url:px(W.S3) },
    { name:'Organza Embroidered Saree',   category:'Sarees',   gender_category:'Women', sub_category:'Organza', size:'Free Size', age_group:'', description:'Delicate hand-embroidered border.',                        price:7500,  stock:12, image_url:px(W.S4) },
    { name:'Cotton Tant Saree',           category:'Sarees',   gender_category:'Women', sub_category:'Cotton',  size:'Free Size', age_group:'', description:'Lightweight handloom cotton for everyday elegance.',        price:1200,  stock:40, image_url:px(W.S5) },
    { name:'Georgette Ruffle Saree',      category:'Sarees',   gender_category:'Women', sub_category:'Designer',size:'Free Size', age_group:'', description:'Modern ruffle saree with ready-made blouse.',              price:4500,  stock:15, image_url:px(W.S3) },
    // Lehengas
    { name:'Designer Bridal Lehenga',     category:'Lehengas', gender_category:'Women', sub_category:'Bridal',  size:'S',         age_group:'', description:'Exquisite bridal with stone, mirror & dabka work.',         price:45000, stock:5,  image_url:px(W.L1) },
    { name:'Party Wear Lehenga',          category:'Lehengas', gender_category:'Women', sub_category:'Party',   size:'M',         age_group:'', description:'Sequinned lehenga for cocktail parties.',                   price:8999,  stock:15, image_url:px(W.L2) },
    { name:'Anarkali Lehenga Set',        category:'Lehengas', gender_category:'Women', sub_category:'Anarkali',size:'L',         age_group:'', description:'Floor-length Anarkali with flared lehenga.',               price:12000, stock:10, image_url:px(W.L3) },
    { name:'Indo-Western Crop Top Lehenga',category:'Lehengas', gender_category:'Women', sub_category:'Fusion',  size:'M',         age_group:'', description:'Chic crop top with heavily flared printed skirt.',         price:9500,  stock:12, image_url:px(W.L2) },
    // Suits & Kurtis
    { name:'Embroidered Anarkali Suit',   category:'Suits',    gender_category:'Women', sub_category:'Anarkali',size:'M',         age_group:'', description:'Floor-length with heavy embroidery & organza dupatta.',      price:8500,  stock:15, image_url:px(W.T1) },
    { name:'Patiala Salwar Suit',         category:'Suits',    gender_category:'Women', sub_category:'Patiala', size:'L',         age_group:'', description:'Punjabi patiala suit with phulkari embroidery.',             price:3200,  stock:30, image_url:px(W.T2) },
    { name:'Lucknowi Chikankari Suit',    category:'Suits',    gender_category:'Women', sub_category:'Chikankari',size:'S',       age_group:'', description:'Handcrafted chikankari on soft muslin.',                    price:4800,  stock:12, image_url:px(W.T3) },
    { name:'Bandhani Print Kurti',        category:'Kurtis',   gender_category:'Women', sub_category:'Printed', size:'M',         age_group:'', description:'Vibrant tie-dye bandhani print kurti.',                    price:1100,  stock:50, image_url:px(W.T2) },
    { name:'Mirror Work Kurti Set',       category:'Kurtis',   gender_category:'Women', sub_category:'Embroidered',size:'L',      age_group:'', description:'Gujarati mirror-work kurti with palazzo pants.',            price:1800,  stock:35, image_url:px(W.T3) },
    { name:'Velvet Winter Suit',          category:'Suits',    gender_category:'Women', sub_category:'Winter',  size:'M',         age_group:'', description:'Rich velvet suit with zardozi embroidery for winter.',       price:6500,  stock:20, image_url:px(W.T1) },
    // Accessories
    { name:'Kundan Necklace Set',         category:'Accessories',gender_category:'Women',sub_category:'Jewellery',size:'Free Size',age_group:'',description:'Polki kundan choker with earrings & maang tikka.',         price:3500,  stock:20, image_url:px(W.S4) },
    { name:'Gold-Plated Bangles Set',     category:'Accessories',gender_category:'Women',sub_category:'Jewellery',size:'Free Size',age_group:'',description:'Set of 12 gold-plated bangles with meena work.',           price:1200,  stock:40, image_url:px(W.S4) },
    { name:'Embroidered Potli Bag',       category:'Accessories',gender_category:'Women',sub_category:'Bags',     size:'Free Size',age_group:'',description:'Silk potli bag with pearl tassels.',                         price:899,   stock:60, image_url:px(W.S3) },

    // ── MEN ────────────────────────────────────────────────────────────────────
    { name:'Traditional Kurta Pyjama',    category:'Kurtas',   gender_category:'Men', sub_category:'Ethnic',  size:'L',   age_group:'', description:'Cotton kurta with matching pyjama — perfect for festivals.',     price:1899,  stock:40, image_url:px(M.K1) },
    { name:'Cotton Linen Kurta',          category:'Kurtas',   gender_category:'Men', sub_category:'Casual',  size:'M',   age_group:'', description:'Breathable linen kurta for summer weddings.',                    price:1299,  stock:55, image_url:px(M.K2) },
    { name:'Designer Sherwani',           category:'Sherwanis',gender_category:'Men', sub_category:'Bridal',  size:'XL',  age_group:'', description:'Gold-embroidered heavy sherwani for groom. Royal statement.',   price:28000, stock:8,  image_url:px(M.SH1) },
    { name:'Reception Sherwani',          category:'Sherwanis',gender_category:'Men', sub_category:'Party',   size:'L',   age_group:'', description:'Elegant sherwani in off-white brocade.',                         price:18000, stock:10, image_url:px(M.SH2) },
    { name:'Casual Linen Shirt',          category:'Shirts',   gender_category:'Men', sub_category:'Casual',  size:'M',   age_group:'', description:'Premium linen shirt for everyday smart-casual wear.',            price:1299,  stock:60, image_url:px(M.K3) },
    { name:'Formal Oxford Shirt',         category:'Shirts',   gender_category:'Men', sub_category:'Formal',  size:'L',   age_group:'', description:'Classic formal Oxford weave shirt. Office-ready.',               price:1599,  stock:45, image_url:px(M.K4) },
    { name:'Graphic Print T-Shirt',       category:'T-Shirts', gender_category:'Men', sub_category:'Casual',  size:'S',   age_group:'', description:'Soft cotton graphic tee for everyday wear.',                     price:699,   stock:80, image_url:px(M.K5) },
    { name:'Polo T-Shirt',                category:'T-Shirts', gender_category:'Men', sub_category:'Smart',   size:'M',   age_group:'', description:'Premium polo tee, perfect for semi-casual outings.',             price:999,   stock:70, image_url:px(M.SH3) },
    { name:'Slim Fit Jeans',              category:'Jeans',    gender_category:'Men', sub_category:'Denim',   size:'32',  age_group:'', description:'Stretch denim slim fit jeans.',                                   price:1799,  stock:50, image_url:px(M.K1) },
    { name:'Regular Fit Chinos',          category:'Trousers', gender_category:'Men', sub_category:'Formal',  size:'34',  age_group:'', description:'Comfortable regular-fit chinos for formal occasions.',            price:1499,  stock:45, image_url:px(M.K2) },
    { name:'Men Ethnic Kurta Set',        category:'Ethnic Sets',gender_category:'Men', sub_category:'Festive',size:'L',  age_group:'', description:'Festive kurta + salwar set with self-print jacquard.',           price:2499,  stock:30, image_url:px(M.SH1) },
    { name:'Indo-Western Jodhpuri Suit',  category:'Ethnic Sets',gender_category:'Men', sub_category:'Fusion', size:'M',  age_group:'', description:'Navy blue Jodhpuri suit with golden buttons.',                   price:8500,  stock:15, image_url:px(M.SH2) },
    { name:'Silk Nehru Jacket',           category:'Ethnic Sets',gender_category:'Men', sub_category:'Waistcoat',size:'L',age_group:'', description:'Printed silk Nehru jacket to pair with kurtas.',               price:3200,  stock:25, image_url:px(M.K3) },

    // ── KIDS ───────────────────────────────────────────────────────────────────
    { name:'Boys Kurta Dhoti Set',        category:'Boys Wear',  gender_category:'Kids', sub_category:'Ethnic',  size:'5-7Y',  age_group:'6-10 years',  description:'Cute cotton kurta dhoti for festivals.',              price:799,   stock:50, image_url:px(K.B1) },
    { name:'Boys Graphic Tee + Jeans',    category:'Boys Wear',  gender_category:'Kids', sub_category:'Casual',  size:'7-9Y',  age_group:'6-10 years', description:'Fun graphic tee paired with slim denim.',             price:599,   stock:60, image_url:px(K.B2) },
    { name:'Girls Lehenga Choli',         category:'Girls Wear', gender_category:'Kids', sub_category:'Ethnic',  size:'5-7Y',  age_group:'3-5 years',  description:'Colourful girls lehenga for celebrations.',           price:1199,  stock:35, image_url:px(K.G1) },
    { name:'Girls Frock Party Wear',      category:'Girls Wear', gender_category:'Kids', sub_category:'Party',   size:'9-11Y', age_group:'11-15 years', description:'Puffed sleeve party frock in pastel.',                price:899,   stock:40, image_url:px(K.G2) },
    { name:'Kids Ethnic Sherwani Set',    category:'Ethnic Kids',gender_category:'Kids', sub_category:'Bridal',  size:'7-9Y',  age_group:'6-10 years', description:'Mini sherwani set for little princes at weddings.',    price:1999,  stock:20, image_url:px(K.E1) },
    { name:'Girls Salwar Kameez',         category:'Ethnic Kids',gender_category:'Kids', sub_category:'Traditional',size:'11-13Y',age_group:'11-15 years',description:'Traditional girls salwar kameez with dupatta.',    price:1499,  stock:25, image_url:px(K.E2) },
    { name:'Kids Casual T-Shirt Set',     category:'Casual Wear',gender_category:'Kids', sub_category:'Casual',  size:'3-5Y',  age_group:'3-5 years',  description:'Bright and comfortable kids casual set.',             price:499,   stock:70, image_url:px(K.B1) },
    { name:'School Uniform Shirt',        category:'School Wear',gender_category:'Kids', sub_category:'School',  size:'9-11Y', age_group:'6-10 years', description:'Durable school shirt with easy wash fabric.',         price:349,   stock:100,image_url:px(K.B2) },
    { name:'Toddler Knitted Winter Set',  category:'Casual Wear',gender_category:'Kids', sub_category:'Winter',  size:'2-3Y',  age_group:'0-2 years',  description:'Soft woolen sweater and pants for toddlers.',         price:899,   stock:30, image_url:px(K.G1) },
    { name:'Girls Indo-Western Gown',     category:'Party Wear Kids',gender_category:'Kids',sub_category:'Fusion',size:'13-15Y',age_group:'11-15 years',description:'Elegant layered gown for teen girls.',               price:2199,  stock:20, image_url:px(K.G2) },
  ];

  let added = 0;
  for (const p of products) {
    const exists = db.prepare('SELECT id FROM products WHERE name=?').get(p.name);
    if (!exists) {
      db.prepare(`INSERT INTO products
        (name,category,gender_category,sub_category,size,age_group,description,price,stock,image_url)
        VALUES (?,?,?,?,?,?,?,?,?,?)`)
        .run(p.name, p.category, p.gender_category, p.sub_category, p.size, p.age_group, p.description, p.price, p.stock, p.image_url);
      added++;
    } else {
      // Update image_url and new fields for existing rows
      db.prepare(`UPDATE products SET
        image_url=?, gender_category=?, sub_category=?, size=?, age_group=?
        WHERE name=?`)
        .run(p.image_url, p.gender_category, p.sub_category, p.size, p.age_group, p.name);
    }
  }

  console.log(`\n🎉 Seeding complete! ${added} new products added. ${products.length - added} updated.`);
  db.close();
}

seed().catch(console.error);
