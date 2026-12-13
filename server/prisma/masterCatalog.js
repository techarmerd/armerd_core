// Armerd Master Equipment Catalogue — Game-Wise 3-Level Taxonomy across 12 Sports:
//   Badminton, Pickleball, Padel, Basketball, Table Tennis,
//   Squash, Tennis, Cricket, Football, Volleyball, Swimming, Cycling.
// Every item carries Level 1 Sport, Level 2 Subcategory, Level 3 Technical Specs, and Level 4 Variant Presets.

const optsMatrix = (weights, grips, colours) => {
  const out = [];
  for (const weight of weights) {
    for (const gripSize of grips) {
      out.push({ options: { weight, gripSize, colour: colours[0] } });
    }
  }
  return out;
};

const PRESETS = {
  none: [{ options: {} }],
  badmintonRacket: optsMatrix(['3U', '4U'], ['G4', 'G5'], ['Signature']),
  badmintonRacketLight: optsMatrix(['4U', '5U'], ['G5', 'G6'], ['Signature']),
  badmintonShuttleTube: [
    { options: { pack: 'Tube of 12 · Speed 77', colour: 'White' } },
    { options: { pack: 'Tube of 12 · Speed 78', colour: 'White' } }
  ],
  nylonShuttleTube: [
    { options: { pack: 'Tube of 6 · Medium', colour: 'Yellow' } },
    { options: { pack: 'Tube of 6 · Medium', colour: 'White' } }
  ],
  shoes: [
    { options: { size: 'UK 7', colour: 'White/Navy' } },
    { options: { size: 'UK 8', colour: 'White/Navy' } },
    { options: { size: 'UK 9', colour: 'White/Navy' } },
    { options: { size: 'UK 10', colour: 'White/Navy' } },
    { options: { size: 'UK 11', colour: 'White/Navy' } }
  ],
  stringSet: [
    { options: { gauge: '0.65 mm', pack: '10m set', colour: 'White' } },
    { options: { gauge: '0.68 mm', pack: '10m set', colour: 'Yellow' } }
  ],
  stringReel: [{ options: { gauge: '0.66 mm', pack: '200m reel', colour: 'White' } }],
  gripPack: [
    { options: { pack: '3-pack', colour: 'White' } },
    { options: { pack: '3-pack', colour: 'Black' } },
    { options: { pack: '12-pack', colour: 'Assorted' } }
  ],
  towelGrip: [
    { options: { pack: '1 roll', colour: 'Black' } },
    { options: { pack: '1 roll', colour: 'Yellow' } }
  ],
  paddle: [
    { options: { weight: '7.9 oz', gripSize: '4.25"', colour: 'Obsidian Black' } },
    { options: { weight: '8.2 oz', gripSize: '4.25"', colour: 'Obsidian Black' } }
  ],
  pickleballs: [
    { options: { pack: 'Box of 3', colour: 'Optic Green' } },
    { options: { pack: 'Box of 6', colour: 'Optic Green' } },
    { options: { pack: 'Pack of 12', colour: 'Optic Green' } }
  ],
  padelRacket: [
    { options: { weight: '355 g', gripSize: '4 1/4"', colour: 'Carbon/Lime' } },
    { options: { weight: '365 g', gripSize: '4 1/4"', colour: 'Carbon/Lime' } }
  ],
  padelBalls: [
    { options: { pack: 'Tube of 3', colour: 'Optic Yellow' } },
    { options: { pack: 'Case of 24 tubes', colour: 'Optic Yellow' } }
  ],
  basketballs: [
    { options: { size: 'Size 6 (28.5")', colour: 'Orange' } },
    { options: { size: 'Size 7 (Official)', colour: 'Orange' } }
  ],
  basketballJunior: [
    { options: { size: 'Size 5 (Youth)', colour: 'Orange' } },
    { options: { size: 'Size 6 (28.5")', colour: 'Orange' } },
    { options: { size: 'Size 7 (Official)', colour: 'Orange' } }
  ],
  gearSizes: [
    { options: { size: 'S', colour: 'Black' } },
    { options: { size: 'M', colour: 'Black' } },
    { options: { size: 'L', colour: 'Black' } }
  ],
  hoopSet: [{ options: { size: 'Standard', colour: 'Black/Red' } }],
  ttHandle: [
    { options: { handle: 'Flared (FL)', colour: 'Natural Wood/Black' } },
    { options: { handle: 'Straight (ST)', colour: 'Natural Wood/Black' } }
  ],
  ttRubber: [
    { options: { colour: 'Red', thickness: '2.1 mm' } },
    { options: { colour: 'Black', thickness: '2.1 mm' } },
    { options: { colour: 'Black', thickness: '1.9 mm' } }
  ],
  ttBalls: [
    { options: { pack: 'Box of 3', colour: 'White' } },
    { options: { pack: 'Box of 6', colour: 'White' } },
    { options: { pack: 'Pack of 60', colour: 'White' } }
  ],
  ttTable: [{ options: { size: 'ITTF Regulation (274×152.5 cm)', colour: 'Navy Blue' } }],
  bag: [
    { options: { colour: 'Black/Lime', size: 'Standard' } },
    { options: { colour: 'Navy/White', size: 'Standard' } }
  ],
  apparel: [
    { options: { size: 'S', colour: 'Navy' } },
    { options: { size: 'M', colour: 'Navy' } },
    { options: { size: 'L', colour: 'Navy' } },
    { options: { size: 'XL', colour: 'Navy' } }
  ],
  netSingle: [{ options: { pack: '1 net set', colour: 'Black' } }],
  accPack: [{ options: { pack: 'Single', colour: 'Black', size: 'One size' } }],
  squashRacket: [
    { options: { weight: '125 g', gripSize: 'Standard', colour: 'Black/Neon' } },
    { options: { weight: '135 g', gripSize: 'Standard', colour: 'Black/Neon' } }
  ],
  squashBalls: [
    { options: { pack: 'Box of 3', colour: 'Black (Double Yellow)' } },
    { options: { pack: 'Box of 12', colour: 'Black (Double Yellow)' } }
  ],
  tennisRacket: [
    { options: { weight: '300 g (unstrung)', gripSize: 'L2 (4 1/4")', colour: 'Signature' } },
    { options: { weight: '300 g (unstrung)', gripSize: 'L3 (4 3/8")', colour: 'Signature' } }
  ],
  tennisBalls: [
    { options: { pack: 'Can of 3', colour: 'Optic Yellow' } },
    { options: { pack: 'Case of 24 cans', colour: 'Optic Yellow' } }
  ],
  tennisStrings: [
    { options: { gauge: '1.25 mm (17g)', pack: '12m set', colour: 'Silver/Black' } },
    { options: { gauge: '1.30 mm (16g)', pack: '12m set', colour: 'Silver/Black' } }
  ],
  cricketBat: [
    { options: { weight: '1180 g', size: 'Short Handle (SH)' } },
    { options: { weight: '1210 g', size: 'Short Handle (SH)' } }
  ],
  cricketBalls: [
    { options: { colour: 'Red Leather', pack: 'Single' } },
    { options: { colour: 'Red Leather', pack: 'Box of 6' } }
  ],
  footballSizes: [
    { options: { size: 'Size 4', colour: 'White/Accent' } },
    { options: { size: 'Size 5 (Official)', colour: 'White/Accent' } }
  ],
  volleyballSize: [{ options: { size: 'Size 5 (Official)', colour: 'Yellow/Blue' } }],
  swimGoggles: [
    { options: { colour: 'Smoke/Black', size: 'One size' } },
    { options: { colour: 'Cobalt Mirrored', size: 'One size' } }
  ],
  swimCap: [
    { options: { colour: 'Navy', size: 'Standard' } },
    { options: { colour: 'Black', size: 'Standard' } }
  ],
  helmets: [
    { options: { size: 'S (51–55 cm)', colour: 'Matte Black' } },
    { options: { size: 'M (55–59 cm)', colour: 'Matte Black' } },
    { options: { size: 'L (59–63 cm)', colour: 'Matte Black' } }
  ],
  cyclingPack: [{ options: { pack: '1 unit', colour: 'Black' } }]
};

const items = [];
const inrFromUsd = (usd) => {
  const step = usd >= 20 ? 50 : 10;
  return Math.max(100, Math.round((usd * 83) / step) * step) * 100;
};

const add = (sport, category, preset, rows, defaultAttrs = {}) => {
  const variants = typeof preset === 'string' ? PRESETS[preset] : preset;
  for (const row of rows) {
    const [brand, name, usdPrice, level = 'All levels', specOverrides = {}] = row;
    items.push({
      sport,
      category,
      brand,
      name,
      model: name,
      level,
      suggestedCents: inrFromUsd(usdPrice),
      variants,
      attributes: { ...defaultAttrs, ...specOverrides },
      allowStringing: ['Badminton', 'Squash', 'Tennis'].includes(sport) && category === 'Rackets'
    });
  }
};

// ============ 1. BADMINTON ============

add('Badminton', 'Rackets', 'badmintonRacket', [
  ['Yonex', 'Astrox 99 Pro', 239, 'Pro', { balance: 'Head heavy', flexibility: 'Stiff', material: 'HM Graphite / Namd', maxTension: '28' }],
  ['Yonex', 'Astrox 88S Pro', 239, 'Pro', { balance: 'Head heavy', flexibility: 'Stiff', material: 'HM Graphite / CFR', maxTension: '28' }],
  ['Yonex', 'Astrox 88D Pro', 239, 'Pro', { balance: 'Head heavy', flexibility: 'Stiff', material: 'HM Graphite / CFR', maxTension: '28' }],
  ['Yonex', 'Astrox 77 Pro', 199, 'Advanced', { balance: 'Head heavy', flexibility: 'Medium', material: 'HM Graphite / Flex Fuse', maxTension: '28' }],
  ['Yonex', 'Nanoflare 1000Z', 239, 'Pro', { balance: 'Head light', flexibility: 'Extra stiff', material: 'HM Graphite / M40X', maxTension: '28' }],
  ['Yonex', 'Nanoflare 800 Pro', 229, 'Advanced', { balance: 'Head light', flexibility: 'Stiff', material: 'HM Graphite / M40X', maxTension: '28' }],
  ['Yonex', 'Nanoflare 700', 189, 'Intermediate', { balance: 'Head light', flexibility: 'Medium', material: 'HM Graphite / M40X', maxTension: '27' }],
  ['Yonex', 'Arcsaber 11 Pro', 219, 'Advanced', { balance: 'Even', flexibility: 'Stiff', material: 'HM Graphite / Pocketing Booster', maxTension: '27' }],
  ['Yonex', 'Duora 10', 219, 'Advanced', { balance: 'Even', flexibility: 'Stiff', material: 'HM Graphite / NANOMETRIC DR', maxTension: '26' }],
  ['Li-Ning', 'Axforce 90', 219, 'Pro', { balance: 'Head heavy', flexibility: 'Stiff', material: 'M50 + T1100 Carbon', maxTension: '30' }],
  ['Li-Ning', 'Turbo Charging 75', 139, 'Intermediate', { balance: 'Even', flexibility: 'Medium', material: 'Military Grade Carbon', maxTension: '30' }],
  ['Victor', 'Thruster K 9900', 209, 'Pro', { balance: 'Head heavy', flexibility: 'Stiff', material: 'High Resilient Modulus Graphite', maxTension: '30' }],
  ['Victor', 'Auraspeed 90K', 219, 'Pro', { balance: 'Even', flexibility: 'Stiff', material: 'High Resilience Modulus Graphite', maxTension: '30' }],
  ['Victor', 'Brave Sword 12', 119, 'Intermediate', { balance: 'Even', flexibility: 'Medium', material: 'Ultra High Modulus Graphite', maxTension: '28' }],
  ['Babolat', 'X-Feel Origin', 99, 'Intermediate', { balance: 'Even', flexibility: 'Medium', material: 'Hot Melt Graphite', maxTension: '26' }],
  ['Apacs', 'Z-Ziggler', 69, 'Intermediate', { balance: 'Head heavy', flexibility: 'Medium', material: 'Hi Modulus Graphite', maxTension: '35' }]
]);
add('Badminton', 'Rackets', 'badmintonRacketLight', [
  ['Yonex', 'Nanoflare 001 Feel', 59, 'Beginner', { balance: 'Head light', flexibility: 'Flexible', material: 'Full Graphite', maxTension: '24' }],
  ['Yonex', 'Muscle Power 29 Light', 45, 'Beginner', { balance: 'Even', flexibility: 'Medium', material: 'Graphite / Aluminum', maxTension: '24' }],
  ['Yonex', 'GR 303', 22, 'Beginner', { balance: 'Even', flexibility: 'Medium', material: 'Aluminum / Steel', maxTension: '20' }],
  ['Li-Ning', 'Windstorm 72', 149, 'Advanced', { balance: 'Head heavy', flexibility: 'Flexible', material: 'Commercial Carbon Fiber', maxTension: '30' }],
  ['Li-Ning', 'G-Force 3600 Superlite', 42, 'Beginner', { balance: 'Head heavy', flexibility: 'Flexible', material: 'Carbon Fiber', maxTension: '28' }],
  ['Apacs', 'Edgesaber 10', 55, 'Intermediate', { balance: 'Even', flexibility: 'Medium', material: 'Hi Modulus Graphite', maxTension: '30' }]
]);
add('Badminton', 'Shuttlecocks', 'badmintonShuttleTube', [
  ['Yonex', 'Aerosensa 50', 42, 'Pro', { featherType: 'Goose Feather', speed: '77 (Medium)', material: 'Natural Portugal cork & goose feather' }],
  ['Yonex', 'Aerosensa 30', 34, 'Intermediate', { featherType: 'Goose Feather', speed: '77 (Medium)', material: 'Natural cork & goose feather' }],
  ['Yonex', 'Aerosensa 20', 30, 'Intermediate', { featherType: 'Goose Feather', speed: '77 (Medium)', material: 'Natural cork & feather' }],
  ['Victor', 'Gold Champion No.1', 34, 'Advanced', { featherType: 'Goose Feather', speed: '77 (Medium)', material: 'Composite cork & goose feather' }],
  ['Victor', 'Master Ace', 28, 'Intermediate', { featherType: 'Duck Feather', speed: '77 (Medium)', material: 'Composite cork & duck feather' }],
  ['Li-Ning', 'A+60', 28, 'Intermediate', { featherType: 'Duck Feather', speed: '77 (Medium)', material: 'Sandwich cork & duck feather' }],
  ['RSL', 'Classic Tourney No.1', 32, 'Advanced', { featherType: 'Goose Feather', speed: '77 (Medium)', material: 'Natural cork & goose feather' }]
]);
add('Badminton', 'Shuttlecocks', 'nylonShuttleTube', [
  ['Yonex', 'Mavis 350', 16, 'Beginner', { featherType: 'Nylon / Synthetic', speed: 'Medium', material: 'Natural cork & nylon skirt' }],
  ['Yonex', 'Mavis 2000', 20, 'Intermediate', { featherType: 'Nylon / Synthetic', speed: 'Medium', material: 'Natural cork & Wing Rib nylon' }],
  ['Yonex', 'Mavis 300', 14, 'Beginner', { featherType: 'Nylon / Synthetic', speed: 'Medium', material: 'Synthetic cork & nylon skirt' }]
]);
add('Badminton', 'Shoes', 'shoes', [
  ['Yonex', 'Power Cushion 65 Z3', 135, 'Advanced', { courtType: 'Indoor non-marking', material: 'Synthetic leather & double raschel mesh', cushioning: 'Power Cushion+' }],
  ['Yonex', 'Power Cushion Aerus Z2', 140, 'Advanced', { courtType: 'Indoor non-marking', material: 'Feather Bounce Foam & Seamless Mesh', cushioning: 'Power Cushion+' }],
  ['Yonex', 'Power Cushion Eclipsion Z3', 145, 'Pro', { courtType: 'Indoor non-marking', material: 'Durable Skin Light', cushioning: 'Power Cushion+ & Radial Blade Sole' }],
  ['Yonex', 'SHB Strider Flow', 75, 'Beginner', { courtType: 'Indoor non-marking', material: 'Synthetic fiber & leather', cushioning: 'Power Cushion' }],
  ['Li-Ning', 'Saga Pro', 105, 'Intermediate', { courtType: 'Indoor non-marking', material: 'TPU + Mesh + Leather', cushioning: 'Bounse+ midsole' }],
  ['Victor', 'A970ACE', 130, 'Advanced', { courtType: 'Indoor non-marking', material: 'Microfiber PU leather + V-Tough', cushioning: 'HYPEREVA' }],
  ['Asics', 'Gel-Rocket 11', 80, 'Beginner', { courtType: 'Indoor non-marking', material: 'Breathable open mesh', cushioning: 'Forefoot GEL + TRUSSTIC' }],
  ['Mizuno', 'Wave Claw 3', 100, 'Intermediate', { courtType: 'Indoor non-marking', material: 'Synthetic leather & mesh', cushioning: 'Mizuno Enerzy' }]
]);
add('Badminton', 'Grips', 'gripPack', [
  ['Yonex', 'Super Grap Overgrip (AC102)', 6, 'All levels', { gripType: 'Overgrip', feel: 'Tacky', material: 'Polyurethane' }],
  ['Yonex', 'Wet Super Mesh Grap', 7, 'All levels', { gripType: 'Overgrip', feel: 'Dry', material: 'Perforated Polyurethane' }],
  ['Yonex', 'Hi-Soft Grap Replacement Grip', 7, 'All levels', { gripType: 'Replacement grip', feel: 'Cushioned', material: 'PU + Foam Backing' }],
  ['Li-Ning', 'GP20 Overgrip', 5, 'All levels', { gripType: 'Overgrip', feel: 'Tacky', material: 'Polyurethane' }],
  ['Victor', 'GR262 Overgrip', 6, 'All levels', { gripType: 'Overgrip', feel: 'Tacky', material: 'PU Elastomer' }]
]);
add('Badminton', 'Grips', 'towelGrip', [
  ['Yonex', 'AC402 Towel Grip', 8, 'Advanced', { gripType: 'Towel grip', feel: 'Dry', material: '100% Cotton' }]
]);
add('Badminton', 'Strings', 'stringSet', [
  ['Yonex', 'BG65', 8, 'Beginner', { material: 'Braided Nylon', feel: 'Durability', recommendedTension: '22–26 lbs' }],
  ['Yonex', 'BG80', 11, 'Advanced', { material: 'High-Polymer Nylon', feel: 'Control', recommendedTension: '24–28 lbs' }],
  ['Yonex', 'BG66 Ultimax', 12, 'Pro', { material: 'Multifilament', feel: 'Repulsion', recommendedTension: '24–28 lbs' }],
  ['Yonex', 'Exbolt 63', 13, 'Pro', { material: 'High-Polymer Nylon', feel: 'Repulsion', recommendedTension: '24–29 lbs' }],
  ['Yonex', 'Aerobite Hybrid', 13, 'Advanced', { material: 'Multifilament', feel: 'Control', recommendedTension: '24–28 lbs' }],
  ['Li-Ning', 'No.1 String', 9, 'Advanced', { material: 'Multifilament', feel: 'Repulsion', recommendedTension: '24–28 lbs' }],
  ['Victor', 'VBS-66 Nano', 10, 'Intermediate', { material: 'High-Polymer Nylon', feel: 'Repulsion', recommendedTension: '22–27 lbs' }]
]);
add('Badminton', 'Strings', 'stringReel', [
  ['Yonex', 'BG65 200m Reel', 110, 'All levels', { material: 'Braided Nylon', feel: 'Durability', recommendedTension: '22–26 lbs' }],
  ['Yonex', 'BG80 200m Reel', 145, 'Pro', { material: 'High-Polymer Nylon', feel: 'Control', recommendedTension: '24–28 lbs' }]
]);
add('Badminton', 'Bags', 'bag', [
  ['Yonex', 'Pro Racquet Bag 9-Pack', 115, 'Pro', { bagType: 'Kit bag', capacity: '9-racket', thermalCompartment: 'Yes', material: 'Polyester + PU' }],
  ['Yonex', 'Team Racquet Bag 6-Pack', 70, 'Intermediate', { bagType: 'Kit bag', capacity: '6-racket', thermalCompartment: 'Yes', material: 'Polyester' }],
  ['Yonex', 'Active Backpack', 45, 'All levels', { bagType: 'Backpack', capacity: '2-racket', thermalCompartment: 'No', material: 'Polyester' }],
  ['Victor', 'BR9213 Tournament Bag', 80, 'Advanced', { bagType: 'Kit bag', capacity: '6-racket', thermalCompartment: 'Yes', material: 'Polyester + PVC' }],
  ['Li-Ning', 'ABJT Kit Bag', 60, 'Intermediate', { bagType: 'Kit bag', capacity: '6-racket', thermalCompartment: 'No', material: 'Polyester' }]
]);
add('Badminton', 'Apparel', 'apparel', [
  ['Yonex', 'Pro Tournament Crew Tee', 35, 'All levels', { apparelType: 'Jersey / Tee', material: 'VeryCool Dry Polyester', gender: 'Unisex' }],
  ['Li-Ning', 'Match Day Jersey', 28, 'All levels', { apparelType: 'Jersey / Tee', material: 'AT Dry Polyester', gender: 'Men' }],
  ['Victor', 'Tournament Polo', 34, 'All levels', { apparelType: 'Jersey / Tee', material: 'Moisture-wicking knit', gender: 'Unisex' }],
  ['Yonex', 'Court Performance Shorts', 30, 'All levels', { apparelType: 'Shorts', material: 'Stretch Polyester', gender: 'Men' }],
  ['Yonex', 'Court Skort', 36, 'All levels', { apparelType: 'Skort', material: 'Stretch Poly-Spandex', gender: 'Women' }],
  ['Yonex', '3D Ergo Crew Socks', 12, 'All levels', { apparelType: 'Socks', material: 'Cotton / Nylon / Spandex', gender: 'Unisex' }]
]);
add('Badminton', 'Nets', 'netSingle', [
  ['Yonex', 'AC152 Tournament Badminton Net', 75, 'Pro', { netType: 'Tournament', dimensions: '6.02 m × 0.76 m', material: 'Braided Nylon with steel cable' }],
  ['Cosco', 'Club Nylon Badminton Net', 24, 'Beginner', { netType: 'Practice', dimensions: '6.1 m × 0.76 m', material: 'Twisted Nylon' }],
  ['Decathlon', 'Perfly Easy Net 3m', 42, 'Beginner', { netType: 'Portable', dimensions: '3.0 m × 1.55 m', material: 'Steel poles + PE mesh' }]
]);
add('Badminton', 'Accessories', 'accPack', [
  ['Yonex', 'AC489 Wide Wristband', 8, 'All levels', { accessoryType: 'Wristband', material: 'Cotton / Nylon blend' }],
  ['Yonex', 'AC1056 Microfiber Sports Towel', 14, 'All levels', { accessoryType: 'Sports towel', material: '100% Cotton' }],
  ['Yonex', 'AC416 Replacement Grommet Set', 10, 'All levels', { accessoryType: 'Grommets', material: 'Nylon' }],
  ['Yonex', 'Logo Stencil Card & Ink', 12, 'All levels', { accessoryType: 'Stencil', material: 'Composite / Water-based ink' }]
]);

// ============ 2. PICKLEBALL ============

add('Pickleball', 'Paddles', 'paddle', [
  ['Joola', 'Ben Johns Perseus 16mm', 220, 'Pro', { material: 'Carbon Friction Surface (T700)', thickness: '16mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Raw Carbon Fiber', shape: 'Elongated', usapApproved: 'Yes' }],
  ['Joola', 'Hyperion CFS 14', 190, 'Advanced', { material: 'Carbon Friction Surface', thickness: '14mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Raw Carbon Fiber', shape: 'Elongated', usapApproved: 'Yes' }],
  ['Joola', 'Scorpeus CFS 16', 200, 'Pro', { material: 'Charged Carbon Surface', thickness: '16mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Raw Carbon Fiber', shape: 'Wide body', usapApproved: 'Yes' }],
  ['Joola', 'Vision CGS 16', 165, 'Intermediate', { material: 'Carbon Grip Surface', thickness: '16mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Textured Fiberglass', shape: 'Standard', usapApproved: 'Yes' }],
  ['Joola', 'Essentials Fiberglass', 60, 'Beginner', { material: 'Fiberglass', thickness: '13mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Smooth Composite', shape: 'Wide body', usapApproved: 'Yes' }],
  ['Selkirk', 'Vanguard Power Air Invikta', 245, 'Pro', { material: 'QuadFlex Carbon Hybrid', thickness: '13mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Raw Carbon Fiber', shape: 'Elongated', usapApproved: 'Yes' }],
  ['Selkirk', 'Luxx Control Air Invikta', 235, 'Pro', { material: 'Florek Carbon Fiber', thickness: '20mm', coreType: 'Foam', surfaceTexture: 'Raw Carbon Fiber', shape: 'Elongated', usapApproved: 'Yes' }],
  ['Selkirk', 'SLK Evo Control 2.0', 110, 'Intermediate', { material: 'G8-Flex Carbon Fiber', thickness: '16mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Graphite', shape: 'Hybrid', usapApproved: 'Yes' }],
  ['Selkirk', 'SLK Neo 2.0', 65, 'Beginner', { material: 'Fiberglass', thickness: '13mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Smooth Composite', shape: 'Wide body', usapApproved: 'Yes' }],
  ['CRBN', '1X Power Series 16mm', 220, 'Pro', { material: 'T700 Raw Carbon Fiber', thickness: '16mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Raw Carbon Fiber', shape: 'Elongated', usapApproved: 'Yes' }],
  ['CRBN', '2X Power Series 14mm', 220, 'Pro', { material: 'T700 Raw Carbon Fiber', thickness: '14mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Raw Carbon Fiber', shape: 'Standard', usapApproved: 'Yes' }],
  ['Paddletek', 'Bantam TS-5', 135, 'Intermediate', { material: 'Velvet Textured Polycarbonate', thickness: '13mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Textured Fiberglass', shape: 'Wide body', usapApproved: 'Yes' }],
  ['Engage', 'Pursuit Pro EX 6.0', 210, 'Advanced', { material: 'Raw Toray T700 Carbon', thickness: '16mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Raw Carbon Fiber', shape: 'Standard', usapApproved: 'Yes' }],
  ['Franklin', 'Ben Johns Signature 16mm', 95, 'Intermediate', { material: 'MaxGrit Fiberglass', thickness: '16mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Textured Fiberglass', shape: 'Standard', usapApproved: 'Yes' }],
  ['Head', 'Radical Tour Grit', 155, 'Advanced', { material: 'Graphite SpinOn', thickness: '14mm', coreType: 'Polymer Honeycomb', surfaceTexture: 'Graphite', shape: 'Standard', usapApproved: 'Yes' }],
  ['Onix', 'Z5 Graphite', 85, 'Beginner', { material: 'Graphite', thickness: '13mm', coreType: 'Nomex Honeycomb', surfaceTexture: 'Graphite', shape: 'Wide body', usapApproved: 'Yes' }]
]);
add('Pickleball', 'Pickleballs', 'pickleballs', [
  ['Franklin', 'X-40 Outdoor Balls', 14, 'All levels', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Rotational molded PE', usapApproved: 'Yes' }],
  ['Selkirk', 'Pro S1 Outdoor Balls', 18, 'Pro', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Aerodynamic PE', usapApproved: 'Yes' }],
  ['Dura', 'Fast 40 Tournament Balls', 16, 'Pro', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Seamless molded PE', usapApproved: 'Yes' }],
  ['Onix', 'Fuse G2 Outdoor Balls', 14, 'Intermediate', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Welded PE', usapApproved: 'Yes' }],
  ['Penn', '40 Outdoor Balls', 13, 'Beginner', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Soft PE blend', usapApproved: 'Yes' }],
  ['Franklin', 'X-26 Indoor Balls', 13, 'All levels', { playEnvironment: 'Indoor', holes: '26-hole', material: 'EVA / PE blend', usapApproved: 'Yes' }],
  ['Gamma', 'Photon Indoor Balls', 14, 'Intermediate', { playEnvironment: 'Indoor', holes: '26-hole', material: '2-piece balanced PE', usapApproved: 'Yes' }]
]);
add('Pickleball', 'Shoes', 'shoes', [
  ['Asics', 'Gel-Renma', 105, 'Intermediate', { courtType: 'Hard outdoor / All-court', material: 'Synthetic leather & mesh', cushioning: 'GEL + Flex grooves' }],
  ['Asics', 'Gel-Resolution 9 Court', 145, 'Pro', { courtType: 'Hard outdoor / All-court', material: 'DYNAWALL & FLEXION FIT', cushioning: 'AHARPLUS outsole + GEL' }],
  ['Skechers', 'Viper Court Pro', 105, 'Advanced', { courtType: 'Hard outdoor / All-court', material: 'Breathable mesh & synthetic overlay', cushioning: 'Arch Fit + Goodyear Gold rubber' }],
  ['K-Swiss', 'Express Light Pickleball', 95, 'Beginner', { courtType: 'Hard outdoor / All-court', material: 'DuraWrap textile', cushioning: 'K-EVA midsole' }],
  ['Babolat', 'Jet Mach Pickleball', 135, 'Advanced', { courtType: 'Hard outdoor / All-court', material: 'Matryx Evo weave', cushioning: 'Michelin rubber + KPRS-X' }],
  ['Wilson', 'Rush Pro Ace Pickleball', 115, 'Intermediate', { courtType: 'Hard outdoor / All-court', material: 'Wide toe box mesh', cushioning: '4D Support Chassis' }]
]);
add('Pickleball', 'Grips', 'gripPack', [
  ['Joola', 'Feel-Tec Pure Overgrip', 9, 'All levels', { gripType: 'Overgrip', feel: 'Tacky', material: 'PU Elastomer' }],
  ['Selkirk', 'Geo Grip Overgrip', 10, 'All levels', { gripType: 'Overgrip', feel: 'Dry', material: 'Micro-perforated PU' }],
  ['Gamma', 'Supreme Overgrip', 8, 'All levels', { gripType: 'Overgrip', feel: 'Tacky', material: 'Polyurethane' }],
  ['Hesacore', 'Carbon Hex Ergonomic Grip', 24, 'Advanced', { gripType: 'Hex / Contour', feel: 'Cushioned', material: 'Silicone honeycomb' }]
]);
add('Pickleball', 'Bags', 'bag', [
  ['Joola', 'Tour Elite Pro Bag', 95, 'Pro', { bagType: 'Tour duffel', capacity: '6+ paddles', material: 'Heavy-duty Polyester' }],
  ['Selkirk', 'Core Line Team Backpack', 80, 'Intermediate', { bagType: 'Backpack', capacity: '3-4 paddles', material: 'Polyurethane + Ripstop' }],
  ['Franklin', 'Pickleball Sling Bag', 42, 'All levels', { bagType: 'Paddle sling', capacity: '1-2 paddles', material: 'Ripstop nylon' }],
  ['CRBN', 'Neoprene Paddle Cover', 18, 'All levels', { bagType: 'Paddle cover', capacity: '1-2 paddles', material: 'Neoprene' }]
]);
add('Pickleball', 'Nets', 'netSingle', [
  ['Selkirk', 'Pro Tournament Portable Net', 185, 'Pro', { netType: 'Tournament', dimensions: '22 ft × 36 in', material: 'Powder-coated steel frame & knotless nylon net' }],
  ['Franklin', 'Regulation Pickleball Net System', 135, 'Intermediate', { netType: 'Regulation USAP', dimensions: '22 ft × 36 in', material: 'Heavy-duty steel poles & PE net' }],
  ['Joola', 'Half-Court Practice Net 10ft', 75, 'Beginner', { netType: 'Portable half-court', dimensions: '10 ft × 36 in', material: 'Steel tube frame & polyester mesh' }]
]);
add('Pickleball', 'Apparel', 'apparel', [
  ['Joola', 'Match Performance Tee', 32, 'All levels', { apparelType: 'Tee / Polo', material: 'Quick-dry polyester', gender: 'Unisex' }],
  ['Selkirk', 'Pro Line Court Polo', 48, 'All levels', { apparelType: 'Tee / Polo', material: 'Stretch moisture-wicking knit', gender: 'Men' }],
  ['Nike', 'Court Victory Skort', 48, 'All levels', { apparelType: 'Skort', material: 'Dri-FIT Poly-Spandex', gender: 'Women' }],
  ['Joola', 'Court Performance Shorts', 34, 'All levels', { apparelType: 'Shorts', material: 'Lightweight stretch woven', gender: 'Unisex' }]
]);
add('Pickleball', 'Accessories', 'accPack', [
  ['Selkirk', 'Protective Edge Guard Tape', 9, 'All levels', { accessoryType: 'Edge guard tape', material: 'Clear / Black TPU' }],
  ['CRBN', 'Paddle Face Cleaner Eraser', 14, 'All levels', { accessoryType: 'Paddle eraser', material: 'Natural soft rubber' }],
  ['Joola', 'Tungsten Weight Strips', 16, 'Pro', { accessoryType: 'Lead weight tape', material: 'Non-toxic weighted silicone' }],
  ['Franklin', 'Pickleball Retrieval Tube', 22, 'All levels', { accessoryType: 'Ball pickup tube', material: 'Lightweight acrylic' }]
]);

// ============ 3. PADEL ============

add('Padel', 'Rackets', 'padelRacket', [
  ['Bullpadel', 'Vertex 04', 280, 'Pro', { shape: 'Diamond', core: 'Hard EVA', faceMaterial: '12K Carbon', balance: 'High / Head heavy', surfaceFinish: '3D Rough / Sand' }],
  ['Bullpadel', 'Hack 03', 260, 'Pro', { shape: 'Diamond', core: 'Hard EVA', faceMaterial: '18K Carbon', balance: 'High / Head heavy', surfaceFinish: 'Glossy' }],
  ['Bullpadel', 'Neuron 02', 240, 'Advanced', { shape: 'Hybrid', core: 'Medium EVA', faceMaterial: '3K Carbon', balance: 'Medium / Even', surfaceFinish: 'Matte' }],
  ['Bullpadel', 'Flow Woman', 150, 'Intermediate', { shape: 'Diamond', core: 'Soft EVA', faceMaterial: 'Fiberglass', balance: 'Medium / Even', surfaceFinish: '3D Rough / Sand' }],
  ['Nox', 'AT10 Luxury Genius 18K', 280, 'Pro', { shape: 'Teardrop', core: 'HR3 High-Recovery EVA', faceMaterial: '18K Carbon', balance: 'Medium / Even', surfaceFinish: '3D Rough / Sand' }],
  ['Nox', 'ML10 Pro Cup', 210, 'Advanced', { shape: 'Round', core: 'HR3 High-Recovery EVA', faceMaterial: '3K Carbon', balance: 'Low / Handle heavy', surfaceFinish: 'Glossy' }],
  ['Nox', 'X-One Evo', 110, 'Beginner', { shape: 'Round', core: 'HR3 High-Recovery EVA', faceMaterial: 'Fiberglass', balance: 'Low / Handle heavy', surfaceFinish: 'Glossy' }],
  ['Adidas', 'Metalbone 3.3', 290, 'Pro', { shape: 'Diamond', core: 'Soft EVA', faceMaterial: 'Aluminized Carbon', balance: 'High / Head heavy', surfaceFinish: '3D Rough / Sand' }],
  ['Adidas', 'Adipower Multiweight', 260, 'Advanced', { shape: 'Diamond', core: 'Hard EVA', faceMaterial: '18K Carbon', balance: 'High / Head heavy', surfaceFinish: '3D Rough / Sand' }],
  ['Adidas', 'Cross It 3.3', 175, 'Intermediate', { shape: 'Teardrop', core: 'Medium EVA', faceMaterial: '12K Carbon', balance: 'Medium / Even', surfaceFinish: '3D Rough / Sand' }],
  ['Head', 'Speed Pro', 270, 'Pro', { shape: 'Teardrop', core: 'Foam', faceMaterial: '3K Carbon', balance: 'Medium / Even', surfaceFinish: 'Matte' }],
  ['Head', 'Flash', 90, 'Beginner', { shape: 'Teardrop', core: 'Foam', faceMaterial: 'Fiberglass', balance: 'Low / Handle heavy', surfaceFinish: 'Matte' }],
  ['Babolat', 'Technical Viper', 280, 'Pro', { shape: 'Diamond', core: 'Hard EVA', faceMaterial: '12K Carbon', balance: 'High / Head heavy', surfaceFinish: '3D Rough / Sand' }],
  ['Babolat', 'Air Viper', 260, 'Advanced', { shape: 'Hybrid', core: 'Medium EVA', faceMaterial: '18K Carbon', balance: 'Medium / Even', surfaceFinish: '3D Rough / Sand' }],
  ['Babolat', 'Counter Veron', 225, 'Advanced', { shape: 'Round', core: 'Soft EVA', faceMaterial: '3K Carbon', balance: 'Low / Handle heavy', surfaceFinish: '3D Rough / Sand' }],
  ['Wilson', 'Bela Pro V2.5', 270, 'Pro', { shape: 'Diamond', core: 'Hard EVA', faceMaterial: '3K Carbon', balance: 'High / Head heavy', surfaceFinish: '3D Rough / Sand' }],
  ['Siux', 'Diablo Revolution Pro', 250, 'Advanced', { shape: 'Hybrid', core: 'Medium EVA', faceMaterial: '18K Carbon', balance: 'Medium / Even', surfaceFinish: 'Matte' }]
]);
add('Padel', 'Padel balls', 'padelBalls', [
  ['Head', 'Padel Pro Balls', 8, 'All levels', { ballType: 'Pressurized tournament', felt: 'High-density woven felt', fipApproved: 'Yes' }],
  ['Head', 'Padel Pro S Balls', 9, 'Pro', { ballType: 'High-speed Pro S', felt: 'High-density woven felt', fipApproved: 'Yes' }],
  ['Wilson', 'X3 Padel Balls', 8, 'Intermediate', { ballType: 'Pressurized tournament', felt: 'High-density woven felt', fipApproved: 'Yes' }],
  ['Bullpadel', 'Premium Pro Balls', 8, 'Advanced', { ballType: 'Pressurized tournament', felt: 'Synthetic needle felt', fipApproved: 'Yes' }],
  ['Babolat', 'Court Padel Balls', 7, 'Beginner', { ballType: 'Training / Practice', felt: 'Synthetic needle felt', fipApproved: 'Yes' }],
  ['Nox', 'Pro Titanium Balls', 9, 'Pro', { ballType: 'High-speed Pro S', felt: 'High-density woven felt', fipApproved: 'Yes' }]
]);
add('Padel', 'Shoes', 'shoes', [
  ['Babolat', 'Jet Premura 2 Padel', 145, 'Pro', { soleType: 'Hybrid Mondo turf', material: 'Matryx Evo breathable mesh', cushioning: 'Michelin Padel outsole + KPRS-X' }],
  ['Asics', 'Gel-Resolution 9 Padel', 145, 'Pro', { soleType: 'Clay / Herringbone', material: 'DYNAWALL + FLEXION FIT', cushioning: 'AHARPLUS + Rearfoot GEL' }],
  ['Asics', 'Gel-Padel Pro 5', 105, 'Intermediate', { soleType: 'Omni / All-padel mixed', material: 'Synthetic leather & mesh', cushioning: 'TRUSSTIC + Forefoot GEL' }],
  ['Bullpadel', 'Vertex Vibram', 125, 'Advanced', { soleType: 'Hybrid Mondo turf', material: 'Knit mesh + Thermo-sealed toe', cushioning: 'Vibram sole + Dual-density Phylon' }],
  ['Nox', 'AT10 Lux Padel', 120, 'Advanced', { soleType: 'Hybrid Mondo turf', material: 'Mesh + Lateral TPU cage', cushioning: 'AGG drop + Ortholite insole' }],
  ['Head', 'Sprint Pro 3.5 Padel', 115, 'Intermediate', { soleType: 'Clay / Herringbone', material: 'Lightweight knit mesh', cushioning: 'Tri-NRG midsole' }]
]);
add('Padel', 'Grips', 'gripPack', [
  ['Head', 'Xtreme Soft Padel Overgrip', 9, 'All levels', { gripType: 'Overgrip', feel: 'Tacky', material: 'Super-tacky Elastomer' }],
  ['Bullpadel', 'Gripper Pro Overgrip', 8, 'All levels', { gripType: 'Overgrip', feel: 'Perforated / Sweat-absorbent', material: 'Polyurethane' }],
  ['Nox', 'Pro Overgrip', 8, 'All levels', { gripType: 'Overgrip', feel: 'Dry', material: 'Micro-perforated PU' }],
  ['Hesacore', 'Padel Tour Undergrip', 25, 'Pro', { gripType: 'Under-grip ergonomic (Hesacore)', feel: 'Cushioned', material: 'Honeycomb anti-vibration Silicone' }]
]);
add('Padel', 'Bags', 'bag', [
  ['Bullpadel', 'BPP-24 Vertex Paletero', 115, 'Pro', { bagType: 'Paletero / Racket bag', capacity: '6+ rackets', thermalCompartment: 'Yes', material: '1680D Polyester' }],
  ['Head', 'Pro X Padel Bag L', 95, 'Advanced', { bagType: 'Paletero / Racket bag', capacity: '3-4 rackets', thermalCompartment: 'Yes', material: 'Recycled PET + PU' }],
  ['Nox', 'AT10 Team Padel Bag', 95, 'Advanced', { bagType: 'Paletero / Racket bag', capacity: '3-4 rackets', thermalCompartment: 'Yes', material: 'Technical Polyester' }],
  ['Babolat', 'RH Team Padel Backpack', 80, 'Intermediate', { bagType: 'Padel backpack', capacity: '1-2 rackets', thermalCompartment: 'Yes', material: 'Recycled Waterproof Canvas' }],
  ['Adidas', 'Multigame Padel Bag', 100, 'Intermediate', { bagType: 'Tournament duffle', capacity: '6+ rackets', thermalCompartment: 'Yes', material: 'Waterproof Nylon' }]
]);
add('Padel', 'Nets', 'netSingle', [
  ['Bullpadel', 'FIP Tournament Padel Net', 165, 'Pro', { netType: 'FIP Regulation Court Net', dimensions: '10.0 m × 0.88 m', material: 'High-tenacity Polypropylene + Steel cable' }],
  ['Head', 'Championship Padel Court Net', 145, 'Advanced', { netType: 'Club Tournament Net', dimensions: '10.0 m × 0.88 m', material: 'UV-stabilized knotless Nylon' }],
  ['Adidas', 'Club Padel Practice Net', 120, 'Beginner', { netType: 'Portable Practice Net', dimensions: '10.0 m × 0.88 m', material: 'Braided PE + PVC headband' }]
]);
add('Padel', 'Apparel', 'apparel', [
  ['Bullpadel', 'Premier Match Polo', 45, 'All levels', { apparelType: 'Match Tee / Polo', material: 'Quickerdry Polyester', gender: 'Men' }],
  ['Nox', 'Pro Team Technical Tee', 34, 'All levels', { apparelType: 'Match Tee / Polo', material: 'Balance Fresh Polyester', gender: 'Unisex' }],
  ['Head', 'Club Performance Padel Shorts', 38, 'All levels', { apparelType: 'Shorts', material: 'Moisture-transfer woven poly', gender: 'Men' }],
  ['Bullpadel', 'Court Padel Skort', 44, 'All levels', { apparelType: 'Skort', material: 'Stretch Poly-Elastane', gender: 'Women' }]
]);
add('Padel', 'Accessories', 'accPack', [
  ['Head', 'Padel Frame Protector Tape', 7, 'All levels', { accessoryType: 'Frame protector tape', material: 'Clear 3M Polyurethane' }],
  ['Pascal Box', '3B Ball Pressurizer', 55, 'Advanced', { accessoryType: 'Ball pressurizer', material: 'Reinforced Polycarbonate' }],
  ['Bullpadel', 'Custom Weight Frame Strips', 18, 'Pro', { accessoryType: 'Frame protector tape', material: 'Aluminum weighted adhesive' }],
  ['Nox', 'Match Cotton Wristbands', 9, 'All levels', { accessoryType: 'Wristbands / Headband', material: 'Cotton / Elastane blend' }]
]);

// ============ 4. BASKETBALL ============

add('Basketball', 'Basketballs', 'basketballs', [
  ['Wilson', 'Evolution Indoor Game Ball', 80, 'Pro', { surface: 'Indoor hardwood', material: 'Microfiber composite leather', construction: 'Cushion core carcass', fibaNbaApproved: 'Yes' }],
  ['Spalding', 'TF-1000 Legacy', 75, 'Pro', { surface: 'Indoor hardwood', material: 'Microfiber composite leather', construction: 'Deep pebble channels', fibaNbaApproved: 'Yes' }],
  ['Molten', 'BG4500 FIBA Official', 90, 'Pro', { surface: 'Indoor hardwood', material: 'Full-grain leather', construction: 'Competition laid-in channels', fibaNbaApproved: 'Yes' }],
  ['Nike', 'Elite Championship 8P', 78, 'Pro', { surface: 'Indoor hardwood', material: 'Microfiber composite leather', construction: 'Deep pebble channels', fibaNbaApproved: 'Yes' }],
  ['Spalding', 'Zi/O Excel Composite', 42, 'Intermediate', { surface: 'Indoor/Outdoor composite', material: 'Microfiber composite leather', construction: 'Cushion core carcass', fibaNbaApproved: 'No' }],
  ['Wilson', 'NBA Forge Composite', 32, 'Intermediate', { surface: 'Indoor/Outdoor composite', material: 'Microfiber composite leather', construction: 'Deep pebble channels', fibaNbaApproved: 'No' }],
  ['Nike', 'Dominate 8P', 28, 'Beginner', { surface: 'Outdoor concrete / asphalt', material: 'Performance rubber', construction: 'Deep pebble channels', fibaNbaApproved: 'No' }]
]);
add('Basketball', 'Basketballs', 'basketballJunior', [
  ['Spalding', 'NBA Street Outdoor', 24, 'Beginner', { surface: 'Outdoor concrete / asphalt', material: 'Performance rubber', construction: 'Deep pebble channels', fibaNbaApproved: 'No' }],
  ['Spalding', 'TF-250 All Surface', 26, 'Beginner', { surface: 'Indoor/Outdoor composite', material: 'Microfiber composite leather', construction: 'Deep pebble channels', fibaNbaApproved: 'No' }],
  ['Wilson', 'NCAA Replica', 32, 'Intermediate', { surface: 'Indoor/Outdoor composite', material: 'Microfiber composite leather', construction: 'Competition laid-in channels', fibaNbaApproved: 'No' }]
]);
add('Basketball', 'Shoes', 'shoes', [
  ['Nike', 'LeBron 21', 200, 'Pro', { cutHeight: 'Low-top', courtType: 'Indoor hardwood', cushioning: 'Air Zoom Turbo + Cushlon 2.0', material: 'Dimensional mesh cabling' }],
  ['Nike', 'KD 16', 160, 'Pro', { cutHeight: 'Low-top', courtType: 'Indoor hardwood', cushioning: 'Zoom Air Strobel + Cushlon', material: 'Multilayer lightweight mesh' }],
  ['Nike', 'Air Jordan 39', 200, 'Pro', { cutHeight: 'Mid-top', courtType: 'Indoor hardwood', cushioning: 'Full-length ZoomX + Air Zoom', material: 'Knit & suede chassis' }],
  ['Nike', 'Giannis Immortality 3', 88, 'Intermediate', { cutHeight: 'Low-top', courtType: 'All-court', cushioning: 'Sculpted foam midsole', material: 'Engineered mesh' }],
  ['Adidas', 'Harden Vol. 8', 160, 'Pro', { cutHeight: 'Low-top', courtType: 'Indoor hardwood', cushioning: 'JET BOOST full length', material: 'Internal knit bootie + EVA cage' }],
  ['Adidas', 'Dame 8 Extply', 120, 'Advanced', { cutHeight: 'Low-top', courtType: 'All-court', cushioning: 'Bounce Pro dual-density', material: 'Recycled knit mesh' }],
  ['Under Armour', 'Curry 11', 160, 'Pro', { cutHeight: 'Low-top', courtType: 'Indoor hardwood', cushioning: 'Dual-density UA Flow', material: 'UA Warp upper' }],
  ['Under Armour', 'Lockdown 6', 70, 'Beginner', { cutHeight: 'Mid-top', courtType: 'Outdoor asphalt / XDR', cushioning: 'EVA midsole', material: 'Leather + breathable mesh' }],
  ['Puma', 'MB.03', 125, 'Advanced', { cutHeight: 'Mid-top', courtType: 'All-court', cushioning: 'NITRO Infused foam', material: 'Monomesh upper' }],
  ['New Balance', 'Two WXY v4', 120, 'Advanced', { cutHeight: 'Mid-top', courtType: 'All-court', cushioning: 'FuelCell + Fresh Foam X', material: 'Mesh + Synthetic overlays' }],
  ['Li-Ning', 'Way of Wade 10', 190, 'Pro', { cutHeight: 'Mid-top', courtType: 'Indoor hardwood', cushioning: 'Full-length Boom + Carbon plate', material: 'Breathable knit & TPU' }]
]);
add('Basketball', 'Apparel', 'apparel', [
  ['Nike', 'Dri-FIT Icon Game Jersey', 48, 'All levels', { apparelType: 'Game Jersey', material: 'Dri-FIT double-knit mesh', gender: 'Men' }],
  ['Adidas', 'Pro Madness Basketball Shorts', 45, 'All levels', { apparelType: 'Basketball Shorts', material: 'AEROREADY poly-mesh', gender: 'Men' }],
  ['Under Armour', 'Curry Splash Practice Tee', 36, 'All levels', { apparelType: 'Shooting Shirt', material: 'Charged Cotton blend', gender: 'Unisex' }],
  ['Nike', 'Pro Compression Tank Top', 38, 'Advanced', { apparelType: 'Compression Top', material: 'Dri-FIT Stretch Spandex', gender: 'Unisex' }],
  ['Nike', 'Pro 3/4 Compression Tights', 45, 'Advanced', { apparelType: 'Compression Tights', material: 'Dri-FIT 4-way stretch', gender: 'Men' }]
]);
add('Basketball', 'Hoops & Nets', 'hoopSet', [
  ['Spalding', 'The Beast Portable Hoop 54"', 349, 'Pro', { equipmentType: 'Portable hoop system', backboardSize: '54" Tempered glass + Arena Slam rim', material: 'Powder-coated steel & glass' }],
  ['Lifetime', 'Wall-Mounted Pro Hoop 48"', 185, 'Intermediate', { equipmentType: 'Wall-mounted hoop', backboardSize: '48" Shatterproof polycarbonate', material: 'Steel frame & polycarbonate' }],
  ['Spalding', 'Pro Heavy-Duty Nylon Net', 14, 'All levels', { equipmentType: 'Nylon net', backboardSize: 'Standard 12-loop rim', material: 'All-weather braided Nylon' }],
  ['Wilson', 'Outdoor Chain Basketball Net', 22, 'Beginner', { equipmentType: 'Heavy-duty chain net', backboardSize: 'Standard 12-loop rim', material: 'Zinc-plated galvanized steel' }]
]);
add('Basketball', 'Protective gear', 'gearSizes', [
  ['McDavid', 'Hex Leg Compression Sleeve', 28, 'Advanced', { gearType: 'Knee sleeve / hex pad', compressionLevel: 'Firm / Stabilizing', material: '9mm Hex closed-cell EVA + Nylon' }],
  ['McDavid', '195 Ultralight Ankle Brace', 36, 'Pro', { gearType: 'Ankle brace', compressionLevel: 'Firm / Stabilizing', material: 'Polyester shell + Non-stretch straps' }],
  ['Nike', 'Pro Shooter Arm Sleeve', 22, 'All levels', { gearType: 'Elbow / shooter sleeve', compressionLevel: 'Medium', material: 'Dri-FIT Elastane blend' }],
  ['Shock Doctor', 'Pro Gel Max Mouthguard', 16, 'All levels', { gearType: 'Mouthguard', compressionLevel: 'Medium', material: 'Dual-density EVA exoskeleton' }]
]);
add('Basketball', 'Bags', 'bag', [
  ['Nike', 'Hoops Elite Max Air Backpack', 80, 'Pro', { bagType: 'Ball compartment backpack', capacity: '1 ball + gear', material: 'Water-resistant 600D polyester' }],
  ['Under Armour', 'Hustle 5.0 Basketball Pack', 55, 'Intermediate', { bagType: 'Ball compartment backpack', capacity: '1 ball + gear', material: 'UA Storm Polyester' }],
  ['Spalding', '12-Ball Heavy Mesh Bag', 26, 'All levels', { bagType: 'Mesh multi-ball bag', capacity: '12-ball team', material: 'Heavy-duty Nylon mesh' }],
  ['Nike', 'Brasilia Training Duffle', 48, 'All levels', { bagType: 'Team duffle', capacity: '1 ball + gear', material: '600D Polyester' }]
]);
add('Basketball', 'Training equipment', 'accPack', [
  ['Wilson', 'Rolling 16-Ball Cart', 85, 'All levels', { trainingType: 'Rolling ball cart', material: 'Collapsible aluminum & Oxford canvas' }],
  ['Spalding', 'Dual-Action Pump & Needles', 12, 'All levels', { trainingType: 'Ball pump & needles', material: 'High-impact Polymer + Steel needles' }],
  ['SKLZ', 'Pro Quick Agility Ladder 15ft', 28, 'All levels', { trainingType: 'Agility ladder', material: 'Shatterproof PVC rungs & nylon straps' }],
  ['Spalding', 'Pro Coach Dry-Erase Clipboard', 22, 'All levels', { trainingType: 'Coaching clipboard', material: 'Double-sided magnetic acrylic' }]
]);
add('Basketball', 'Accessories', 'accPack', [
  ['Nike', 'Elite Championship Crew Socks', 18, 'All levels', { accessoryType: 'Crew socks', material: 'Dri-FIT zoned cushion knit' }],
  ['Nike', 'Swoosh Terry Headband', 12, 'All levels', { accessoryType: 'Headband / Sweatband', material: '70% Cotton / Nylon / Rubber' }],
  ['Court Grip', 'Traction Grip Spray 120ml', 18, 'Advanced', { accessoryType: 'Grip spray / Traction mat', material: 'Non-sticky outsole formula' }]
]);

// ============ 5. TABLE TENNIS ============

add('Table Tennis', 'Bats & Blades', 'ttHandle', [
  ['Butterfly', 'Timo Boll ALC', 189, 'Pro', { itemType: 'Custom blade only', playingStyle: 'Offensive (OFF / OFF+)', plyComposition: '5-ply wood + 2 Arylate-Carbon', material: 'Koto outer + Arylate-Carbon' }],
  ['Butterfly', 'Viscaria ALC', 215, 'Pro', { itemType: 'Custom blade only', playingStyle: 'Offensive (OFF / OFF+)', plyComposition: '5-ply wood + 2 Arylate-Carbon', material: 'Koto + ALC' }],
  ['Butterfly', 'Innerforce Layer ALC', 185, 'Pro', { itemType: 'Custom blade only', playingStyle: 'Offensive (OFF / OFF+)', plyComposition: '5-ply Limba + Inner ALC', material: 'Limba + Arylate-Carbon' }],
  ['Butterfly', 'Timo Boll Platinum Bat', 69, 'Intermediate', { itemType: 'Pre-assembled bat / racket', playingStyle: 'All-round (ALL / ALL+)', plyComposition: '5-ply wood + Pan Asia rubber', material: 'Natural Hardwood' }],
  ['Stiga', 'Cybershape Carbon', 195, 'Pro', { itemType: 'Custom blade only', playingStyle: 'Offensive (OFF / OFF+)', plyComposition: '5-ply wood + 2 Inner Carbon', material: 'Abachi core + CCF Carbon' }],
  ['Stiga', 'Pro Carbon+', 79, 'Advanced', { itemType: 'Pre-assembled bat / racket', playingStyle: 'Offensive (OFF / OFF+)', plyComposition: '5-ply wood + 2 Carbon + S5 rubber', material: 'Balsa & Carbon composite' }],
  ['Stiga', 'Trophy Pre-Assembled', 35, 'Beginner', { itemType: 'Pre-assembled bat / racket', playingStyle: 'All-round (ALL / ALL+)', plyComposition: '5-ply blade + Magic rubber', material: 'Selected Basswood' }],
  ['DHS', 'Hurricane Long 5', 175, 'Pro', { itemType: 'Custom blade only', playingStyle: 'Offensive (OFF / OFF+)', plyComposition: '5-ply wood + 2 Aryl-Carbon', material: 'Limba + Ayous + ALC' }],
  ['Donic', 'Persson Powerplay', 68, 'Advanced', { itemType: 'Pre-assembled bat / racket', playingStyle: 'All-round (ALL / ALL+)', plyComposition: '7-ply shock-absorb foil', material: 'Ayous & Anegre hardwood' }],
  ['Donic', 'Hobby 400 Control', 22, 'Beginner', { itemType: 'Pre-assembled bat / racket', playingStyle: 'Defensive (DEF)', plyComposition: '5-ply wood + 1.5mm sponge', material: 'Poplar & Basswood' }],
  ['Yasaka', 'Ma Lin Extra Offensive', 75, 'Advanced', { itemType: 'Custom blade only', playingStyle: 'Offensive (OFF / OFF+)', plyComposition: '5-ply walnut outer', material: 'Walnut + Scandinavian Pine' }],
  ['Nittaku', 'Acoustic Carbon', 165, 'Pro', { itemType: 'Custom blade only', playingStyle: 'Offensive (OFF / OFF+)', plyComposition: '5-ply wood + 2 FE-Carbon', material: 'String-instrument Limba glue' }],
  ['Joola', 'Rosskopf Classic', 58, 'Intermediate', { itemType: 'Pre-assembled bat / racket', playingStyle: 'All-round (ALL / ALL+)', plyComposition: '5-ply + Smash rubber', material: 'Selected Plywood' }]
]);
add('Table Tennis', 'Rubbers', 'ttRubber', [
  ['Butterfly', 'Tenergy 05', 75, 'Pro', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Medium', spongeThickness: '2.1 mm / Max', ittfApproved: 'Yes' }],
  ['Butterfly', 'Dignics 05', 85, 'Pro', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Hard', spongeThickness: '2.1 mm / Max', ittfApproved: 'Yes' }],
  ['Butterfly', 'Rozena', 48, 'Intermediate', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Medium', spongeThickness: '2.1 mm / Max', ittfApproved: 'Yes' }],
  ['DHS', 'Hurricane 3 Neo', 38, 'Pro', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Hard', spongeThickness: '2.1 mm / Max', ittfApproved: 'Yes' }],
  ['Yasaka', 'Rakza 7', 54, 'Advanced', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Medium', spongeThickness: '2.0 mm', ittfApproved: 'Yes' }],
  ['Tibhar', 'Evolution MX-P', 58, 'Pro', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Hard', spongeThickness: '2.1 mm / Max', ittfApproved: 'Yes' }],
  ['Xiom', 'Vega Asia', 42, 'Intermediate', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Medium', spongeThickness: '2.0 mm', ittfApproved: 'Yes' }],
  ['Stiga', 'DNA Platinum M', 55, 'Advanced', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Medium', spongeThickness: '2.1 mm / Max', ittfApproved: 'Yes' }],
  ['Donic', 'Bluefire M2', 46, 'Intermediate', { rubberType: 'Inverted smooth (loop/spin)', spongeHardness: 'Medium', spongeThickness: '2.0 mm', ittfApproved: 'Yes' }]
]);
add('Table Tennis', 'Balls', 'ttBalls', [
  ['Nittaku', 'Premium 3-Star 40+ Balls', 16, 'Pro', { starRating: '3-Star (Tournament)', diameter: '40+ mm (ABS seamed)', material: 'Made in Japan ABS', ittfApproved: 'Yes' }],
  ['Butterfly', 'R40+ 3-Star Match Balls', 14, 'Pro', { starRating: '3-Star (Tournament)', diameter: '40+ mm (ABS seamed)', material: 'Precision ABS plastic', ittfApproved: 'Yes' }],
  ['DHS', 'D40+ WTT 3-Star Balls', 11, 'Advanced', { starRating: '3-Star (Tournament)', diameter: '40+ mm (ABS seamed)', material: 'ABS Plastic', ittfApproved: 'Yes' }],
  ['Stiga', 'Perform 40+ 3-Star Balls', 10, 'Intermediate', { starRating: '3-Star (Tournament)', diameter: '40+ mm (ABS seamed)', material: 'ABS Plastic', ittfApproved: 'Yes' }],
  ['Joola', 'Flash 40+ Seamless Balls', 11, 'Beginner', { starRating: '3-Star (Tournament)', diameter: '40+ mm (ABS seamless)', material: 'Seamless Poly', ittfApproved: 'Yes' }],
  ['Donic', 'Avantgarde Club Training Balls', 18, 'Beginner', { starRating: '2-Star (Club match)', diameter: '40+ mm (ABS seamed)', material: 'Durable ABS', ittfApproved: 'No' }]
]);
add('Table Tennis', 'Tables & Nets', 'ttTable', [
  ['Butterfly', 'Centrefold 25 Rollaway Table', 1299, 'Pro', { equipmentType: 'Competition indoor table', topThickness: '25 mm Tournament MDF', material: 'Heavy gauge steel + Match top' }],
  ['Stiga', 'Advantage Pro Indoor Table', 799, 'Intermediate', { equipmentType: 'Club / Folding indoor table', topThickness: '19 mm Competition MDF', material: '1.5" apron steel chassis' }],
  ['Cornilleau', 'Performance 700 Outdoor', 1349, 'Pro', { equipmentType: 'Weatherproof outdoor table', topThickness: '8 mm MATTOP Resin laminate', material: 'Galvanized steel frame' }],
  ['Joola', 'Inside 15mm Club Table', 599, 'Beginner', { equipmentType: 'Club / Folding indoor table', topThickness: '15 mm MDF', material: 'Powder-coated steel' }]
]);
add('Table Tennis', 'Tables & Nets', 'netSingle', [
  ['Butterfly', 'Europa ITTF Tournament Net Set', 58, 'Pro', { equipmentType: 'ITTF net & post set', topThickness: 'Screw-clamp steel', material: 'Steel posts + Cotton-Nylon net' }],
  ['Stiga', 'Premium Clipper Clip-On Net Set', 28, 'Beginner', { equipmentType: 'Retractable practice net', topThickness: 'Spring clamp', material: 'Steel clamp + Cotton net' }]
]);
add('Table Tennis', 'Shoes', 'shoes', [
  ['Butterfly', 'Lezoline Rifones', 105, 'Pro', { courtType: 'Indoor non-marking gum rubber', material: 'Synthetic fiber & TPU reinforcement', cushioning: 'B-Absorber sponge' }],
  ['Mizuno', 'Wave Medal 7', 110, 'Pro', { courtType: 'Indoor non-marking gum rubber', material: 'Synthetic leather & air mesh', cushioning: 'Mizuno Wave + XG Rubber' }],
  ['Asics', 'Gel-Rocket 11 TT', 85, 'Intermediate', { courtType: 'Indoor non-marking gum rubber', material: 'Open breathable mesh', cushioning: 'Forefoot GEL' }],
  ['Joola', 'Flexpro Court Shoes', 75, 'Intermediate', { courtType: 'Multi-hall synthetic floor', material: 'Mesh + Microfiber suede', cushioning: 'EVA midsole' }],
  ['Stiga', 'Liner II Court Shoes', 62, 'Beginner', { courtType: 'Indoor non-marking gum rubber', material: 'Canvas & synthetic overlays', cushioning: 'Lightweight EVA' }]
]);
add('Table Tennis', 'Bags & Cases', 'bag', [
  ['Butterfly', 'Aluminum Double Bat Hard Case', 34, 'Pro', { caseType: 'Double bat hard case', capacity: '2 bats + balls', material: 'Brushed Aluminum + EVA foam' }],
  ['Stiga', 'Bat Wallet Single Case', 16, 'Beginner', { caseType: 'Single bat wallet', capacity: '1 bat', material: 'Padded Polyester' }],
  ['Joola', 'Vision Square Racket Case', 24, 'Intermediate', { caseType: 'Square racket case', capacity: '2 bats + balls', material: 'Nylon Oxford' }],
  ['Butterfly', 'Tour Pro Kit Backpack', 75, 'Advanced', { caseType: 'Team backpack / duffle', capacity: 'Tournament full kit', material: 'Ripstop Polyester' }]
]);
add('Table Tennis', 'Apparel', 'apparel', [
  ['Butterfly', 'Match Pro Team Jersey', 36, 'All levels', { apparelType: 'Match Jersey', material: 'Dimple Dry-Fit Polyester', gender: 'Unisex' }],
  ['Stiga', 'Tournament Polo Shirt', 38, 'All levels', { apparelType: 'Polo Shirt', material: 'Moisture-wicking micro-poly', gender: 'Men' }],
  ['Donic', 'Club Competition Tee', 30, 'All levels', { apparelType: 'Match Jersey', material: 'Breathable Drilite knit', gender: 'Unisex' }],
  ['Joola', 'Table Tennis Match Shorts', 28, 'All levels', { apparelType: 'Match Shorts', material: 'Lightweight Polyester', gender: 'Unisex' }]
]);
add('Table Tennis', 'Grips & Glue', 'accPack', [
  ['Butterfly', 'Free Chack II Water Glue 90ml', 22, 'Pro', { itemKind: 'VOC-free water glue', material: 'ITTF VOC-free natural latex' }],
  ['Donic', 'Vario Clean VOC-Free Glue 90ml', 18, 'Advanced', { itemKind: 'VOC-free water glue', material: 'Solvent-free water emulsion' }],
  ['Butterfly', 'Grip Tape Anti-Slip', 7, 'All levels', { itemKind: 'Handle grip tape', material: 'Soft-tacky Polyurethane' }],
  ['Tibhar', 'Rubber Protection Film Pair', 6, 'All levels', { itemKind: 'Protective rubber film', material: 'Non-adhesive Polymer sheet' }]
]);
add('Table Tennis', 'Accessories & Robots', 'accPack', [
  ['Joola', 'iPong V300 Training Robot', 295, 'Advanced', { accessoryType: 'Ball training robot', material: 'ABS chassis + remote oscillation' }],
  ['Butterfly', 'Amicus Ball Catch Net', 120, 'Advanced', { accessoryType: 'Catch net / Court barrier', material: 'Steel frame & Nylon collection net' }],
  ['Donic', 'Edge Tape Pro Roll 5m', 8, 'All levels', { accessoryType: 'Side edge tape', material: 'Woven shock-absorbing fabric' }],
  ['Butterfly', 'Rubber Cleaner Foam & Sponge', 15, 'All levels', { accessoryType: 'Rubber cleaner foam & sponge', material: 'Anti-static aqueous foam' }],
  ['Stiga', 'Telescopic Ball Pickup Net', 28, 'All levels', { accessoryType: 'Ball picker / Hopper', material: 'Aluminum pole & nylon bag' }]
]);

// ============ 6. SQUASH ============

add('Squash', 'Rackets', 'squashRacket', [
  ['Tecnifibre', 'Carboflex 125 X-Top', 189, 'Pro', { headShape: 'Teardrop', balance: 'Even', material: 'Graphite / X-Top Aramid', headSize: '500 cm²' }],
  ['Tecnifibre', 'Carboflex 130 Airshaft', 169, 'Advanced', { headShape: 'Teardrop', balance: 'Even', material: 'High Modulus Graphite', headSize: '500 cm²' }],
  ['Dunlop', 'Sonic Core Revelation Pro', 179, 'Pro', { headShape: 'Closed throat / Traditional', balance: 'Head heavy', material: 'Sonic Core Infinergy', headSize: '490 cm²' }],
  ['Dunlop', 'Hyperion TI Beginner', 59, 'Beginner', { headShape: 'Teardrop', balance: 'Head light', material: 'Titanium Alloy Graphite', headSize: '500 cm²' }],
  ['Head', 'Speed 120 Slimbody', 165, 'Pro', { headShape: 'Teardrop', balance: 'Head heavy', material: 'Auxetic Graphene', headSize: '500 cm²' }]
]);
add('Squash', 'Squash balls', 'squashBalls', [
  ['Dunlop', 'Pro Double Yellow Dot', 14, 'Pro', { dotSpeed: 'Double yellow dot (Pro)', wsfApproved: 'Yes' }],
  ['Dunlop', 'Competition Single Yellow', 13, 'Intermediate', { dotSpeed: 'Single yellow dot (Club)', wsfApproved: 'Yes' }],
  ['Dunlop', 'Progress Red Dot Balls', 12, 'Beginner', { dotSpeed: 'Red dot (Progression)', wsfApproved: 'Yes' }]
]);
add('Squash', 'Shoes', 'shoes', [
  ['Asics', 'Blast FF 3', 135, 'Pro', { courtType: 'Indoor non-marking gum rubber', cushioning: 'FLYTEFOAM + TURNTRUSS' }],
  ['Asics', 'Gel-Blade 8', 110, 'Intermediate', { courtType: 'Indoor non-marking gum rubber', cushioning: 'GEL + TPU TRUSSTIC' }],
  ['Salming', 'Kobra 3 Squash', 140, 'Advanced', { courtType: 'Indoor non-marking gum rubber', cushioning: 'Recoil ERF + SoftFOAM' }]
]);
add('Squash', 'Grips', 'gripPack', [
  ['Karakal', 'PU Super Grip Duo', 12, 'All levels', { gripType: 'Replacement grip', feel: 'Tacky' }],
  ['Tecnifibre', 'Squash Dry Grip', 10, 'All levels', { gripType: 'Replacement grip', feel: 'Dry' }]
]);
add('Squash', 'Strings', 'tennisStrings', [
  ['Tecnifibre', '305 Green 1.20mm', 15, 'Pro', { material: 'Multifilament', recommendedTension: '24–28 lbs' }],
  ['Ashaway', 'SuperNick XL Titanium', 14, 'Advanced', { material: 'Multifilament', recommendedTension: '25–29 lbs' }]
]);
add('Squash', 'Bags', 'bag', [
  ['Tecnifibre', 'Tour Endurance 9R Bag', 95, 'Pro', { bagType: 'Kit bag', capacity: '9-racket' }],
  ['Dunlop', 'FX Performance 6-Racket Bag', 79, 'Intermediate', { bagType: 'Kit bag', capacity: '6-racket' }]
]);
add('Squash', 'Protective eyewear', 'accPack', [
  ['Dunlop', 'I-Armor Protective Eyewear', 34, 'All levels', { lensType: 'Clear anti-fog', certification: 'WSF / ASTM F803' }],
  ['Tecnifibre', 'Absolute Squash Eyewear', 32, 'All levels', { lensType: 'Clear anti-fog', certification: 'WSF / ASTM F803' }]
]);
add('Squash', 'Apparel', 'apparel', [
  ['Tecnifibre', 'Team Cotton Stretch Tee', 32, 'All levels', { apparelType: 'Performance Tee', gender: 'Unisex' }],
  ['Head', 'Club Performance Shorts', 36, 'All levels', { apparelType: 'Shorts', gender: 'Men' }]
]);

// ============ 7. TENNIS ============

add('Tennis', 'Rackets', 'tennisRacket', [
  ['Wilson', 'Blade 98 16x19 v9', 269, 'Pro', { headSize: '98 sq in', stringPattern: '16x19', material: 'Braided Graphite + Basalt' }],
  ['Wilson', 'Clash 100 v2', 249, 'Intermediate', { headSize: '100 sq in', stringPattern: '16x19', material: 'FORTYFIVE Carbon' }],
  ['Babolat', 'Pure Aero', 259, 'Pro', { headSize: '100 sq in', stringPattern: '16x19', material: 'NF2-Tech Flax Carbon' }],
  ['Babolat', 'Pure Drive', 249, 'Advanced', { headSize: '100 sq in', stringPattern: '16x19', material: 'HTR System Graphite' }],
  ['Head', 'Speed MP 2024', 259, 'Advanced', { headSize: '100 sq in', stringPattern: '16x19', material: 'Auxetic 2.0 Graphite' }],
  ['Yonex', 'EZONE 100', 259, 'Intermediate', { headSize: '100 sq in', stringPattern: '16x19', material: '2G-Namd Speed Graphite' }]
]);
add('Tennis', 'Tennis balls', 'tennisBalls', [
  ['Wilson', 'US Open Extra Duty', 6, 'Pro', { feltType: 'Extra Duty (Hard court)', itfApproved: 'Yes' }],
  ['Penn', 'Championship Extra Duty', 5, 'All levels', { feltType: 'Extra Duty (Hard court)', itfApproved: 'Yes' }],
  ['Babolat', 'Gold All-Court Balls', 6, 'Intermediate', { feltType: 'Regular Duty (Clay/Indoor)', itfApproved: 'Yes' }]
]);
add('Tennis', 'Shoes', 'shoes', [
  ['Asics', 'Gel-Resolution 9', 150, 'Pro', { courtType: 'Hard / All-court', cushioning: 'DYNAWALL + Forefoot GEL' }],
  ['Nike', 'Vapor Pro 2', 130, 'Advanced', { courtType: 'Hard / All-court', cushioning: 'Forefoot Zoom Air' }],
  ['Barricade', 'Adidas Barricade 13', 150, 'Pro', { courtType: 'Hard / All-court', cushioning: 'REPETITOR midsole + Torsion' }],
  ['Babolat', 'Jet Tere All-Court', 110, 'Beginner', { courtType: 'Hard / All-court', cushioning: 'KPRS-X heel cushion' }]
]);
add('Tennis', 'Strings', 'tennisStrings', [
  ['Luxilon', 'ALU Power 125', 22, 'Pro', { material: 'Co-polyester', feel: 'Control' }],
  ['Babolat', 'RPM Blast 125', 21, 'Pro', { material: 'Co-polyester', feel: 'Spin' }],
  ['Wilson', 'NXT Comfort 16', 19, 'Intermediate', { material: 'Multifilament', feel: 'Comfort / Power' }]
]);
add('Tennis', 'Grips', 'gripPack', [
  ['Wilson', 'Pro Overgrip 3-Pack', 7, 'All levels', { gripType: 'Overgrip', feel: 'Tacky' }],
  ['Tourna', 'Original Dry Grip 3-Pack', 7, 'All levels', { gripType: 'Overgrip', feel: 'Dry absorb' }]
]);
add('Tennis', 'Bags', 'bag', [
  ['Wilson', 'Super Tour 9-Pack Bag', 129, 'Pro', { bagType: 'Racket bag', capacity: '9-12 pack' }],
  ['Babolat', 'Pure Aero 6-Pack Bag', 105, 'Intermediate', { bagType: 'Racket bag', capacity: '6-pack' }]
]);
add('Tennis', 'Apparel', 'apparel', [
  ['Nike', 'Court Dri-FIT Advantage Polo', 65, 'All levels', { apparelType: 'Polo / Crew', gender: 'Men' }],
  ['Nike', 'Court Victory 7" Shorts', 55, 'All levels', { apparelType: 'Shorts', gender: 'Men' }]
]);
add('Tennis', 'Accessories', 'accPack', [
  ['Wilson', 'Pro Feel Vibration Dampener', 6, 'All levels', { accessoryType: 'Vibration dampener' }],
  ['Tourna', 'Ballport 80-Ball Hopper', 42, 'All levels', { accessoryType: 'Ball hopper / Basket' }]
]);

// ============ 8. CRICKET ============

add('Cricket', 'Cricket bats', 'cricketBat', [
  ['SG', 'Sunny Tonny Grade 1 English Willow', 320, 'Pro', { willow: 'English Willow', profile: 'Mid', handleType: 'Short handle (SH)' }],
  ['SS', 'Master 5000 English Willow', 240, 'Advanced', { willow: 'English Willow', profile: 'Mid-to-low', handleType: 'Short handle (SH)' }],
  ['MRF', 'Genius Grand Edition English Willow', 280, 'Pro', { willow: 'English Willow', profile: 'Low', handleType: 'Short handle (SH)' }],
  ['Gray-Nicolls', 'Classic Kashmir Willow', 85, 'Beginner', { willow: 'Kashmir Willow', profile: 'Mid', handleType: 'Short handle (SH)' }]
]);
add('Cricket', 'Cricket balls', 'cricketBalls', [
  ['SG', 'Test Red Leather Ball', 24, 'Pro', { ballType: '4-piece leather test/match', material: 'Alum-tanned Portuguese cork leather' }],
  ['Kookaburra', 'Turf White Match Ball', 32, 'Pro', { ballType: '4-piece leather test/match', material: 'English hide 4-piece' }],
  ['SG', 'Club 2-Piece Leather Ball', 14, 'Intermediate', { ballType: '2-piece leather club', material: 'Tanned hide' }]
]);
add('Cricket', 'Protective gear', 'gearSizes', [
  ['SG', 'Test White Batting Gloves', 48, 'Pro', { gearType: 'Batting gloves', orientation: 'Right-hand' }],
  ['SS', 'Superlite Batting Pads', 78, 'Advanced', { gearType: 'Batting pads', orientation: 'Right-hand' }],
  ['Masuri', 'E Line Titanium Helmet', 135, 'Pro', { gearType: 'Helmet', orientation: 'Ambidextrous' }],
  ['Gray-Nicolls', 'Pro Wicketkeeping Gloves', 65, 'Advanced', { gearType: 'Wicketkeeping gloves', orientation: 'Ambidextrous' }]
]);
add('Cricket', 'Shoes & Spikes', 'shoes', [
  ['Asics', 'Gel-Peake 2 Turf', 98, 'Intermediate', { soleType: 'Rubber turf / All-rounder', material: 'Synthetic leather & rearfoot GEL' }],
  ['Adidas', 'Howzat Full Spike', 120, 'Pro', { soleType: 'Full metal spikes', material: 'Breathable ripstop mesh + adiPRENE' }]
]);
add('Cricket', 'Kit bags', 'bag', [
  ['SG', 'KLR Edition Wheelie Bag', 95, 'Pro', { bagType: 'Wheelie kit bag', capacity: 'Full kit (2+ bats)' }],
  ['SS', 'Super Duffle Kit Bag', 68, 'Intermediate', { bagType: 'Duffle kit bag', capacity: 'Full kit (2+ bats)' }]
]);
add('Cricket', 'Apparel', 'apparel', [
  ['Adidas', 'Club Whites Playing Shirt', 38, 'All levels', { apparelType: 'Whites shirt', gender: 'Men' }],
  ['SG', 'Match Whites Trouser', 35, 'All levels', { apparelType: 'Whites trouser', gender: 'Men' }]
]);
add('Cricket', 'Accessories', 'accPack', [
  ['SG', 'Chevron Bat Grip Pack', 8, 'All levels', { accessoryType: 'Bat grip & cone' }],
  ['Gray-Nicolls', 'Wooden Knocking Mallet', 18, 'All levels', { accessoryType: 'Knocking mallet' }],
  ['SG', 'Spring Return Wooden Stumps', 36, 'All levels', { accessoryType: 'Spring stumps & bails' }]
]);

// ============ 9. FOOTBALL ============

add('Football', 'Footballs', 'footballSizes', [
  ['Adidas', 'UCL Pro Match Ball', 145, 'Pro', { grade: 'FIFA Quality Pro match ball', construction: 'Thermally bonded seamless' }],
  ['Nike', 'Flight Official Match Ball', 140, 'Pro', { grade: 'FIFA Quality Pro match ball', construction: 'Thermally bonded seamless' }],
  ['Puma', 'Orbita 3 TB Club Match', 45, 'Intermediate', { grade: 'Club / Match replica', construction: 'Hybrid seamless' }],
  ['Nivia', 'Shining Star Training Ball', 22, 'Beginner', { grade: 'Training ball', construction: 'Machine-stitched TPU' }]
]);
add('Football', 'Boots', 'shoes', [
  ['Nike', 'Mercurial Vapor 15 Pro FG', 145, 'Pro', { surface: 'FG (Firm Ground)', material: 'Vaporposite+ knit & Zoom Air' }],
  ['Adidas', 'Predator League FG', 110, 'Advanced', { surface: 'FG (Firm Ground)', material: 'Hybridfeel + Strikescale fins' }],
  ['Puma', 'Future 7 Match TF', 95, 'Intermediate', { surface: 'TF (Turf)', material: 'FUZIONFIT adaptive mesh' }],
  ['Nike', 'Tiempo Legend 10 Club IC', 72, 'Beginner', { surface: 'IC (Indoor Futsal)', material: 'FlyTouch synthetic leather' }]
]);
add('Football', 'Shin guards & Goalkeeper', 'gearSizes', [
  ['Nike', 'Mercurial Lite Shin Guards', 28, 'Advanced', { gearType: 'Slip-in shin guards', latexCut: 'Carbon / EVA shield' }],
  ['Adidas', 'Predator Training GK Gloves', 38, 'Intermediate', { gearType: 'Goalkeeper gloves', latexCut: 'Flat / Roll finger' }],
  ['Reusch', 'Attrakt Freegel Gold GK Gloves', 95, 'Pro', { gearType: 'Goalkeeper gloves', latexCut: 'Negative cut latex' }]
]);
add('Football', 'Training equipment', 'accPack', [
  ['SKLZ', '50-Pack Space Marker Cones', 24, 'All levels', { trainingType: 'Marker cones set' }],
  ['Mitre', 'Mesh Team Training Bibs (10 Pack)', 35, 'All levels', { trainingType: 'Training bibs pack' }],
  ['Nike', 'Essential Ball Pump & Needles', 14, 'All levels', { trainingType: 'Whistle & pump' }]
]);
add('Football', 'Bags', 'bag', [
  ['Adidas', 'Tiro League Boot Bag', 24, 'All levels', { bagType: 'Boot bag' }],
  ['Nike', 'Academy Team Backpack', 48, 'All levels', { bagType: 'Club backpack / Holdall' }]
]);
add('Football', 'Apparel', 'apparel', [
  ['Nike', 'Dri-FIT Park VII Match Jersey', 28, 'All levels', { apparelType: 'Match Jersey', gender: 'Unisex' }],
  ['Adidas', 'Tiro 24 Training Shorts', 30, 'All levels', { apparelType: 'Football Shorts', gender: 'Men' }],
  ['Nike', 'Classic II Team Match Socks', 14, 'All levels', { apparelType: 'Over-the-knee Socks', gender: 'Unisex' }]
]);

// ============ 10. VOLLEYBALL ============

add('Volleyball', 'Volleyballs', 'volleyballSize', [
  ['Mikasa', 'V200W FIVB Official Match Ball', 95, 'Pro', { surface: 'Indoor FIVB match', material: 'Microfiber dimpled PU leather' }],
  ['Molten', 'V5M5000 Flistatec Match Ball', 85, 'Pro', { surface: 'Indoor FIVB match', material: 'Microfiber dimpled PU leather' }],
  ['Mikasa', 'V330W Club Indoor Ball', 48, 'Intermediate', { surface: 'Indoor club / training', material: 'Soft-touch composite' }],
  ['Wilson', 'OPTX AVP Tour Beach Ball', 75, 'Pro', { surface: 'Beach volleyball', material: 'Stitched synthetic leather' }]
]);
add('Volleyball', 'Shoes', 'shoes', [
  ['Asics', 'Sky Elite FF 2', 145, 'Pro', { courtType: 'Indoor wooden / Taraflex', cushioning: 'TWISTRUSS + FLYTEFOAM Propel' }],
  ['Mizuno', 'Wave Lightning Z8', 145, 'Pro', { courtType: 'Indoor wooden / Taraflex', cushioning: 'Mizuno Enerzy Next' }],
  ['Asics', 'Upcourt 5 Indoor', 72, 'Beginner', { courtType: 'Multi-indoor court', cushioning: 'Supportive mesh & EVA' }]
]);
add('Volleyball', 'Knee pads & Braces', 'gearSizes', [
  ['Mizuno', 'T10 Plus Kneepads', 28, 'All levels', { gearType: 'Knee pads (pair)' }],
  ['Asics', 'Gel Conform Kneepads', 32, 'Intermediate', { gearType: 'Knee pads (pair)' }],
  ['McDavid', 'Forearm Passing Sleeves', 24, 'All levels', { gearType: 'Forearm passing sleeves' }]
]);
add('Volleyball', 'Nets & Training', 'netSingle', [
  ['Mikasa', 'Tournament Steel Cable Net', 120, 'Pro', { equipmentType: 'FIVB competition net' }],
  ['Wilson', 'AVP Portable Grass & Beach Set', 145, 'Intermediate', { equipmentType: 'Beach boundary & net set' }]
]);
add('Volleyball', 'Apparel', 'apparel', [
  ['Mizuno', 'Vortex V2 Spandex 4" Shorts', 30, 'All levels', { apparelType: 'Spandex / Court Shorts', gender: 'Women' }],
  ['Asics', 'Team Performance Volley Jersey', 34, 'All levels', { apparelType: 'Match Jersey', gender: 'Unisex' }]
]);
add('Volleyball', 'Bags', 'bag', [
  ['Mikasa', '6-Ball Tube Bag with Strap', 38, 'All levels', { bagType: '6-ball tube carrier' }]
]);

// ============ 11. SWIMMING ============

add('Swimming', 'Goggles', 'swimGoggles', [
  ['Speedo', 'Fastskin Pure Focus Mirror', 75, 'Pro', { usage: 'Racing low-profile', lensTint: 'Mirrored' }],
  ['Speedo', 'Vanquisher 2.0 Mirrored', 26, 'Intermediate', { usage: 'Lap training / Anti-fog', lensTint: 'Mirrored' }],
  ['Arena', 'Cobra Ultra Swipe Mirror', 72, 'Pro', { usage: 'Racing low-profile', lensTint: 'Mirrored' }],
  ['TYR', 'Special Ops 2.0 Polarized', 36, 'Advanced', { usage: 'Open water wide-vision', lensTint: 'Smoke / UV' }]
]);
add('Swimming', 'Swimwear', 'apparel', [
  ['Speedo', 'Endurance+ Pro Jammer', 48, 'All levels', { style: 'Racing jammer', fabric: '100% Chlorine-resistant PBT', gender: 'Men' }],
  ['Arena', 'One Biglogo One-Piece Suit', 68, 'Intermediate', { style: 'One-piece training swimsuit', fabric: '100% Chlorine-resistant PBT', gender: 'Women' }],
  ['TYR', 'Durafast Elite Swim Brief', 42, 'Advanced', { style: 'Brief', fabric: '100% Chlorine-resistant PBT', gender: 'Men' }]
]);
add('Swimming', 'Swim caps', 'swimCap', [
  ['Speedo', 'Elastomeric Long-Hair Silicone Cap', 18, 'All levels', { material: 'Long-hair silicone' }],
  ['Arena', '3D Ultra Molded Racing Cap', 28, 'Pro', { material: 'Molded dome racing silicone' }],
  ['TYR', 'Classic Silicone Swim Cap', 14, 'Beginner', { material: '100% Silicone' }]
]);
add('Swimming', 'Training equipment', 'gearSizes', [
  ['Arena', 'Powerfin Pro Swim Fins', 65, 'Pro', { equipmentType: 'Short-blade swim fins' }],
  ['Speedo', 'Team Pull Buoy EVA', 22, 'All levels', { equipmentType: 'Pull buoy' }],
  ['Speedo', 'Team Kickboard', 24, 'Beginner', { equipmentType: 'Kickboard' }],
  ['Finis', 'Agility Floating Hand Paddles', 28, 'Intermediate', { equipmentType: 'Hand paddles' }]
]);
add('Swimming', 'Bags & Towels', 'bag', [
  ['Speedo', 'Deluxe Ventilated Mesh Bag', 22, 'All levels', { itemType: 'Mesh gear bag' }],
  ['Arena', 'Spiky III Backpack 45L', 75, 'Advanced', { itemType: 'Waterproof team backpack' }],
  ['Speedo', 'Sports Chamois Quick-Dry Towel', 18, 'All levels', { itemType: 'Quick-dry chamois / Microfiber towel' }]
]);
add('Swimming', 'Accessories', 'accPack', [
  ['Speedo', 'Biofuse Earplugs & Nose Clip Set', 14, 'All levels', { accessoryType: 'Earplugs & nose clip' }],
  ['Arena', 'Anti-Fog Spray 35ml', 12, 'All levels', { accessoryType: 'Anti-fog lens spray' }]
]);

// ============ 12. CYCLING ============

add('Cycling', 'Helmets', 'helmets', [
  ['Giro', 'Synthe II MIPS Road Helmet', 195, 'Pro', { discipline: 'Road aero', safetyTech: 'MIPS / Rotational protection' }],
  ['Specialized', 'Align II MIPS Helmet', 58, 'Beginner', { discipline: 'Urban / Commuter', safetyTech: 'MIPS / Rotational protection' }],
  ['POC', 'Tectal Race SPIN / MIPS', 210, 'Pro', { discipline: 'MTB trail', safetyTech: 'MIPS / Rotational protection' }]
]);
add('Cycling', 'Cycling shoes', 'shoes', [
  ['Shimano', 'RC3 Road BOA Shoes', 125, 'Intermediate', { cleatSystem: '3-bolt SPD-SL (Road)', closure: 'BOA + Velcro' }],
  ['Specialized', 'Torch 1.0 Road Shoes', 110, 'Beginner', { cleatSystem: '3-bolt SPD-SL (Road)', closure: 'BOA + Velcro' }],
  ['Giro', 'Rumble VR Trail SPD Shoes', 95, 'Intermediate', { cleatSystem: '2-bolt SPD (MTB / Gravel / Spin)', closure: 'Laces / Ratchet' }]
]);
add('Cycling', 'Apparel', 'apparel', [
  ['Castelli', 'Competizione 2 Jersey', 95, 'Advanced', { apparelType: 'Short-sleeve jersey', gender: 'Men' }],
  ['Rapha', 'Core Padded Bib Shorts', 135, 'Pro', { apparelType: 'Padded bib shorts', gender: 'Men' }],
  ['Pearl Izumi', 'Quest Barrier Wind Vest', 75, 'Intermediate', { apparelType: 'Wind vest / Gilet', gender: 'Unisex' }]
]);
add('Cycling', 'Gloves & Eyewear', 'gearSizes', [
  ['Giro', 'Bravo II Gel Fingerless Gloves', 28, 'All levels', { itemType: 'Half-finger padded gloves' }],
  ['Oakley', 'Sutro Lite Prizm Road Eyewear', 185, 'Pro', { itemType: 'Performance wrap sunglasses' }]
]);
add('Cycling', 'Lights & Locks', 'cyclingPack', [
  ['Cateye', 'AMPP 800 USB Front Light', 62, 'Intermediate', { itemType: 'USB rechargeable front light', lumens: '800 lm' }],
  ['Garmin', 'Varia RTL515 Rear Radar Light', 199, 'Pro', { itemType: 'Rear radar / Tail light', lumens: '65 lm + Radar' }],
  ['Kryptonite', 'Evolution Mini-7 U-Lock', 82, 'All levels', { itemType: 'Hardened U-lock / Folding lock', lumens: 'Sold Secure Gold' }]
]);
add('Cycling', 'Bottles & Repair', 'cyclingPack', [
  ['Specialized', 'Purist 22oz Water Bottle & Cage', 22, 'All levels', { itemType: 'Water bottle & cage' }],
  ['Topeak', 'JoeBlow Sport III Floor Pump', 55, 'All levels', { itemType: 'Floor track pump' }],
  ['Crankbrothers', 'M19 Multi-Tool', 34, 'All levels', { itemType: 'Multi-tool & tire levers' }],
  ['Muc-Off', 'Dry Ceramic Chain Lube 120ml', 18, 'All levels', { itemType: 'Chain lube & degreaser' }]
]);
add('Cycling', 'Bags & Storage', 'bag', [
  ['Topeak', 'Aero Wedge Pack Saddle Bag', 28, 'All levels', { bagType: 'Saddle tool bag' }],
  ['CamelBak', 'M.U.L.E. 12 Hydration Pack', 135, 'Advanced', { bagType: 'Hydration backpack' }]
]);

export const MASTER_CATALOG = items.map((i) => ({
  ...i,
  key: `${i.sport}|${i.brand}|${i.name}`.toLowerCase()
}));
