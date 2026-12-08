// 3-Level Taxonomy Definitions (Badminton, Pickleball, Padel, Basketball, Table Tennis)
// Level 1: Sport categories
// Level 2: Equipment subcategories (per sport)
// Level 3: Equipment specifications (attributes schema) + SKU variant axes (variantOptions)

export const SPORTS = [
  { slug: 'badminton', name: 'Badminton', sortOrder: 1 },
  { slug: 'pickleball', name: 'Pickleball', sortOrder: 2 },
  { slug: 'padel', name: 'Padel', sortOrder: 3 },
  { slug: 'basketball', name: 'Basketball', sortOrder: 4 },
  { slug: 'table-tennis', name: 'Table Tennis', sortOrder: 5 }
];

export const slugifyCategory = (name) =>
  String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'other';

export const CATEGORY_TEMPLATES = [
  // ============ 1. BADMINTON (9 subcategories) ============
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
      { key: 'accessoryType', label: 'Type', options: ['Wristband', 'Headband', 'Grommets', 'Stencil', 'Sports towel', 'Water bottle', 'Other'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Cotton blend / Silicone' }
    ],
    variantOptions: ['pack', 'colour', 'size']
  },

  // ============ 2. PICKLEBALL (8 subcategories) ============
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
  },

  // ============ 3. PADEL (8 subcategories) ============
  {
    sport: 'Padel',
    slug: 'rackets',
    name: 'Rackets',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'shape', label: 'Shape', options: ['Round', 'Teardrop', 'Diamond', 'Hybrid'] },
      { key: 'core', label: 'Core', options: ['Soft EVA', 'Medium EVA', 'Hard EVA', 'HR3 High-Recovery EVA', 'Foam'] },
      { key: 'faceMaterial', label: 'Face material', options: ['3K Carbon', '12K Carbon', '18K Carbon', 'Fiberglass', 'Aluminized Carbon'] },
      { key: 'balance', label: 'Balance', options: ['Low / Handle heavy', 'Medium / Even', 'High / Head heavy'] },
      { key: 'surfaceFinish', label: 'Surface texture', options: ['3D Rough / Sand', 'Glossy', 'Matte'] }
    ],
    variantOptions: ['weight', 'gripSize', 'colour']
  },
  {
    sport: 'Padel',
    slug: 'padel-balls',
    name: 'Padel balls',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'ballType', label: 'Ball speed / grade', options: ['Pressurized tournament', 'High-speed Pro S', 'Training / Practice'] },
      { key: 'felt', label: 'Felt', options: ['High-density woven felt', 'Synthetic needle felt'] },
      { key: 'fipApproved', label: 'FIP approved', options: ['Yes', 'No'] }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Padel',
    slug: 'shoes',
    name: 'Shoes',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'soleType', label: 'Sole pattern', options: ['Clay / Herringbone', 'Omni / All-padel mixed', 'Hybrid Mondo turf'] },
      { key: 'material', label: 'Upper material', placeholder: 'e.g. Breathable mesh & TPU' },
      { key: 'cushioning', label: 'Cushioning / stability', placeholder: 'e.g. GEL + Lateral chassis' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Padel',
    slug: 'grips',
    name: 'Grips',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'gripType', label: 'Grip type', options: ['Overgrip', 'Replacement grip', 'Under-grip ergonomic (Hesacore)'] },
      { key: 'feel', label: 'Feel', options: ['Tacky', 'Dry', 'Perforated / Sweat-absorbent', 'Cushioned'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Polyurethane / Silicone' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Padel',
    slug: 'bags',
    name: 'Bags',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Bag style', options: ['Paletero / Racket bag', 'Padel backpack', 'Tournament duffle', 'Thermal cover'] },
      { key: 'capacity', label: 'Capacity', options: ['1-2 rackets', '3-4 rackets', '6+ rackets'] },
      { key: 'thermalCompartment', label: 'Thermal compartment', options: ['Yes', 'No'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Thermo-lined polyester / PU' }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Padel',
    slug: 'nets',
    name: 'Nets',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'netType', label: 'Net type', options: ['FIP Regulation Court Net', 'Club Tournament Net', 'Portable Practice Net'] },
      { key: 'dimensions', label: 'Dimensions', placeholder: 'e.g. 10 m × 0.88 m' },
      { key: 'material', label: 'Material', placeholder: 'e.g. UV-stabilized Polypropylene + Steel cable' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Padel',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Match Tee / Polo', 'Shorts', 'Skort', 'Socks', 'Cap / Visor', 'Jacket'] },
      { key: 'material', label: 'Fabric', placeholder: 'e.g. Quick-dry stretch knit' },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women', 'Junior'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Padel',
    slug: 'accessories',
    name: 'Accessories',
    sortOrder: 8,
    allowStringingDefault: false,
    attributes: [
      { key: 'accessoryType', label: 'Type', options: ['Frame protector tape', 'Anti-vibration dampeners', 'Ball pressurizer', 'Wristbands / Headband', 'Pickup basket / Tube', 'Towel'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. 3M TPU / Polycarbonate' }
    ],
    variantOptions: ['pack', 'colour', 'size']
  },

  // ============ 4. BASKETBALL (8 subcategories) ============
  {
    sport: 'Basketball',
    slug: 'basketballs',
    name: 'Basketballs',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'surface', label: 'Court use', options: ['Indoor hardwood', 'Outdoor concrete / asphalt', 'Indoor/Outdoor composite'] },
      { key: 'material', label: 'Cover material', options: ['Full-grain leather', 'Microfiber composite leather', 'Performance rubber'] },
      { key: 'construction', label: 'Construction', options: ['Deep pebble channels', 'Cushion core carcass', 'Competition laid-in channels'] },
      { key: 'fibaNbaApproved', label: 'FIBA / Official spec', options: ['Yes', 'No'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Basketball',
    slug: 'shoes',
    name: 'Shoes',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'cutHeight', label: 'Cut height', options: ['Low-top', 'Mid-top', 'High-top'] },
      { key: 'courtType', label: 'Court use', options: ['Indoor hardwood', 'Outdoor asphalt / XDR', 'All-court'] },
      { key: 'cushioning', label: 'Cushioning', placeholder: 'e.g. Zoom Air / Nitro / Lightstrike' },
      { key: 'material', label: 'Upper material', placeholder: 'e.g. Engineered knit & TPU overlays' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Basketball',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Game Jersey', 'Basketball Shorts', 'Shooting Shirt', 'Compression Top', 'Compression Tights', 'Warmup Hoodie'] },
      { key: 'material', label: 'Fabric', placeholder: 'e.g. Dri-FIT mesh polyester' },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women', 'Youth'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Basketball',
    slug: 'hoops-and-nets',
    name: 'Hoops & Nets',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'equipmentType', label: 'Equipment type', options: ['Portable hoop system', 'Wall-mounted hoop', 'Replacement rim', 'Nylon net', 'Heavy-duty chain net'] },
      { key: 'backboardSize', label: 'Backboard / rim size', placeholder: 'e.g. 54" Polycarbonate / 18" breakaway rim' },
      { key: 'material', label: 'Material', placeholder: 'e.g. Tempered glass / Powder-coated steel' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Basketball',
    slug: 'protective-gear',
    name: 'Protective gear',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'gearType', label: 'Protection type', options: ['Knee sleeve / hex pad', 'Elbow / shooter sleeve', 'Ankle brace', 'Mouthguard', 'Finger splint'] },
      { key: 'compressionLevel', label: 'Support level', options: ['Light', 'Medium', 'Firm / Stabilizing'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Nylon-spandex + closed-cell EVA foam' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Basketball',
    slug: 'bags',
    name: 'Bags',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Bag style', options: ['Ball compartment backpack', 'Team duffle', 'Mesh multi-ball bag', 'Shoe sack'] },
      { key: 'capacity', label: 'Capacity', options: ['1 ball + gear', '6-ball mesh', '12-ball team'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. 600D polyester' }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Basketball',
    slug: 'training-equipment',
    name: 'Training equipment',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'trainingType', label: 'Training item', options: ['Agility ladder', 'Marker cones', 'Ball pump & needles', 'Rolling ball cart', 'Dribble goggles', 'Coaching clipboard'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Steel frame / PP straps' }
    ],
    variantOptions: ['pack', 'colour', 'size']
  },
  {
    sport: 'Basketball',
    slug: 'accessories',
    name: 'Accessories',
    sortOrder: 8,
    allowStringingDefault: false,
    attributes: [
      { key: 'accessoryType', label: 'Type', options: ['Crew socks', 'Headband / Sweatband', 'Grip spray / Traction mat', 'Water bottle', 'Referee whistle'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Cotton-poly blend' }
    ],
    variantOptions: ['pack', 'colour', 'size']
  },

  // ============ 5. TABLE TENNIS (9 subcategories) ============
  {
    sport: 'Table Tennis',
    slug: 'bats-and-blades',
    name: 'Bats & Blades',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'itemType', label: 'Format', options: ['Pre-assembled bat / racket', 'Custom blade only'] },
      { key: 'playingStyle', label: 'Playing style', options: ['Offensive (OFF / OFF+)', 'All-round (ALL / ALL+)', 'Defensive (DEF)'] },
      { key: 'plyComposition', label: 'Ply composition', placeholder: 'e.g. 5-ply wood + 2 Arylate-Carbon' },
      { key: 'material', label: 'Core & outer wood', placeholder: 'e.g. Limba / Koto / Ayous + Carbon' }
    ],
    variantOptions: ['handle', 'colour']
  },
  {
    sport: 'Table Tennis',
    slug: 'rubbers',
    name: 'Rubbers',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'rubberType', label: 'Rubber type', options: ['Inverted smooth (loop/spin)', 'Short pips', 'Long pips', 'Anti-spin'] },
      { key: 'spongeHardness', label: 'Sponge hardness', options: ['Soft', 'Medium', 'Hard'] },
      { key: 'spongeThickness', label: 'Sponge thickness', options: ['1.5 mm', '1.8 mm', '2.0 mm', '2.1 mm / Max'] },
      { key: 'ittfApproved', label: 'ITTF approved', options: ['Yes', 'No'] }
    ],
    variantOptions: ['colour', 'thickness']
  },
  {
    sport: 'Table Tennis',
    slug: 'balls',
    name: 'Balls',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'starRating', label: 'Grade', options: ['3-Star (Tournament)', '2-Star (Club match)', '1-Star / Training pack'] },
      { key: 'diameter', label: 'Diameter & seam', options: ['40+ mm (ABS seamed)', '40+ mm (ABS seamless)'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. ABS Plastic' },
      { key: 'ittfApproved', label: 'ITTF approved', options: ['Yes', 'No'] }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Table Tennis',
    slug: 'tables-and-nets',
    name: 'Tables & Nets',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'equipmentType', label: 'Equipment type', options: ['Competition indoor table', 'Club / Folding indoor table', 'Weatherproof outdoor table', 'ITTF net & post set', 'Retractable practice net'] },
      { key: 'topThickness', label: 'Top thickness', placeholder: 'e.g. 25 mm MDF / 19 mm' },
      { key: 'material', label: 'Material', placeholder: 'e.g. High-density wood & steel chassis' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Table Tennis',
    slug: 'shoes',
    name: 'Shoes',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'courtType', label: 'Court surface', options: ['Indoor non-marking gum rubber', 'Multi-hall synthetic floor'] },
      { key: 'material', label: 'Upper material', placeholder: 'e.g. Microfiber mesh & synthetic leather' },
      { key: 'cushioning', label: 'Midsole cushioning', placeholder: 'e.g. B-Absorber / Mizuno Enerzy' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Table Tennis',
    slug: 'bags-and-cases',
    name: 'Bags & Cases',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'caseType', label: 'Case / bag style', options: ['Single bat wallet', 'Double bat hard case', 'Square racket case', 'Team backpack / duffle'] },
      { key: 'capacity', label: 'Capacity', options: ['1 bat', '2 bats + balls', 'Tournament full kit'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Molded EVA shell / Polyester' }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Table Tennis',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Match Jersey', 'Polo Shirt', 'Match Shorts', 'Skort', 'Socks'] },
      { key: 'material', label: 'Fabric', placeholder: 'e.g. Breathable micro-polyester' },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women', 'Junior'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Table Tennis',
    slug: 'grips-and-glue',
    name: 'Grips & Glue',
    sortOrder: 8,
    allowStringingDefault: false,
    attributes: [
      { key: 'itemKind', label: 'Type', options: ['Handle grip tape', 'VOC-free water glue', 'Glue sponge applicator', 'Protective rubber film'] },
      { key: 'material', label: 'Composition', placeholder: 'e.g. Natural latex VOC-free / PU grip' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Table Tennis',
    slug: 'accessories-and-robots',
    name: 'Accessories & Robots',
    sortOrder: 9,
    allowStringingDefault: false,
    attributes: [
      { key: 'accessoryType', label: 'Type', options: ['Ball training robot', 'Catch net / Court barrier', 'Side edge tape', 'Rubber cleaner foam & sponge', 'Ball picker / Hopper', 'Match towel / Wristband'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. ABS chassis / Foam / Woven velour' }
    ],
    variantOptions: ['pack', 'colour', 'size']
  }
];

export const ALL_TEMPLATES = CATEGORY_TEMPLATES.map((t) => [t.sport, t.name, t.attributes, t.variantOptions]);
