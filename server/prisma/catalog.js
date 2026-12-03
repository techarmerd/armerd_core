// Shared demo catalog data, used by seed.js and add-catalog.js.

// Player level per product. Stored as attributes.level; drives the level tags in the store and on the website.
export const LEVELS = {
  'Astrox 88D Pro': 'Pro',
  'Nanoflare 700': 'Intermediate',
  'Nanoflare 001 Feel': 'Beginner',
  'Aerosensa 30 shuttlecocks': 'Intermediate',
  'Mavis 350 nylon shuttles': 'Beginner',
  'Power Cushion 65 Z3': 'Intermediate',
  'Pure Aero 98': 'Advanced',
  'Clash 100': 'Intermediate',
  'Ti.S6': 'Beginner',
  'Championship tennis balls': 'All levels',
  'Gel-Resolution 9': 'Advanced',
  'Gel-Dedicate 8': 'Beginner',
  'Pro overgrip 3-pack': 'All levels',
  'Padel Pro S': 'Intermediate',
  'Vertex 04': 'Pro',
  'Flash padel racket': 'Beginner',
  'Padel balls': 'All levels',
  'Gel-Padel Pro 5': 'Intermediate',
  'Perseus 16mm': 'Advanced',
  'Hyperion CFS 14': 'Intermediate',
  'SLK Neo': 'Beginner',
  'X-40 outdoor balls': 'All levels',
  'Viper Court shoes': 'Intermediate',
  'Evolution basketball': 'Pro',
  'NBA Forge basketball': 'Beginner',
  'TF-1000 Legacy': 'Intermediate',
  'Giannis Immortality 3': 'Intermediate'
};

// Products beyond the core seed so every sport has a range across levels. Stock goes to the pro shop.
export const EXTRA_PRODUCTS = [
  [{ name: 'Nanoflare 001 Feel', brand: 'Yonex', sport: 'Badminton', category: 'Badminton racquet', allowStringing: true, attributes: { balance: 'Head light', shaft: 'Flexible', maxTension: '24' } }, [
    { sku: 'YX-NF001-5U-G5', options: { weight: '5U', grip: 'G5' }, price: 7900, qty: 6 }
  ]],
  [{ name: 'Mavis 350 nylon shuttles', brand: 'Yonex', sport: 'Badminton', category: 'Balls & shuttles', attributes: { type: 'Nylon' } }, [
    { sku: 'YX-M350-M', options: { pack: 'Tube of 6 · medium' }, price: 1900, qty: 18, reorder: 6 }
  ]],
  [{ name: 'Power Cushion 65 Z3', brand: 'Yonex', sport: 'Badminton', category: 'Court shoes', attributes: { court: 'Indoor, non-marking' } }, [
    { sku: 'YX-PC65-8', options: { size: 'US 8' }, price: 13000, qty: 2 },
    { sku: 'YX-PC65-9', options: { size: 'US 9' }, price: 13000, qty: 2 }
  ]],
  [{ name: 'Clash 100', brand: 'Wilson', sport: 'Tennis', category: 'Tennis racquet', allowStringing: true, attributes: { headSize: '100', pattern: '16x19', weight: '295' } }, [
    { sku: 'WL-CL100-L2', options: { grip: 'L2' }, price: 24900, qty: 2 },
    { sku: 'WL-CL100-L3', options: { grip: 'L3' }, price: 24900, qty: 3 }
  ]],
  [{ name: 'Ti.S6', brand: 'Head', sport: 'Tennis', category: 'Tennis racquet', allowStringing: true, attributes: { headSize: '115', pattern: '16x19', weight: '225' } }, [
    { sku: 'HD-TIS6-L2', options: { grip: 'L2' }, price: 11900, qty: 4 },
    { sku: 'HD-TIS6-L3', options: { grip: 'L3' }, price: 11900, qty: 3 }
  ]],
  [{ name: 'Gel-Dedicate 8', brand: 'Asics', sport: 'Tennis', category: 'Court shoes', attributes: { court: 'All court' } }, [
    { sku: 'AS-GD8-8', options: { size: 'US 8' }, price: 8500, qty: 3 },
    { sku: 'AS-GD8-9', options: { size: 'US 9' }, price: 8500, qty: 2 }
  ]],
  [{ name: 'Vertex 04', brand: 'Bullpadel', sport: 'Padel', category: 'Padel racquet', attributes: { shape: 'Diamond', core: 'Hard EVA' } }, [
    { sku: 'BP-VX04-365', options: { weight: '365 g' }, price: 27995, qty: 2 }
  ]],
  [{ name: 'Flash padel racket', brand: 'Head', sport: 'Padel', category: 'Padel racquet', attributes: { shape: 'Round', core: 'Soft EVA' } }, [
    { sku: 'HD-FLASH-355', options: { weight: '355 g' }, price: 8995, qty: 5 }
  ]],
  [{ name: 'Gel-Padel Pro 5', brand: 'Asics', sport: 'Padel', category: 'Court shoes', attributes: { court: 'Padel, herringbone' } }, [
    { sku: 'AS-GPP5-9', options: { size: 'US 9' }, price: 11000, qty: 2 },
    { sku: 'AS-GPP5-10', options: { size: 'US 10' }, price: 11000, qty: 1 }
  ]],
  [{ name: 'Hyperion CFS 14', brand: 'Joola', sport: 'Pickleball', category: 'Pickleball paddle', attributes: { core: '14 mm', usap: 'Yes' } }, [
    { sku: 'JL-HYP14-STD', options: { shape: 'Standard' }, price: 17995, qty: 3 }
  ]],
  [{ name: 'SLK Neo', brand: 'Selkirk', sport: 'Pickleball', category: 'Pickleball paddle', attributes: { core: '13 mm', usap: 'Yes' } }, [
    { sku: 'SK-NEO-STD', options: { shape: 'Wide body' }, price: 5999, qty: 8 }
  ]],
  [{ name: 'Viper Court shoes', brand: 'Skechers', sport: 'Pickleball', category: 'Court shoes', attributes: { court: 'Indoor / outdoor' } }, [
    { sku: 'SX-VIPER-9', options: { size: 'US 9' }, price: 9500, qty: 3 },
    { sku: 'SX-VIPER-10', options: { size: 'US 10' }, price: 9500, qty: 2 }
  ]],
  [{ name: 'NBA Forge basketball', brand: 'Wilson', sport: 'Basketball', category: 'Basketball', attributes: { surface: 'Indoor/Outdoor' } }, [
    { sku: 'WL-FORGE-7', options: { size: 'Size 7' }, price: 3499, qty: 10 }
  ]],
  [{ name: 'TF-1000 Legacy', brand: 'Spalding', sport: 'Basketball', category: 'Basketball', attributes: { surface: 'Indoor' } }, [
    { sku: 'SP-TF1000-7', options: { size: 'Size 7' }, price: 6999, qty: 4 }
  ]],
  [{ name: 'Giannis Immortality 3', brand: 'Nike', sport: 'Basketball', category: 'Court shoes', attributes: { court: 'Indoor hardwood' } }, [
    { sku: 'NK-GIM3-9', options: { size: 'US 9' }, price: 8500, qty: 2 },
    { sku: 'NK-GIM3-10', options: { size: 'US 10' }, price: 8500, qty: 3 }
  ]]
];

// ---------- More sports: Squash, Table Tennis, Volleyball, Cricket, Football ----------
// Category templates for the new sports. seed.js creates these on a fresh database and
// add-catalog.js creates any that are missing on an existing one.
export const NEW_TEMPLATES = [
  ['Squash', 'Squash racquet', [{ key: 'weight', label: 'Weight (g)' }, { key: 'balance', label: 'Balance', options: ['Head heavy', 'Even', 'Head light'] }], ['grip']],
  ['Table Tennis', 'Table tennis bat', [{ key: 'blade', label: 'Blade', options: ['Offensive', 'All-round', 'Defensive'] }, { key: 'rubber', label: 'Rubber' }], ['handle']],
  ['Volleyball', 'Volleyball', [{ key: 'surface', label: 'Use', options: ['Indoor', 'Beach', 'Indoor/Outdoor'] }], ['size']],
  ['Cricket', 'Cricket bat', [{ key: 'willow', label: 'Willow', options: ['English', 'Kashmir'] }, { key: 'weight', label: 'Weight (g)' }], ['size']],
  ['Football', 'Football', [{ key: 'surface', label: 'Use', options: ['Match', 'Training', 'Futsal'] }], ['size']],
  ['Football', 'Football boots', [{ key: 'ground', label: 'Ground', options: ['Firm ground', 'Artificial grass', 'Indoor'] }], ['size']]
];

LEVELS['Speed 120'] = 'Pro';
LEVELS['Sonic Core Evolution 120'] = 'Intermediate';
LEVELS['Spark 135 junior'] = 'Beginner';
LEVELS['Dunlop Pro squash balls'] = 'All levels';
LEVELS['Timo Boll ALC'] = 'Pro';
LEVELS['Pro Carbon'] = 'Advanced';
LEVELS['Hobby 400 bat'] = 'Beginner';
LEVELS['3-star table tennis balls'] = 'All levels';
LEVELS['V200W match volleyball'] = 'Pro';
LEVELS['V5M4000 volleyball'] = 'Intermediate';
LEVELS['Super Soft Play volleyball'] = 'Beginner';
LEVELS['Wave Lightning Z8'] = 'Advanced';
LEVELS['Powerbow 6'] = 'Pro';
LEVELS['Rapid 4.0 bat'] = 'Intermediate';
LEVELS['Striker junior bat'] = 'Beginner';
LEVELS['Regulation leather ball'] = 'All levels';
LEVELS['Mercurial Vapor 15'] = 'Pro';
LEVELS['Predator League'] = 'Intermediate';
LEVELS['Tiro League football'] = 'Intermediate';
LEVELS['Starter football'] = 'Beginner';

EXTRA_PRODUCTS.push(
  [{ name: 'Speed 120', brand: 'Head', sport: 'Squash', category: 'Squash racquet', allowStringing: true, attributes: { weight: '120', balance: 'Head light' } }, [{ sku: 'HD-SP120', options: { grip: 'Standard' }, price: 15900, qty: 3 }]],
  [{ name: 'Sonic Core Evolution 120', brand: 'Dunlop', sport: 'Squash', category: 'Squash racquet', allowStringing: true, attributes: { weight: '120', balance: 'Even' } }, [{ sku: 'DN-SCE120', options: { grip: 'Standard' }, price: 11900, qty: 4 }]],
  [{ name: 'Spark 135 junior', brand: 'Tecnifibre', sport: 'Squash', category: 'Squash racquet', allowStringing: true, attributes: { weight: '135', balance: 'Even' } }, [{ sku: 'TF-SP135', options: { grip: 'Junior' }, price: 4900, qty: 5 }]],
  [{ name: 'Dunlop Pro squash balls', brand: 'Dunlop', sport: 'Squash', category: 'Balls & shuttles', attributes: { type: 'Double yellow dot' } }, [{ sku: 'DN-PROSQ', options: { pack: 'Single ball' }, price: 650, qty: 24, reorder: 8 }]],

  [{ name: 'Timo Boll ALC', brand: 'Butterfly', sport: 'Table Tennis', category: 'Table tennis bat', attributes: { blade: 'Offensive', rubber: 'Tenergy 05' } }, [{ sku: 'BF-TBALC', options: { handle: 'Flared' }, price: 18900, qty: 2 }]],
  [{ name: 'Pro Carbon', brand: 'Stiga', sport: 'Table Tennis', category: 'Table tennis bat', attributes: { blade: 'All-round', rubber: 'Carbonado' } }, [{ sku: 'ST-PROC', options: { handle: 'Anatomic' }, price: 7900, qty: 4 }]],
  [{ name: 'Hobby 400 bat', brand: 'Donic', sport: 'Table Tennis', category: 'Table tennis bat', attributes: { blade: 'All-round', rubber: 'Standard' } }, [{ sku: 'DC-H400', options: { handle: 'Straight' }, price: 1999, qty: 10, reorder: 4 }]],
  [{ name: '3-star table tennis balls', brand: 'Butterfly', sport: 'Table Tennis', category: 'Balls & shuttles', attributes: { type: '40+ plastic' } }, [{ sku: 'BF-3STAR', options: { pack: 'Box of 6' }, price: 1200, qty: 20, reorder: 6 }]],

  [{ name: 'V200W match volleyball', brand: 'Mikasa', sport: 'Volleyball', category: 'Volleyball', attributes: { surface: 'Indoor' } }, [{ sku: 'MK-V200W', options: { size: 'Official' }, price: 7900, qty: 4 }]],
  [{ name: 'V5M4000 volleyball', brand: 'Molten', sport: 'Volleyball', category: 'Volleyball', attributes: { surface: 'Indoor' } }, [{ sku: 'ML-V5M4000', options: { size: 'Official' }, price: 5900, qty: 5 }]],
  [{ name: 'Super Soft Play volleyball', brand: 'Wilson', sport: 'Volleyball', category: 'Volleyball', attributes: { surface: 'Indoor/Outdoor' } }, [{ sku: 'WL-SSP', options: { size: 'Official' }, price: 1999, qty: 8, reorder: 3 }]],
  [{ name: 'Wave Lightning Z8', brand: 'Mizuno', sport: 'Volleyball', category: 'Court shoes', attributes: { court: 'Indoor, non-marking' } }, [{ sku: 'MZ-WLZ8-8', options: { size: 'US 8' }, price: 13000, qty: 2 }, { sku: 'MZ-WLZ8-9', options: { size: 'US 9' }, price: 13000, qty: 2 }]],

  [{ name: 'Powerbow 6', brand: 'Gray-Nicolls', sport: 'Cricket', category: 'Cricket bat', attributes: { willow: 'English', weight: '1150' } }, [{ sku: 'GN-PB6', options: { size: 'Short handle' }, price: 28900, qty: 2 }]],
  [{ name: 'Rapid 4.0 bat', brand: 'Kookaburra', sport: 'Cricket', category: 'Cricket bat', attributes: { willow: 'Kashmir', weight: '1100' } }, [{ sku: 'KB-R40', options: { size: 'Short handle' }, price: 9900, qty: 4 }]],
  [{ name: 'Striker junior bat', brand: 'Gunn & Moore', sport: 'Cricket', category: 'Cricket bat', attributes: { willow: 'Kashmir', weight: '850' } }, [{ sku: 'GM-STRJ', options: { size: 'Size 5' }, price: 4500, qty: 5 }]],
  [{ name: 'Regulation leather ball', brand: 'Kookaburra', sport: 'Cricket', category: 'Balls & shuttles', attributes: { type: 'Red leather' } }, [{ sku: 'KB-LBALL', options: { pack: 'Single ball' }, price: 2200, qty: 12, reorder: 4 }]],

  [{ name: 'Mercurial Vapor 15', brand: 'Nike', sport: 'Football', category: 'Football boots', attributes: { ground: 'Firm ground' } }, [{ sku: 'NK-MV15-8', options: { size: 'US 8' }, price: 27900, qty: 2 }, { sku: 'NK-MV15-9', options: { size: 'US 9' }, price: 27900, qty: 2 }]],
  [{ name: 'Predator League', brand: 'Adidas', sport: 'Football', category: 'Football boots', attributes: { ground: 'Firm ground' } }, [{ sku: 'AD-PL-8', options: { size: 'US 8' }, price: 8900, qty: 3 }, { sku: 'AD-PL-9', options: { size: 'US 9' }, price: 8900, qty: 3 }]],
  [{ name: 'Tiro League football', brand: 'Adidas', sport: 'Football', category: 'Football', attributes: { surface: 'Match' } }, [{ sku: 'AD-TIRO-5', options: { size: 'Size 5' }, price: 3499, qty: 8 }]],
  [{ name: 'Starter football', brand: 'Puma', sport: 'Football', category: 'Football', attributes: { surface: 'Training' } }, [{ sku: 'PM-START-4', options: { size: 'Size 4' }, price: 1599, qty: 10, reorder: 4 }]]
);
