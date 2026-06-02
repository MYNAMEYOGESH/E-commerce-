// ─── Category Taxonomy ──────────────────────────────────────────────────────
// Single source of truth for all gender/category/subcategory data in the app.

export type Gender = 'Women' | 'Men' | 'Kids';

export interface SubCat {
  label: string;
  value: string;
}

export interface CategoryGroup {
  gender:      Gender;
  color:       string;          // Tailwind text color
  bgColor:     string;          // Tailwind bg color
  accent:      string;          // hex accent for inline styles
  icon:        string;          // emoji icon
  categories:  SubCat[];
  sizes:       string[];
  ageGroups?:  string[];
}

export const CATEGORY_MAP: CategoryGroup[] = [
  {
    gender:   'Women',
    color:    'text-maroon',
    bgColor:  'bg-maroon',
    accent:   '#7B1F28',
    icon:     '👗',
    categories: [
      { label: 'Sarees',      value: 'Sarees'      },
      { label: 'Lehengas',    value: 'Lehengas'    },
      { label: 'Suits',       value: 'Suits'       },
      { label: 'Kurtis',      value: 'Kurtis'      },
      { label: 'Dupattas',    value: 'Dupattas'    },
      { label: 'Anarkali',    value: 'Anarkali'    },
      { label: 'Accessories', value: 'Accessories' },
    ],
    sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'],
  },
  {
    gender:   'Men',
    color:    'text-blue-800',
    bgColor:  'bg-blue-800',
    accent:   '#1e40af',
    icon:     '👔',
    categories: [
      { label: 'Kurtas',    value: 'Kurtas'    },
      { label: 'Sherwanis', value: 'Sherwanis' },
      { label: 'Shirts',    value: 'Shirts'    },
      { label: 'T-Shirts',  value: 'T-Shirts'  },
      { label: 'Jeans',     value: 'Jeans'     },
      { label: 'Trousers',  value: 'Trousers'  },
      { label: 'Ethnic Sets', value: 'Ethnic Sets' },
    ],
    sizes: ['S', 'M', 'L', 'XL', 'XXL', '3XL', '28', '30', '32', '34', '36', '38', '40'],
  },
  {
    gender:    'Kids',
    color:     'text-emerald-700',
    bgColor:   'bg-emerald-700',
    accent:    '#047857',
    icon:      '🧒',
    categories: [
      { label: "Boys Wear",     value: 'Boys Wear'     },
      { label: "Girls Wear",    value: 'Girls Wear'    },
      { label: "Ethnic Kids",   value: 'Ethnic Kids'   },
      { label: "Casual Wear",   value: 'Casual Wear'   },
      { label: "School Wear",   value: 'School Wear'   },
      { label: "Party Wear",    value: 'Party Wear Kids'},
    ],
    sizes:     ['2-3Y', '3-5Y', '5-7Y', '7-9Y', '9-11Y', '11-13Y', '13-15Y'],
    ageGroups: ['0-2 years', '3-5 years', '6-10 years', '11-15 years'],
  },
];

// Helper: get group by gender
export const getCategoryGroup = (gender: Gender): CategoryGroup | undefined =>
  CATEGORY_MAP.find(g => g.gender === gender);

// All genders flat
export const ALL_GENDERS: Gender[] = ['Women', 'Men', 'Kids'];

// All sub-categories flat (for seed use)
export const ALL_CATEGORIES_FLAT = CATEGORY_MAP.flatMap(g =>
  g.categories.map(c => ({ gender: g.gender, category: c.value }))
);
