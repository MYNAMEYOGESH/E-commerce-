/**
 * CATALOGUE IMAGE LIBRARY — Sanskriti Boutique
 *
 * All images are served from the local /uploads/products/ directory.
 * These are real catalogue photos stored on disk and served by Express.
 *
 * Usage: import { CAT_SAREES } from '../utils/images';
 */

// ─── Helper: build a local upload URL ────────────────────────────────────────
const local = (path: string) => `/uploads/products/${path}`;

// ─── SAREES ──────────────────────────────────────────────────────────────────
const SAREE_1  = local('women/Saree/0315462e_imgi_217_muqayyash-embroidered-teal-green-shimmer-net-saree-sarv183732-1-720x1080.jpg');
const SAREE_2  = local('women/Sarees/imgi_137_71rIAK_hSDL_AC_UY1100.jpg');
const SAREE_3  = local('women/Sarees/imgi_138_south-indian-traditional-half-saree-for-women.jpg');
const SAREE_4  = local('women/Sarees/imgi_139_1706068133295_SKU-0276_0.jpg');
const SAREE_5  = local('women/Saree/0718951b_imgi_193_sr27355-d.jpg');

// ─── LEHENGAS ────────────────────────────────────────────────────────────────
const LEHENGA_1 = local('women/Lehenga/013cdd55_imgi_142_DesignerRaniPinkBridalLehengaCholiWithEmbroidery_Handwork_3-973941.jpg');
const LEHENGA_2 = local('women/Lehengas/imgi_126_south-indian-traditional-half--1743575211.jpg');
const LEHENGA_3 = local('women/Lehengas/imgi_128_WhatsApp-Image-2024-07-18-at-4_55_45-PM.jpg');
const LEHENGA_4 = local('women/Lehenga/015a0500_imgi_171_rn-image_picker_lib_temp_0db3ed87-9629-4df7-964a-5614c3d427a3.jpg');

// ─── SUITS / ANARKALI ────────────────────────────────────────────────────────
const SUIT_1   = local('women/Suits/01819ab3_1 (1).jpeg');
const SUIT_2   = local('women/Suits/07f73e6a_lhm85-2013-05-11-16-15-41.png');
const ANARKALI_1 = local('women/Anarkali/005a7f72_images (59).jpeg');
const ANARKALI_2 = local('women/Anarkali/0108638b_images (153).jpeg');

// ─── KURTIS ──────────────────────────────────────────────────────────────────
const KURTI_1  = local('women/Kurti/00c862c5_images (326).jpeg');
const KURTI_2  = local('women/Kurti/0210a257_images (27).jpeg');
const KURTI_3  = local('women/Kurtis/2nd-dec-Blog.jpeg');
const KURTI_4  = local('women/Kurtis/3032-e-500x500.jpeg');

// ─── DUPATTAS ────────────────────────────────────────────────────────────────
const DUPATTA_1 = local('women/Dupattas/Bridal_Lehenga_Dupatta_Drape_480x480.jpeg');
const DUPATTA_2 = local('women/Dupatta/00232009_images (10).jpeg');

// ─── ACCESSORIES ─────────────────────────────────────────────────────────────
const ACC_1    = local('women/Accessories/005d4493_images (132).jpeg');
const ACC_2    = local('women/Accessories/009e3eed_images (134).jpeg');

// ─── Hero Banners ────────────────────────────────────────────────────────────
export const HERO_SAREE   = LEHENGA_1;   // Rich bridal pink — great hero shot
export const HERO_LEHENGA = SAREE_1;     // Teal embroidered net — AI search banner

// ─── Category Circles ─────────────────────────────────────────────────────────
export const CAT_SAREES      = SAREE_2;
export const CAT_LEHENGAS    = LEHENGA_1;
export const CAT_SUITS       = SUIT_1;
export const CAT_KURTIS      = KURTI_1;
export const CAT_DUPATTAS    = DUPATTA_1;
export const CAT_ACCESSORIES = ACC_1;

// ─── Deals of the Day ────────────────────────────────────────────────────────
export const DEAL_BANARASI   = SAREE_2;
export const DEAL_LEHENGA    = LEHENGA_1;
export const DEAL_ANARKALI   = ANARKALI_1;
export const DEAL_KANJIVARAM = SAREE_5;

// ─── AI Recommendations ──────────────────────────────────────────────────────
export const REC_IMGS = [
  SAREE_3,
  LEHENGA_3,
  ANARKALI_2,
  KURTI_2,
  DUPATTA_2,
];

// ─── Trending Now ─────────────────────────────────────────────────────────────
export const TREND_IMGS = [
  LEHENGA_2,
  LEHENGA_4,
  ANARKALI_1,
];

// ─── Inspiration Grid ─────────────────────────────────────────────────────────
export const INSP_GRID_IMGS = [
  SAREE_1,
  LEHENGA_1,
  ANARKALI_2,
  KURTI_3,
  SAREE_4,
  LEHENGA_3,
  SUIT_2,
  DUPATTA_1,
];

// ─── Visual Search Results ────────────────────────────────────────────────────
export const VISUAL_RESULT_IMGS = [
  SAREE_2,
  ANARKALI_1,
  LEHENGA_1,
  KURTI_1,
  SAREE_5,
  ANARKALI_2,
];

// ─── Dashboard AI Picks ───────────────────────────────────────────────────────
export const DASH_PICK_IMGS = [
  SAREE_3,
  LEHENGA_4,
  KURTI_4,
  ACC_2,
];

// ─── Product Images for Seed ─────────────────────────────────────────────────
export const PRODUCT_IMG_MAP: Record<string, string> = {
  // Women's Wear
  'Royal Banarasi Silk Saree':   SAREE_2,
  'Designer Bridal Lehenga':     LEHENGA_1,
  'Embroidered Anarkali Suit':   ANARKALI_1,
  'Patiala Salwar Suit':         SUIT_1,
  'Bandhani Print Kurti':        KURTI_3,
  'Kanjeevaram Silk Saree':      SAREE_5,
  'Party Wear Lehenga':          LEHENGA_3,
  'Phulkari Embroidery Dupatta': DUPATTA_2,
  'Banarasi Silk Dupatta':       DUPATTA_1,
  'Kundan Necklace Set':         ACC_1,
};
