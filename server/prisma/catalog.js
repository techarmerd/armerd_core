// Shared demo catalog helpers, used by seed.js and add-catalog.js (Badminton & Pickleball only).

export const LEVELS = {
  'Astrox 88D Pro': 'Pro',
  'Nanoflare 700': 'Intermediate',
  'Nanoflare 001 Feel': 'Beginner',
  'Aerosensa 30': 'Intermediate',
  'Mavis 350': 'Beginner',
  'Power Cushion 65 Z3': 'Advanced',
  'Super Grap Overgrip (AC102)': 'All levels',
  'BG80': 'Advanced',
  'BG80 200m Reel': 'Pro',
  'Ben Johns Perseus 16mm': 'Pro',
  'Hyperion CFS 14': 'Advanced',
  'SLK Neo 2.0': 'Beginner',
  'X-40 Outdoor Balls': 'All levels',
  'Viper Court Pro': 'Advanced'
};

export const EXTRA_PRODUCTS = [
  [{ name: 'Nanoflare 001 Feel', model: 'Nanoflare 001 Feel', brand: 'Yonex', sport: 'Badminton', category: 'Rackets', allowStringing: true, attributes: { balance: 'Head light', flexibility: 'Flexible', material: 'Full Graphite', maxTension: '24' } }, [
    { sku: 'YX-NF001-5U-G5', options: { weight: '5U', gripSize: 'G5', colour: 'Signature' }, price: 490000, qty: 6 }
  ]],
  [{ name: 'Mavis 350', model: 'Mavis 350', brand: 'Yonex', sport: 'Badminton', category: 'Shuttlecocks', attributes: { featherType: 'Nylon / Synthetic', speed: 'Medium', material: 'Natural cork & nylon skirt' } }, [
    { sku: 'YX-M350-YEL', options: { pack: 'Tube of 6 · Medium', colour: 'Yellow' }, price: 135000, qty: 18, reorder: 6 }
  ]],
  [{ name: 'Power Cushion 65 Z3', model: 'Power Cushion 65 Z3', brand: 'Yonex', sport: 'Badminton', category: 'Shoes', attributes: { courtType: 'Indoor non-marking', material: 'Synthetic leather & double raschel mesh', cushioning: 'Power Cushion+' } }, [
    { sku: 'YX-PC65-8', options: { size: 'UK 8', colour: 'White/Navy' }, price: 1120000, qty: 2 },
    { sku: 'YX-PC65-9', options: { size: 'UK 9', colour: 'White/Navy' }, price: 1120000, qty: 2 }
  ]],
  [{ name: 'Hyperion CFS 14', model: 'Hyperion CFS 14', brand: 'Joola', sport: 'Pickleball', category: 'Paddles', attributes: { material: 'Carbon Friction Surface', thickness: '14mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Raw Carbon Fiber', shape: 'Elongated', usapApproved: 'Yes' } }, [
    { sku: 'JL-HYP14-BLK', options: { weight: '8.2 oz', gripSize: '4.25"', colour: 'Obsidian Black' }, price: 1575000, qty: 3 }
  ]],
  [{ name: 'SLK Neo 2.0', model: 'SLK Neo 2.0', brand: 'Selkirk', sport: 'Pickleball', category: 'Paddles', attributes: { material: 'Fiberglass', thickness: '13mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Smooth Composite', shape: 'Wide body', usapApproved: 'Yes' } }, [
    { sku: 'SK-NEO-BLK', options: { weight: '7.9 oz', gripSize: '4.25"', colour: 'Obsidian Black' }, price: 540000, qty: 8 }
  ]],
  [{ name: 'Viper Court Pro', model: 'Viper Court Pro', brand: 'Skechers', sport: 'Pickleball', category: 'Shoes', attributes: { courtType: 'Hard outdoor / All-court', material: 'Breathable mesh & synthetic overlay', cushioning: 'Arch Fit + Goodyear Gold rubber' } }, [
    { sku: 'SX-VIPER-9', options: { size: 'UK 9', colour: 'White/Navy' }, price: 870000, qty: 3 },
    { sku: 'SX-VIPER-10', options: { size: 'UK 10', colour: 'White/Navy' }, price: 870000, qty: 2 }
  ]]
];

export const NEW_TEMPLATES = [];
