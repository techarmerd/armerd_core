// 3-Level Taxonomy Definitions:
//   Badminton, Pickleball, Padel, Basketball, Table Tennis,
//   Squash, Tennis, Cricket, Football, Volleyball, Swimming, Cycling.
// Level 1: Sport categories
// Level 2: Equipment subcategories (per sport)
// Level 3: Equipment specifications (attributes schema) + SKU variant axes (variantOptions)

export const SPORTS = [
  { slug: 'badminton', name: 'Badminton', sortOrder: 1 },
  { slug: 'pickleball', name: 'Pickleball', sortOrder: 2 },
  { slug: 'padel', name: 'Padel', sortOrder: 3 },
  { slug: 'basketball', name: 'Basketball', sortOrder: 4 },
  { slug: 'table-tennis', name: 'Table Tennis', sortOrder: 5 },
  { slug: 'squash', name: 'Squash', sortOrder: 6 },
  { slug: 'tennis', name: 'Tennis', sortOrder: 7 },
  { slug: 'cricket', name: 'Cricket', sortOrder: 8 },
  { slug: 'football', name: 'Football', sortOrder: 9 },
  { slug: 'volleyball', name: 'Volleyball', sortOrder: 10 },
  { slug: 'swimming', name: 'Swimming', sortOrder: 11 },
  { slug: 'cycling', name: 'Cycling', sortOrder: 12 }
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
  },

  // ============ 6. SQUASH ============
  {
    sport: 'Squash',
    slug: 'rackets',
    name: 'Rackets',
    sortOrder: 1,
    allowStringingDefault: true,
    attributes: [
      { key: 'headShape', label: 'Head shape', options: ['Teardrop', 'Closed throat / Traditional'] },
      { key: 'balance', label: 'Balance', options: ['Head heavy', 'Even', 'Head light'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Carboflex / HM Graphite' },
      { key: 'headSize', label: 'Head size (cm²)', placeholder: 'e.g. 500 cm²' }
    ],
    variantOptions: ['weight', 'gripSize', 'colour']
  },
  {
    sport: 'Squash',
    slug: 'squash-balls',
    name: 'Squash balls',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'dotSpeed', label: 'Speed rating', options: ['Double yellow dot (Pro)', 'Single yellow dot (Club)', 'Red dot (Progression)', 'Blue dot (Beginner)'] },
      { key: 'wsfApproved', label: 'WSF approved', options: ['Yes', 'No'] }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Squash',
    slug: 'shoes',
    name: 'Shoes',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'courtType', label: 'Sole type', options: ['Indoor non-marking gum rubber', 'Multi-indoor court'] },
      { key: 'cushioning', label: 'Cushioning', placeholder: 'e.g. GEL / Mizuno Enerzy' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Squash',
    slug: 'grips',
    name: 'Grips',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'gripType', label: 'Grip type', options: ['Replacement grip', 'Overgrip'] },
      { key: 'feel', label: 'Feel', options: ['Tacky', 'Dry', 'Cushioned'] }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Squash',
    slug: 'strings',
    name: 'Strings',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'material', label: 'Material', options: ['Multifilament', 'Polyester'] },
      { key: 'recommendedTension', label: 'Recommended tension', placeholder: 'e.g. 24–28 lbs' }
    ],
    variantOptions: ['gauge', 'pack', 'colour']
  },
  {
    sport: 'Squash',
    slug: 'bags',
    name: 'Bags',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Bag style', options: ['Kit bag', 'Backpack', 'Tour duffle'] },
      { key: 'capacity', label: 'Capacity', options: ['2-racket', '6-racket', '9-racket'] }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Squash',
    slug: 'protective-eyewear',
    name: 'Protective eyewear',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'lensType', label: 'Lens', options: ['Clear anti-fog', 'Tinted UV'] },
      { key: 'certification', label: 'Certification', options: ['WSF / ASTM F803', 'Club standard'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Squash',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 8,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Performance Tee', 'Polo', 'Shorts', 'Skort', 'Socks'] },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women'] }
    ],
    variantOptions: ['size', 'colour']
  },

  // ============ 7. TENNIS ============
  {
    sport: 'Tennis',
    slug: 'rackets',
    name: 'Rackets',
    sortOrder: 1,
    allowStringingDefault: true,
    attributes: [
      { key: 'headSize', label: 'Head size', options: ['97 sq in', '98 sq in', '100 sq in', '102+ sq in'] },
      { key: 'stringPattern', label: 'String pattern', options: ['16x19', '18x20', '16x20'] },
      { key: 'material', label: 'Material', placeholder: 'e.g. Graphite / Auxetic 2.0' }
    ],
    variantOptions: ['weight', 'gripSize', 'colour']
  },
  {
    sport: 'Tennis',
    slug: 'tennis-balls',
    name: 'Tennis balls',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'feltType', label: 'Court felt', options: ['Extra Duty (Hard court)', 'Regular Duty (Clay/Indoor)', 'Pressureless training'] },
      { key: 'itfApproved', label: 'ITF approved', options: ['Yes', 'No'] }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Tennis',
    slug: 'shoes',
    name: 'Shoes',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'courtType', label: 'Court surface', options: ['Hard / All-court', 'Clay herringbone', 'Grass'] },
      { key: 'cushioning', label: 'Cushioning', placeholder: 'e.g. Zoom Air / GEL' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Tennis',
    slug: 'strings',
    name: 'Strings',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'material', label: 'Material', options: ['Co-polyester', 'Multifilament', 'Natural gut'] },
      { key: 'feel', label: 'Characteristic', options: ['Spin', 'Control', 'Comfort / Power'] }
    ],
    variantOptions: ['gauge', 'pack', 'colour']
  },
  {
    sport: 'Tennis',
    slug: 'grips',
    name: 'Grips',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'gripType', label: 'Grip type', options: ['Overgrip', 'Replacement grip', 'Leather base grip'] },
      { key: 'feel', label: 'Feel', options: ['Tacky', 'Dry absorb', 'Cushioned'] }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Tennis',
    slug: 'bags',
    name: 'Bags',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Bag style', options: ['Racket bag', 'Tour backpack', 'Duffel'] },
      { key: 'capacity', label: 'Capacity', options: ['3-pack', '6-pack', '9-12 pack'] }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Tennis',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Polo / Crew', 'Shorts', 'Skort', 'Cap / Visor', 'Socks'] },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Tennis',
    slug: 'accessories',
    name: 'Accessories',
    sortOrder: 8,
    allowStringingDefault: false,
    attributes: [
      { key: 'accessoryType', label: 'Type', options: ['Vibration dampener', 'Ball hopper / Basket', 'Court towel', 'Wristband'] }
    ],
    variantOptions: ['pack', 'colour']
  },

  // ============ 8. CRICKET ============
  {
    sport: 'Cricket',
    slug: 'bats',
    name: 'Cricket bats',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'willow', label: 'Willow grade', options: ['English Willow', 'Kashmir Willow'] },
      { key: 'profile', label: 'Sweet spot', options: ['Mid', 'Low', 'Mid-to-low'] },
      { key: 'handleType', label: 'Handle', options: ['Short handle (SH)', 'Long handle', 'Youth / Harrow'] }
    ],
    variantOptions: ['weight', 'size']
  },
  {
    sport: 'Cricket',
    slug: 'cricket-balls',
    name: 'Cricket balls',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'ballType', label: 'Type', options: ['4-piece leather test/match', '2-piece leather club', 'Synthetic / Windball'] },
      { key: 'material', label: 'Outer material', placeholder: 'e.g. Alum-tanned leather' }
    ],
    variantOptions: ['colour', 'pack']
  },
  {
    sport: 'Cricket',
    slug: 'protective-gear',
    name: 'Protective gear',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'gearType', label: 'Gear type', options: ['Batting gloves', 'Batting pads', 'Wicketkeeping gloves', 'Helmet', 'Thigh / Arm guard', 'Abdominal guard'] },
      { key: 'orientation', label: 'Hand', options: ['Right-hand', 'Left-hand', 'Ambidextrous'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Cricket',
    slug: 'shoes',
    name: 'Shoes & Spikes',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'soleType', label: 'Outsole', options: ['Full metal spikes', 'Rubber turf / All-rounder', 'Half spike / Hybrid'] },
      { key: 'material', label: 'Upper material', placeholder: 'e.g. PU leather & breathable mesh' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Cricket',
    slug: 'kit-bags',
    name: 'Kit bags',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Style', options: ['Wheelie kit bag', 'Duffle kit bag', 'Stand-up tour bag'] },
      { key: 'capacity', label: 'Capacity', options: ['Full kit (2+ bats)', 'Junior kit'] }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Cricket',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Whites shirt', 'Whites trouser', 'Colored match jersey', 'Sun hat / Cap'] },
      { key: 'gender', label: 'Fit', options: ['Men', 'Women', 'Junior', 'Unisex'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Cricket',
    slug: 'accessories',
    name: 'Accessories',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'accessoryType', label: 'Type', options: ['Bat grip & cone', 'Knocking mallet', 'Spring stumps & bails', 'Sidearm ball thrower', 'Bat oil & scuff sheet'] }
    ],
    variantOptions: ['pack', 'colour']
  },

  // ============ 9. FOOTBALL ============
  {
    sport: 'Football',
    slug: 'footballs',
    name: 'Footballs',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'grade', label: 'Ball grade', options: ['FIFA Quality Pro match ball', 'Club / Match replica', 'Training ball', 'Futsal low-bounce'] },
      { key: 'construction', label: 'Construction', options: ['Thermally bonded seamless', 'Machine-stitched TPU', 'Hybrid seamless'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Football',
    slug: 'boots',
    name: 'Boots',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'surface', label: 'Stud / Soleplate', options: ['FG (Firm Ground)', 'AG (Artificial Grass)', 'TF (Turf)', 'IC (Indoor Futsal)'] },
      { key: 'material', label: 'Upper material', placeholder: 'e.g. Engineered knit / Calfskin' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Football',
    slug: 'protective-and-gk',
    name: 'Shin guards & Goalkeeper',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'gearType', label: 'Item type', options: ['Goalkeeper gloves', 'Slip-in shin guards', 'Ankle-sleeve shin guards'] },
      { key: 'latexCut', label: 'GK cut / Padding', options: ['Negative cut latex', 'Flat / Roll finger', 'Carbon / EVA shield'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Football',
    slug: 'training-equipment',
    name: 'Training equipment',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'trainingType', label: 'Equipment', options: ['Marker cones set', 'Training bibs pack', 'Pop-up rebounder / Goal', 'Agility ladder & hurdles', 'Whistle & pump'] }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Football',
    slug: 'bags',
    name: 'Bags',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Style', options: ['Boot bag', 'Team ball sack', 'Club backpack / Holdall'] }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Football',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Match Jersey', 'Football Shorts', 'Over-the-knee Socks', 'Goalkeeper Kit'] },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women', 'Junior'] }
    ],
    variantOptions: ['size', 'colour']
  },

  // ============ 10. VOLLEYBALL ============
  {
    sport: 'Volleyball',
    slug: 'volleyballs',
    name: 'Volleyballs',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'surface', label: 'Play environment', options: ['Indoor FIVB match', 'Indoor club / training', 'Beach volleyball'] },
      { key: 'material', label: 'Cover material', options: ['Microfiber dimpled PU leather', 'Soft-touch composite', 'Stitched synthetic leather'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Volleyball',
    slug: 'shoes',
    name: 'Shoes',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'courtType', label: 'Court floor', options: ['Indoor wooden / Taraflex', 'Multi-indoor court'] },
      { key: 'cushioning', label: 'Cushioning', placeholder: 'e.g. FF BLAST / Mizuno Wave' }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Volleyball',
    slug: 'protective-gear',
    name: 'Knee pads & Braces',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'gearType', label: 'Type', options: ['Knee pads (pair)', 'Forearm passing sleeves', 'Ankle brace', 'Finger tape'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Volleyball',
    slug: 'nets-and-training',
    name: 'Nets & Training',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'equipmentType', label: 'Equipment', options: ['FIVB competition net', 'Beach boundary & net set', 'Rolling ball cart / Hammock', 'Ball pump & pressure gauge'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Volleyball',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Match Jersey', 'Spandex / Court Shorts', 'Crew Socks'] },
      { key: 'gender', label: 'Fit', options: ['Women', 'Men', 'Unisex'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Volleyball',
    slug: 'bags',
    name: 'Bags',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Style', options: ['6-ball tube carrier', 'Backpack', 'Team duffel'] }
    ],
    variantOptions: ['colour', 'size']
  },

  // ============ 11. SWIMMING ============
  {
    sport: 'Swimming',
    slug: 'goggles',
    name: 'Goggles',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'usage', label: 'Type', options: ['Racing low-profile', 'Lap training / Anti-fog', 'Open water wide-vision'] },
      { key: 'lensTint', label: 'Lens', options: ['Mirrored', 'Clear', 'Smoke / UV'] }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Swimming',
    slug: 'swimwear',
    name: 'Swimwear',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'style', label: 'Cut', options: ['Racing jammer', 'Brief', 'One-piece training swimsuit', 'Tech knee-skin'] },
      { key: 'fabric', label: 'Fabric', options: ['100% Chlorine-resistant PBT', 'Compression knit'] },
      { key: 'gender', label: 'Fit', options: ['Men', 'Women', 'Junior'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Swimming',
    slug: 'swim-caps',
    name: 'Swim caps',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'material', label: 'Material', options: ['100% Silicone', 'Molded dome racing silicone', 'Long-hair silicone', 'Lycra / Polyester'] }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Swimming',
    slug: 'training-equipment',
    name: 'Training equipment',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'equipmentType', label: 'Item', options: ['Short-blade swim fins', 'Kickboard', 'Pull buoy', 'Hand paddles', 'Centre-mount snorkel'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Swimming',
    slug: 'bags-and-towels',
    name: 'Bags & Towels',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'itemType', label: 'Item', options: ['Mesh gear bag', 'Waterproof team backpack', 'Quick-dry chamois / Microfiber towel'] }
    ],
    variantOptions: ['colour', 'size']
  },
  {
    sport: 'Swimming',
    slug: 'accessories',
    name: 'Accessories',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'accessoryType', label: 'Item', options: ['Earplugs & nose clip', 'Anti-fog lens spray', 'Pool slides / Sandals', 'Lap stopwatch'] }
    ],
    variantOptions: ['pack', 'colour']
  },

  // ============ 12. CYCLING ============
  {
    sport: 'Cycling',
    slug: 'helmets',
    name: 'Helmets',
    sortOrder: 1,
    allowStringingDefault: false,
    attributes: [
      { key: 'discipline', label: 'Discipline', options: ['Road aero', 'MTB trail', 'Urban / Commuter'] },
      { key: 'safetyTech', label: 'Impact protection', options: ['MIPS / Rotational protection', 'Standard EPS'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Cycling',
    slug: 'shoes',
    name: 'Cycling shoes',
    sortOrder: 2,
    allowStringingDefault: false,
    attributes: [
      { key: 'cleatSystem', label: 'Cleat mount', options: ['3-bolt SPD-SL (Road)', '2-bolt SPD (MTB / Gravel / Spin)', 'Flat pedal'] },
      { key: 'closure', label: 'Closure', options: ['Dual BOA dial', 'BOA + Velcro', 'Laces / Ratchet'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Cycling',
    slug: 'apparel',
    name: 'Apparel',
    sortOrder: 3,
    allowStringingDefault: false,
    attributes: [
      { key: 'apparelType', label: 'Garment type', options: ['Short-sleeve jersey', 'Padded bib shorts', 'Wind vest / Gilet', 'Aero socks'] },
      { key: 'gender', label: 'Fit', options: ['Unisex', 'Men', 'Women'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Cycling',
    slug: 'gloves-and-eyewear',
    name: 'Gloves & Eyewear',
    sortOrder: 4,
    allowStringingDefault: false,
    attributes: [
      { key: 'itemType', label: 'Item', options: ['Half-finger padded gloves', 'Full-finger trail gloves', 'Performance wrap sunglasses'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Cycling',
    slug: 'lights-and-locks',
    name: 'Lights & Locks',
    sortOrder: 5,
    allowStringingDefault: false,
    attributes: [
      { key: 'itemType', label: 'Item', options: ['USB rechargeable front light', 'Rear radar / Tail light', 'Hardened U-lock / Folding lock'] },
      { key: 'lumens', label: 'Output / Grade', placeholder: 'e.g. 800 lm / Sold Secure Gold' }
    ],
    variantOptions: ['pack', 'colour']
  },
  {
    sport: 'Cycling',
    slug: 'bottles-and-tools',
    name: 'Bottles & Repair',
    sortOrder: 6,
    allowStringingDefault: false,
    attributes: [
      { key: 'itemType', label: 'Item', options: ['Water bottle & cage', 'Floor track pump', 'Mini pocket pump', 'Multi-tool & tire levers', 'Spare inner tube / Sealant', 'Chain lube & degreaser'] }
    ],
    variantOptions: ['size', 'colour']
  },
  {
    sport: 'Cycling',
    slug: 'bags-and-storage',
    name: 'Bags & Storage',
    sortOrder: 7,
    allowStringingDefault: false,
    attributes: [
      { key: 'bagType', label: 'Bag style', options: ['Saddle tool bag', 'Handlebar / Frame bag', 'Hydration backpack'] }
    ],
    variantOptions: ['colour', 'size']
  }
];

export const ALL_TEMPLATES = CATEGORY_TEMPLATES.map((t) => [t.sport, t.name, t.attributes, t.variantOptions]);
