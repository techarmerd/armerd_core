// Armerd Master Equipment Catalogue — Focused strictly on Badminton & Pickleball.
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

const listOf = (key, values, extra = {}) => values.map((v) => ({ options: { [key]: v, ...extra } }));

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
  stringReel: [
    { options: { gauge: '0.66 mm', pack: '200m reel', colour: 'White' } }
  ],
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
  accPack: [{ options: { pack: 'Single', colour: 'Black', size: 'One size' } }]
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
      allowStringing: sport === 'Badminton' && category === 'Rackets'
    });
  }
};

// ============ BADMINTON ============

// 1. Rackets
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

// 2. Shuttlecocks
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

// 3. Shoes (Badminton)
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

// 4. Grips (Badminton)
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

// 5. Strings (Badminton)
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

// 6. Bags (Badminton)
add('Badminton', 'Bags', 'bag', [
  ['Yonex', 'Pro Racquet Bag 9-Pack', 115, 'Pro', { bagType: 'Kit bag', capacity: '9-racket', thermalCompartment: 'Yes', material: 'Polyester + PU' }],
  ['Yonex', 'Team Racquet Bag 6-Pack', 70, 'Intermediate', { bagType: 'Kit bag', capacity: '6-racket', thermalCompartment: 'Yes', material: 'Polyester' }],
  ['Yonex', 'Active Backpack', 45, 'All levels', { bagType: 'Backpack', capacity: '2-racket', thermalCompartment: 'No', material: 'Polyester' }],
  ['Victor', 'BR9213 Tournament Bag', 80, 'Advanced', { bagType: 'Kit bag', capacity: '6-racket', thermalCompartment: 'Yes', material: 'Polyester + PVC' }],
  ['Li-Ning', 'ABJT Kit Bag', 60, 'Intermediate', { bagType: 'Kit bag', capacity: '6-racket', thermalCompartment: 'No', material: 'Polyester' }]
]);

// 7. Apparel (Badminton)
add('Badminton', 'Apparel', 'apparel', [
  ['Yonex', 'Pro Tournament Crew Tee', 35, 'All levels', { apparelType: 'Jersey / Tee', material: 'VeryCool Dry Polyester', gender: 'Unisex' }],
  ['Li-Ning', 'Match Day Jersey', 28, 'All levels', { apparelType: 'Jersey / Tee', material: 'AT Dry Polyester', gender: 'Men' }],
  ['Victor', 'Tournament Polo', 34, 'All levels', { apparelType: 'Jersey / Tee', material: 'Moisture-wicking knit', gender: 'Unisex' }],
  ['Yonex', 'Court Performance Shorts', 30, 'All levels', { apparelType: 'Shorts', material: 'Stretch Polyester', gender: 'Men' }],
  ['Yonex', 'Court Skort', 36, 'All levels', { apparelType: 'Skort', material: 'Stretch Poly-Spandex', gender: 'Women' }],
  ['Yonex', '3D Ergo Crew Socks', 12, 'All levels', { apparelType: 'Socks', material: 'Cotton / Nylon / Spandex', gender: 'Unisex' }]
]);

// 8. Nets (Badminton)
add('Badminton', 'Nets', 'netSingle', [
  ['Yonex', 'AC152 Tournament Badminton Net', 75, 'Pro', { netType: 'Tournament', dimensions: '6.02 m × 0.76 m', material: 'Braided Nylon with steel cable' }],
  ['Cosco', 'Club Nylon Badminton Net', 24, 'Beginner', { netType: 'Practice', dimensions: '6.1 m × 0.76 m', material: 'Twisted Nylon' }],
  ['Decathlon', 'Perfly Easy Net 3m', 42, 'Beginner', { netType: 'Portable', dimensions: '3.0 m × 1.55 m', material: 'Steel poles + PE mesh' }]
]);

// 9. Accessories (Badminton)
add('Badminton', 'Accessories', 'accPack', [
  ['Yonex', 'AC489 Wide Wristband', 8, 'All levels', { accessoryType: 'Wristband', material: 'Cotton / Nylon blend' }],
  ['Yonex', 'AC1056 Microfiber Sports Towel', 14, 'All levels', { accessoryType: 'Sports towel', material: '100% Cotton' }],
  ['Yonex', 'AC416 Replacement Grommet Set', 10, 'All levels', { accessoryType: 'Grommets', material: 'Nylon' }],
  ['Yonex', 'Logo Stencil Card & Ink', 12, 'All levels', { accessoryType: 'Stencil', material: 'Composite / Water-based ink' }]
]);

// ============ PICKLEBALL ============

// 1. Paddles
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

// 2. Pickleballs
add('Pickleball', 'Pickleballs', 'pickleballs', [
  ['Franklin', 'X-40 Outdoor Balls', 14, 'All levels', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Rotational molded PE', usapApproved: 'Yes' }],
  ['Selkirk', 'Pro S1 Outdoor Balls', 18, 'Pro', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Aerodynamic PE', usapApproved: 'Yes' }],
  ['Dura', 'Fast 40 Tournament Balls', 16, 'Pro', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Seamless molded PE', usapApproved: 'Yes' }],
  ['Onix', 'Fuse G2 Outdoor Balls', 14, 'Intermediate', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Welded PE', usapApproved: 'Yes' }],
  ['Penn', '40 Outdoor Balls', 13, 'Beginner', { playEnvironment: 'Outdoor', holes: '40-hole', material: 'Soft PE blend', usapApproved: 'Yes' }],
  ['Franklin', 'X-26 Indoor Balls', 13, 'All levels', { playEnvironment: 'Indoor', holes: '26-hole', material: 'EVA / PE blend', usapApproved: 'Yes' }],
  ['Gamma', 'Photon Indoor Balls', 14, 'Intermediate', { playEnvironment: 'Indoor', holes: '26-hole', material: '2-piece balanced PE', usapApproved: 'Yes' }]
]);

// 3. Shoes (Pickleball)
add('Pickleball', 'Shoes', 'shoes', [
  ['Asics', 'Gel-Renma', 105, 'Intermediate', { courtType: 'Hard outdoor / All-court', material: 'Synthetic leather & mesh', cushioning: 'GEL + Flex grooves' }],
  ['Asics', 'Gel-Resolution 9 Court', 145, 'Pro', { courtType: 'Hard outdoor / All-court', material: 'DYNAWALL & FLEXION FIT', cushioning: 'AHARPLUS outsole + GEL' }],
  ['Skechers', 'Viper Court Pro', 105, 'Advanced', { courtType: 'Hard outdoor / All-court', material: 'Breathable mesh & synthetic overlay', cushioning: 'Arch Fit + Goodyear Gold rubber' }],
  ['K-Swiss', 'Express Light Pickleball', 95, 'Beginner', { courtType: 'Hard outdoor / All-court', material: 'DuraWrap textile', cushioning: 'K-EVA midsole' }],
  ['Babolat', 'Jet Mach Pickleball', 135, 'Advanced', { courtType: 'Hard outdoor / All-court', material: 'Matryx Evo weave', cushioning: 'Michelin rubber + KPRS-X' }],
  ['Wilson', 'Rush Pro Ace Pickleball', 115, 'Intermediate', { courtType: 'Hard outdoor / All-court', material: 'Wide toe box mesh', cushioning: '4D Support Chassis' }]
]);

// 4. Grips (Pickleball)
add('Pickleball', 'Grips', 'gripPack', [
  ['Joola', 'Feel-Tec Pure Overgrip', 9, 'All levels', { gripType: 'Overgrip', feel: 'Tacky', material: 'PU Elastomer' }],
  ['Selkirk', 'Geo Grip Overgrip', 10, 'All levels', { gripType: 'Overgrip', feel: 'Dry', material: 'Micro-perforated PU' }],
  ['Gamma', 'Supreme Overgrip', 8, 'All levels', { gripType: 'Overgrip', feel: 'Tacky', material: 'Polyurethane' }],
  ['Hesacore', 'Carbon Hex Ergonomic Grip', 24, 'Advanced', { gripType: 'Hex / Contour', feel: 'Cushioned', material: 'Silicone honeycomb' }]
]);

// 5. Bags (Pickleball)
add('Pickleball', 'Bags', 'bag', [
  ['Joola', 'Tour Elite Pro Bag', 95, 'Pro', { bagType: 'Tour duffel', capacity: '6+ paddles', material: 'Heavy-duty Polyester' }],
  ['Selkirk', 'Core Line Team Backpack', 80, 'Intermediate', { bagType: 'Backpack', capacity: '3-4 paddles', material: 'Polyurethane + Ripstop' }],
  ['Franklin', 'Pickleball Sling Bag', 42, 'All levels', { bagType: 'Paddle sling', capacity: '1-2 paddles', material: 'Ripstop nylon' }],
  ['CRBN', 'Neoprene Paddle Cover', 18, 'All levels', { bagType: 'Paddle cover', capacity: '1-2 paddles', material: 'Neoprene' }]
]);

// 6. Nets (Pickleball)
add('Pickleball', 'Nets', 'netSingle', [
  ['Selkirk', 'Pro Tournament Portable Net', 185, 'Pro', { netType: 'Tournament', dimensions: '22 ft × 36 in', material: 'Powder-coated steel frame & knotless nylon net' }],
  ['Franklin', 'Regulation Pickleball Net System', 135, 'Intermediate', { netType: 'Regulation USAP', dimensions: '22 ft × 36 in', material: 'Heavy-duty steel poles & PE net' }],
  ['Joola', 'Half-Court Practice Net 10ft', 75, 'Beginner', { netType: 'Portable half-court', dimensions: '10 ft × 36 in', material: 'Steel tube frame & polyester mesh' }]
]);

// 7. Apparel (Pickleball)
add('Pickleball', 'Apparel', 'apparel', [
  ['Joola', 'Match Performance Tee', 32, 'All levels', { apparelType: 'Tee / Polo', material: 'Quick-dry polyester', gender: 'Unisex' }],
  ['Selkirk', 'Pro Line Court Polo', 48, 'All levels', { apparelType: 'Tee / Polo', material: 'Stretch moisture-wicking knit', gender: 'Men' }],
  ['Nike', 'Court Victory Skort', 48, 'All levels', { apparelType: 'Skort', material: 'Dri-FIT Poly-Spandex', gender: 'Women' }],
  ['Joola', 'Court Performance Shorts', 34, 'All levels', { apparelType: 'Shorts', material: 'Lightweight stretch woven', gender: 'Unisex' }]
]);

// 8. Accessories (Pickleball)
add('Pickleball', 'Accessories', 'accPack', [
  ['Selkirk', 'Protective Edge Guard Tape', 9, 'All levels', { accessoryType: 'Edge guard tape', material: 'Clear / Black TPU' }],
  ['CRBN', 'Paddle Face Cleaner Eraser', 14, 'All levels', { accessoryType: 'Paddle eraser', material: 'Natural soft rubber' }],
  ['Joola', 'Tungsten Weight Strips', 16, 'Pro', { accessoryType: 'Lead weight tape', material: 'Non-toxic weighted silicone' }],
  ['Franklin', 'Pickleball Retrieval Tube', 22, 'All levels', { accessoryType: 'Ball pickup tube', material: 'Lightweight acrylic' }]
]);

export const MASTER_CATALOG = items.map((i) => ({
  ...i,
  key: `${i.sport}|${i.brand}|${i.name}`.toLowerCase()
}));
