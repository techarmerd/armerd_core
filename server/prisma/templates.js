// 3-Level Taxonomy Definitions (Badminton & Pickleball)
// Level 1: Sport categories
// Level 2: Equipment subcategories (per sport)
// Level 3: Equipment specifications (attributes schema) + SKU variant axes (variantOptions)

export const SPORTS = [
  { slug: 'badminton', name: 'Badminton', sortOrder: 1 },
  { slug: 'pickleball', name: 'Pickleball', sortOrder: 2 }
];

export const slugifyCategory = (name) =>
  String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'other';

export const CATEGORY_TEMPLATES = [
  // ============ BADMINTON (9 subcategories) ============
  {
    sport: 'Badminton',
    slug: 'rackets',
    name: 'Rackets',
    sortOrder: 1,
    allowStringingDefault: true,
    attributes: [
      { key: 'balance', label: 'Balance', options: ['Head heavy', 'Even', 'Head light'] },
      { key: 'flexibility', label: 'Flexibility', options: ['Extra stiff', 'Stiff', 'Medium', 'Flexible'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. High Modulus Graphite' },
      { key: 'maxTension', label: 'Max tension (lbs)', placeholder: 'e.g. 28' }
    ],
    variantOptions: ['weight', 'gripSize', 'colour']
  },
  {
    sport: 'Badminton',
    slug: 'shuttlecocks',
    name: 'Shuttlecocks',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'featherType', label: 'Type', options: ['Goose Feather', 'Duck Feather', 'Nylon / Synthetic'] },
      { key: 'speed', label: 'Speed', options: ['76 (Slow)', '77 (Medium)', '78 (Fast)', 'Slow', 'Medium', 'Fast'] },
      { key: 'material', label: 'Cork / skirt material', placeholder: 'e.g. Natural cork, feather / nylon' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Badminton',
    slug: 'shoes',
    name: 'Shoes',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'courtType', label: 'Court type', options: ['Indoor non-marking', 'All-court'] },
      { key: 'material', label: 'Upper material', placeholder: 'e.g. Synthetic leather & double raschel mesh' },
      { key: 'cushioning', label: 'Cushioning', placeholder: 'e.g. Power Cushion+' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Badminton',
    slug: 'grips',
    name: 'Grips',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'gripType', label: 'Grip type', options: ['Overgrip', 'Replacement grip', 'Towel grip'] },
      { key: 'feel', label: 'Feel', options: ['Tacky', 'Dry', 'Cushioned'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Polyurethane / 100% Cotton' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Badminton',
    slug: 'strings',
    name: 'Strings',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'material', label: 'Material', options: ['Multifilament', 'Braided Nylon', 'High-Polymer Nylon'] },
      { key: 'feel', label: 'Playing characteristic', options: ['Repulsion', 'Control', 'Durability', 'Hitting sound'] },
      { key: 'recommendedTension', label: 'Recommended tension', placeholder: 'e.g. 24–28 lbs' }
    ],
    variantOptions: ['gauge', 'pack', 'colour']
  },
  {
    sport: 'Badminton',
    slug: 'bags',
    name: 'Bags',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Bag style', options: ['Kit bag', 'Backpack', 'Duffle', 'Racket cover'] },
      { key: 'capacity', label: 'Capacity', options: ['2-racket', '3-racket', '6-racket', '9-racket', '12-racket'] },
      { key: 'thermalCompartment', label: 'Thermal compartment', options: ['Yes', 'No'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Polyester / PU leather' }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Badminton',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Jersey / Tee', 'Shorts', 'Skort', 'Socks', 'Tracksuit', 'Cap / Visor'] },
      { key: 'material', label: 'Fabric', placeholder: 'e.g. Moisture-wicking polyester' },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women', 'Junior'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Badminton',
    slug: 'nets',
    name: 'Nets',
    sortOrder: 8,
    allowStringingDefault: false,
    attributes: [
      { key: 'netType', label: 'Net type', options: ['Tournament', 'Portable', 'Practice'] },
      { key: 'dimensions', label: 'Dimensions', placeholder: 'e.g. 6.1 m × 0.76 m' },
      { key: 'material', label: 'Material', placeholder: 'e.g. Braided Nylon / Tetoron' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Badminton',
    slug: 'accessories',
    name: 'Accessories',
    sortOrder: 9,
    allowStringingDefault: false,
    attributes: [
      { key: 'accessoryType', label: 'Type', options: ['Wristband', 'Headband', 'Grommets', 'Stencil', 'Sports towel', 'Bottle', 'Other'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Cotton blend / Silicone' }
    ],
    variantOptions: ['pack', 'colour', 'size']
  },

  // ============ PICKLEBALL (8 subcategories) ============
  {
    sport: 'Pickleball',
    slug: 'paddles',
    name: 'Paddles',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'material', label: 'Material', placeholder: 'e.g. T700 Raw Carbon Fiber' },
      { key: 'thickness', label: 'Thickness', options: ['13mm', '14mm', '16mm', '20mm'] },
      { key: 'coreType', label: 'Core type', options: ['Polymer Honeycomb', 'Nomex Honeycomb', 'Aluminum Honeycomb', 'Foam'] },
      { key: 'surfaceTexture', label: 'Surface texture', options: ['Raw Carbon Fiber', 'Textured Fiberglass', 'Graphite', 'Smooth Composite'] },
      { key: 'shape', label: 'Shape', options: ['Standard', 'Elongated', 'Wide body', 'Hybrid'] },
      { key: 'usapApproved', label: 'USAP approved', options: ['Yes', 'No'] }
    ],
    variantOptions: ['weight', 'gripSize', 'colour']
  },
  {
    sport: 'Pickleball',
    slug: 'pickleballs',
    name: 'Pickleballs',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'playEnvironment', label: 'Court use', options: ['Outdoor', 'Indoor', 'All-surface'] },
      { key: 'holes', label: 'Hole pattern', options: ['40-hole', '26-hole'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Rotational molded PE' },
      { key: 'usapApproved', label: 'USAP approved', options: ['Yes', 'No'] }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Pickleball',
    slug: 'shoes',
    name: 'Shoes',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'courtType', label: 'Court type', options: ['Hard outdoor / All-court', 'Indoor non-marking'] },
      { key: 'material', label: 'Upper material', placeholder: 'e.g. Breathable mesh & TPU' },
      { key: 'cushioning', label: 'Cushioning / outsole', placeholder: 'e.g. Non-marking rubber herringbone' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Pickleball',
    slug: 'grips',
    name: 'Grips',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'gripType', label: 'Grip type', options: ['Overgrip', 'Replacement grip', 'Hex / Contour'] },
      { key: 'feel', label: 'Feel', options: ['Tacky', 'Dry', 'Cushioned'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Polyurethane elastomer' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Pickleball',
    slug: 'bags',
    name: 'Bags',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Bag style', options: ['Paddle sling', 'Backpack', 'Tour duffel', 'Tote', 'Paddle cover'] },
      { key: 'capacity', label: 'Capacity', options: ['1-2 paddles', '3-4 paddles', '6+ paddles'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Ripstop nylon / Polyester' }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Pickleball',
    slug: 'nets',
    name: 'Nets',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'netType', label: 'Net type', options: ['Regulation USAP', 'Portable half-court', 'Tournament'] },
      { key: 'dimensions', label: 'Dimensions', placeholder: 'e.g. 22 ft × 36 in' },
      { key: 'material', label: 'Frame & net material', placeholder: 'e.g. Powder-coated steel & knotless PE' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Pickleball',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Tee / Polo', 'Shorts', 'Skort', 'Socks', 'Cap / Visor'] },
      { key: 'material', label: 'Fabric', placeholder: 'e.g. Quick-dry stretch knit' },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women', 'Junior'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Pickleball',
    slug: 'accessories',
    name: 'Accessories',
    sortOrder: 8,
    allowStringingDefault: false,
    attributes: [
      { key: 'accessoryType', label: 'Type', options: ['Edge guard tape', 'Lead weight tape', 'Ball pickup tube', 'Paddle eraser', 'Wristband', 'Other'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. TPU / Silicone / Rubber' }
    ],
    variantOptions: ['pack', 'colour', 'size']
  }
];

export const ALL_TEMPLATES = CATEGORY_TEMPLATES.map((t) => [t.sport, t.name, t.attributes, t.variantOptions]);
