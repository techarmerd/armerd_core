// Armerd master catalogue: standard items for every sport, so clubs pick items instead of typing
// them in. Rows are [brand, name, suggested price in dollars, level?]. Levels default to "All levels".
// Variant presets give each item its usual sizes / weights / grips.
const opts = (key, values) => values.map((v) => ({ options: { [key]: v } }));
const PRESETS = {
  none: [{ options: {} }],
  tennisGrip: opts('grip', ['L2', 'L3', 'L4']),
  juniorTennis: opts('size', ['21"', '23"', '25"', '26"']),
  badmintonWt: opts('weight', ['3U', '4U', '5U']),
  padelWt: opts('weight', ['355 g', '365 g']),
  paddleWt: opts('weight', ['7.8 oz', '8.2 oz']),
  shoes: opts('size', ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12']),
  apparel: opts('size', ['S', 'M', 'L', 'XL']),
  small3: opts('size', ['S', 'M', 'L']),
  tennisBalls: opts('pack', ['Can of 3', 'Case of 24']),
  tube12: opts('pack', ['Tube of 12', 'Tube of 6']),
  pack3: opts('pack', ['3-pack', '12-pack']),
  singleBall: opts('pack', ['Single ball']),
  box6: opts('pack', ['Box of 6']),
  gauge: opts('gauge', ['1.20 mm', '1.25 mm', '1.30 mm']),
  footballSize: opts('size', ['Size 4', 'Size 5']),
  bbSize: opts('size', ['Size 5', 'Size 6', 'Size 7']),
  officialBall: opts('size', ['Official']),
  batSize: opts('size', ['Short handle', 'Long handle']),
  batJunior: opts('size', ['Size 3', 'Size 4', 'Size 5', 'Size 6']),
  ttHandle: opts('handle', ['Flared', 'Straight', 'Anatomic']),
  rubberColour: opts('colour', ['Red', 'Black'])
};

const items = [];
const RACQUET = new Set(['Tennis racquet', 'Badminton racquet', 'Squash racquet']);
const add = (sport, category, preset, rows, extra = {}) => {
  for (const [brand, name, price, level = 'All levels'] of rows) {
    // Source prices are USD reference points; convert to rounded INR paise (1 USD ≈ ₹83) for Indian clubs.
    const step = price >= 20 ? 50 : 10;
    const inrRupees = Math.max(100, Math.round((price * 83) / step) * step);
    items.push({ sport, category, brand, name, level, suggestedCents: inrRupees * 100, variants: PRESETS[preset], allowStringing: RACQUET.has(category), ...extra });
  }
};

// ============ TENNIS ============
add('Tennis', 'Tennis racquet', 'tennisGrip', [
  ['Babolat', 'Pure Drive', 259, 'Advanced'], ['Babolat', 'Pure Aero', 269, 'Advanced'], ['Babolat', 'Pure Aero 98', 269, 'Advanced'], ['Babolat', 'Pure Strike 100', 249, 'Advanced'], ['Babolat', 'Boost Aero', 119, 'Beginner'], ['Babolat', 'Evoke 102', 99, 'Beginner'],
  ['Wilson', 'Blade 98 v9', 249, 'Pro'], ['Wilson', 'Clash 100 v2', 249, 'Intermediate'], ['Wilson', 'Pro Staff 97 v14', 259, 'Pro'], ['Wilson', 'Ultra 100 v4', 229, 'Intermediate'], ['Wilson', 'Burn 100 v5', 229, 'Intermediate'], ['Wilson', 'Triad Five', 139, 'Beginner'],
  ['Head', 'Speed MP', 249, 'Advanced'], ['Head', 'Radical MP', 249, 'Advanced'], ['Head', 'Gravity MP', 249, 'Advanced'], ['Head', 'Extreme MP', 249, 'Intermediate'], ['Head', 'Boom MP', 249, 'Intermediate'], ['Head', 'Prestige MP', 259, 'Pro'], ['Head', 'Ti.S6', 119, 'Beginner'], ['Head', 'Instinct Team', 139, 'Beginner'],
  ['Yonex', 'EZONE 100', 249, 'Intermediate'], ['Yonex', 'VCORE 98', 249, 'Advanced'], ['Yonex', 'Percept 100', 249, 'Advanced'], ['Prince', 'Phantom 100X', 239, 'Advanced'], ['Prince', 'Ripstick 100', 239, 'Intermediate'],
  ['Tecnifibre', 'TF40 305', 239, 'Advanced'], ['Tecnifibre', 'T-Fight 300 Isometric', 239, 'Pro'], ['Dunlop', 'CX 200', 239, 'Advanced'], ['Dunlop', 'SX 300', 249, 'Pro'], ['Solinco', 'Blackout 300', 229, 'Advanced'], ['Volkl', 'V-Cell 8', 219, 'Intermediate']
]);
add('Tennis', 'Tennis racquet', 'juniorTennis', [['Babolat', 'Pure Drive Junior', 99, 'Beginner'], ['Wilson', 'Clash Junior', 89, 'Beginner'], ['Head', 'Speed Junior', 89, 'Beginner'], ['Wilson', 'Burn Junior', 79, 'Beginner']]);
add('Tennis', 'Balls & shuttles', 'tennisBalls', [['Penn', 'Championship tennis balls', 7], ['Wilson', 'US Open tennis balls', 9], ['Dunlop', 'ATP Championship tennis balls', 8], ['Head', 'Tour tennis balls', 8], ['Babolat', 'Gold Championship tennis balls', 9], ['Slazenger', 'Wimbledon tennis balls', 10], ['Penn', 'Tour pressureless tennis balls', 14], ['Wilson', 'Starter Play Red felt balls', 12, 'Beginner']]);
add('Tennis', 'Court shoes', 'shoes', [
  ['Asics', 'Gel-Resolution 9', 160, 'Pro'], ['Asics', 'Gel-Court FF 3', 150, 'Advanced'], ['Asics', 'Solution Speed FF 3', 150, 'Advanced'], ['Asics', 'Gel-Dedicate 8', 85, 'Beginner'],
  ['Nike', 'Court Vapor Pro 3', 145, 'Advanced'], ['Nike', 'Court Zoom Pro', 130, 'Intermediate'], ['Nike', 'Air Zoom Vapor 11', 160, 'Pro'], ['Adidas', 'Barricade', 150, 'Advanced'], ['Adidas', 'Adizero Ubersonic 4', 140, 'Advanced'], ['Adidas', 'Courtjam Control', 100, 'Intermediate'],
  ['Babolat', 'Jet Mach 3', 140, 'Advanced'], ['Babolat', 'Propulse Fury 3', 140, 'Advanced'], ['Wilson', 'Rush Pro 4.5', 150, 'Advanced'], ['Wilson', 'Kaos Devo 2.0', 100, 'Intermediate'], ['K-Swiss', 'Hypercourt Express 2', 100, 'Intermediate'],
  ['New Balance', 'Fresh Foam X Lav V2', 120, 'Intermediate'], ['New Balance', '996v5', 110, 'Intermediate'], ['Head', 'Sprint Pro 3.5', 130, 'Advanced'], ['Yonex', 'Power Cushion Eclipsion 4', 130, 'Advanced'], ['Mizuno', 'Wave Exceed Tour 6', 130, 'Advanced']
]);
add('Tennis', 'String', 'gauge', [['Luxilon', 'ALU Power', 22, 'Pro'], ['Babolat', 'RPM Blast', 18, 'Advanced'], ['Wilson', 'Natural Feel', 24], ['Head', 'Hawk', 17, 'Advanced'], ['Solinco', 'Hyper-G', 16, 'Advanced'], ['Tecnifibre', 'X-One Biphase', 21], ['Wilson', 'NXT', 22], ['Babolat', 'Xcel', 20], ['Head', 'Lynx', 14], ['Yonex', 'Poly Tour Pro', 17, 'Advanced']]);
add('Tennis', 'Accessories', 'pack3', [['Wilson', 'Pro Overgrip', 9], ['Tourna', 'Grip Original', 8], ['Babolat', 'Syntec Pro Overgrip', 10], ['Head', 'Hydrosorb Pro', 10], ['Yonex', 'Super Grap', 9], ['Wilson', 'Pro Overgrip Comfort', 11]]);
add('Tennis', 'Accessories', 'none', [['Babolat', 'Custom Damp vibration dampener', 5], ['Wilson', 'Pro Feel vibration dampener', 4], ['Nike', 'Swoosh wristbands', 12], ['Nike', 'Tennis headband', 14], ['Wilson', 'Tennis ball hopper', 35], ['Tourna', 'Ball pickup tube', 12], ['Wilson', 'Racquet stringing tape', 6]]);
add('Tennis', 'Bags', 'none', [['Babolat', 'Pure Drive 12 pack bag', 130], ['Wilson', 'Super Tour 15 pack bag', 160], ['Head', 'Tour Team 9R Supercombi', 100], ['Yonex', 'Pro Tournament 6 pack bag', 90], ['Dunlop', 'CX Performance 8 racquet bag', 90], ['Wilson', 'Advantage backpack', 60]]);
add('Tennis', 'Apparel', 'apparel', [['Nike', 'NikeCourt Dri-FIT Victory top', 55], ['Adidas', 'Club tennis tee', 35], ['Wilson', 'Team polo', 40], ['Lacoste', 'Sport tennis polo', 95], ['Nike', 'NikeCourt Dri-FIT Advantage shorts', 55], ['Adidas', 'Club tennis shorts', 40], ['Babolat', 'Play skirt', 50], ['Nike', 'Dri-FIT Advantage tennis dress', 85], ['Wilson', 'Team cap', 22], ['Head', 'Club tennis visor', 20]]);

// ============ BADMINTON ============
add('Badminton', 'Badminton racquet', 'badmintonWt', [
  ['Yonex', 'Astrox 99 Pro', 239, 'Pro'], ['Yonex', 'Astrox 88S Pro', 239, 'Pro'], ['Yonex', 'Astrox 88D Pro', 239, 'Pro'], ['Yonex', 'Astrox 77 Pro', 199, 'Advanced'], ['Yonex', 'Nanoflare 800', 229, 'Advanced'], ['Yonex', 'Nanoflare 700', 189, 'Intermediate'], ['Yonex', 'Nanoflare 1000Z', 239, 'Pro'], ['Yonex', 'Nanoflare 001 Feel', 79, 'Beginner'], ['Yonex', 'Arcsaber 11 Pro', 219, 'Advanced'], ['Yonex', 'Duora 10', 219, 'Advanced'], ['Yonex', 'Voltric Z-Force II', 189, 'Advanced'], ['Yonex', 'Muscle Power 29', 49, 'Beginner'], ['Yonex', 'Gr 303', 25, 'Beginner'],
  ['Li-Ning', 'Axforce 90', 219, 'Pro'], ['Li-Ning', 'Windstorm 72', 179, 'Advanced'], ['Li-Ning', 'Turbo Charging 75', 139, 'Intermediate'], ['Li-Ning', 'G-Force 3600', 45, 'Beginner'],
  ['Victor', 'Thruster K 9900', 209, 'Pro'], ['Victor', 'Auraspeed 90K', 219, 'Pro'], ['Victor', 'Jetspeed S12', 189, 'Advanced'], ['Victor', 'Brave Sword 12', 119, 'Intermediate'], ['Babolat', 'X-Feel Origin', 99, 'Intermediate'], ['Carlton', 'Aeroblade 7000', 129, 'Intermediate'], ['Apacs', 'Z-Ziggler', 109, 'Intermediate'], ['Apacs', 'Edgesaber 10', 99, 'Intermediate']
]);
add('Badminton', 'Balls & shuttles', 'tube12', [['Yonex', 'Aerosensa 20 shuttlecocks', 40, 'Pro'], ['Yonex', 'Aerosensa 30 shuttlecocks', 34, 'Intermediate'], ['Yonex', 'Aerosensa 50 shuttlecocks', 30], ['Yonex', 'Mavis 350 nylon shuttles', 19, 'Beginner'], ['Yonex', 'Mavis 2000 nylon shuttles', 22, 'Beginner'], ['Li-Ning', 'A+60 shuttlecocks', 28], ['Victor', 'Gold Champion No.1 shuttlecocks', 34, 'Advanced'], ['RSL', 'Classic shuttlecocks', 30], ['Victor', 'Master Ace shuttlecocks', 26], ['Yonex', 'AS-30 shuttlecocks', 32]]);
add('Badminton', 'Court shoes', 'shoes', [['Yonex', 'Power Cushion 65 Z3', 130, 'Advanced'], ['Yonex', 'Power Cushion Aerus Z2', 120, 'Advanced'], ['Yonex', 'Power Cushion Eclipsion Z3', 140, 'Pro'], ['Yonex', 'Power Cushion SHB 65 Z', 120, 'Intermediate'], ['Li-Ning', 'Saga', 110, 'Intermediate'], ['Victor', 'A970ACE', 130, 'Advanced'], ['Victor', 'A960', 110, 'Intermediate'], ['Asics', 'Gel-Rocket 11', 85, 'Beginner'], ['Asics', 'Gel-Court Hunter 3', 90, 'Beginner'], ['Mizuno', 'Wave Claw 3', 90, 'Intermediate']]);
add('Badminton', 'String', 'none', [['Yonex', 'BG65', 9, 'Beginner'], ['Yonex', 'BG80', 12, 'Advanced'], ['Yonex', 'Exbolt 63', 15, 'Advanced'], ['Yonex', 'Aerobite', 14, 'Advanced'], ['Li-Ning', 'No.1', 8], ['Victor', 'VS-850', 9], ['Yonex', 'Nanogy 98', 11, 'Advanced']]);
add('Badminton', 'Accessories', 'pack3', [['Yonex', 'Super Grap overgrip', 6], ['Yonex', 'AC402 towel grip', 8], ['Li-Ning', 'GP20 overgrip', 5], ['Victor', 'GR262 overgrip', 6]]);
add('Badminton', 'Bags', 'none', [['Yonex', 'Pro Racquet bag 9', 120], ['Yonex', 'Team Racquet bag 6', 70], ['Victor', 'BR9213 racquet bag', 80], ['Li-Ning', 'ABJT rackets bag', 60], ['Yonex', 'Active backpack', 40]]);
add('Badminton', 'Apparel', 'apparel', [['Yonex', 'Crew neck tee', 35], ['Li-Ning', 'Training tee', 30], ['Victor', 'Team polo', 35], ['Yonex', 'Court shorts', 32], ['Li-Ning', 'Match shorts', 28], ['Yonex', 'Sports wristbands', 8]]);

// ============ PADEL ============
add('Padel', 'Padel racquet', 'padelWt', [
  ['Bullpadel', 'Vertex 04', 280, 'Pro'], ['Bullpadel', 'Hack 03', 260, 'Pro'], ['Bullpadel', 'Neuron 02', 240, 'Advanced'], ['Bullpadel', 'Indiga Power', 230, 'Advanced'], ['Bullpadel', 'Flow', 150, 'Intermediate'],
  ['Nox', 'AT10 Luxury Genius 18K', 280, 'Pro'], ['Nox', 'ML10 Pro Cup', 270, 'Pro'], ['Nox', 'X-One Evo', 120, 'Beginner'], ['Adidas', 'Metalbone 3.3', 290, 'Pro'], ['Adidas', 'Adipower Multiweight', 260, 'Advanced'], ['Adidas', 'Cross It 3.3', 170, 'Intermediate'],
  ['Head', 'Delta Pro', 250, 'Advanced'], ['Head', 'Speed Pro', 270, 'Pro'], ['Head', 'Alpha Pro', 260, 'Advanced'], ['Head', 'Flash', 90, 'Beginner'], ['Head', 'Padel Pro S', 170, 'Intermediate'],
  ['Babolat', 'Technical Viper', 280, 'Pro'], ['Babolat', 'Air Viper', 260, 'Advanced'], ['Babolat', 'Counter Veron', 240, 'Advanced'], ['Siux', 'Diablo', 250, 'Advanced'], ['Wilson', 'Bela Pro', 270, 'Pro'], ['Wilson', 'Blade Pro', 250, 'Advanced'], ['Black Crown', 'Piton', 230, 'Advanced'], ['StarVie', 'Metheora', 260, 'Pro'], ['Dunlop', 'Galactica Pro', 200, 'Intermediate']
]);
add('Padel', 'Balls & shuttles', 'tube12', [['Head', 'Padel Pro balls', 7], ['Head', 'Padel Pro S balls', 8], ['Wilson', 'X3 padel balls', 8], ['Babolat', 'Court padel balls', 7], ['Bullpadel', 'Premium Pro padel balls', 8], ['Dunlop', 'Padel balls', 6], ['Adidas', 'Speed RX padel balls', 7], ['Nox', 'Pro Titanium padel balls', 8]].map(([b, n, p, l]) => [b, n, p, l]));
add('Padel', 'Court shoes', 'shoes', [['Asics', 'Gel-Padel Pro 5', 120, 'Intermediate'], ['Asics', 'Gel-Resolution Padel', 140, 'Advanced'], ['Adidas', 'Adizero Ubersonic 4 Padel', 140, 'Advanced'], ['Nox', 'AT10 padel shoes', 110, 'Advanced'], ['Babolat', 'Jet Premura 2 Padel', 130, 'Advanced'], ['Bullpadel', 'Vertex Vibram', 120, 'Advanced'], ['Head', 'Sprint Pro Padel', 120, 'Intermediate'], ['Wilson', 'Rush Pro Padel', 130, 'Advanced']]);
add('Padel', 'Accessories', 'pack3', [['Head', 'Xtreme Soft overgrip', 9], ['Nox', 'Padel overgrip', 8], ['Bullpadel', 'Gripper overgrip', 8], ['Babolat', 'Pro Tour overgrip', 10]]);
add('Padel', 'Accessories', 'none', [['Head', 'Padel frame protector tape', 6], ['Bullpadel', 'Padel wristbands', 8], ['Nox', 'Padel visor', 18]]);
add('Padel', 'Bags', 'none', [['Head', 'Pro X Padel bag', 90], ['Bullpadel', 'BPP-23 padel bag', 110], ['Babolat', 'RH Padel bag', 100], ['Nox', 'AT10 Team padel bag', 90], ['Adidas', 'Multigame padel bag', 100]]);
add('Padel', 'Apparel', 'apparel', [['Adidas', 'Club tee', 35], ['Nox', 'Team tee', 30], ['Head', 'Padel shorts', 40], ['Bullpadel', 'Match polo', 45]]);

// ============ PICKLEBALL ============
add('Pickleball', 'Pickleball paddle', 'paddleWt', [
  ['Joola', 'Ben Johns Perseus 16mm', 220, 'Pro'], ['Joola', 'Hyperion CFS 14', 190, 'Advanced'], ['Joola', 'Vision CGS 16', 170, 'Intermediate'], ['Joola', 'Scorpeus', 200, 'Advanced'], ['Joola', 'Essentials', 60, 'Beginner'],
  ['Selkirk', 'Vanguard Power Air Invikta', 250, 'Pro'], ['Selkirk', 'Luxx Control Air', 230, 'Advanced'], ['Selkirk', 'SLK Evo', 120, 'Intermediate'], ['Selkirk', 'SLK Neo', 80, 'Beginner'], ['Selkirk', 'Amped Control', 160, 'Intermediate'],
  ['Paddletek', 'Bantam TS-5', 140, 'Intermediate'], ['Paddletek', 'Tempest Wave Pro', 170, 'Advanced'], ['Franklin', 'Ben Johns Signature', 100, 'Beginner'], ['Franklin', 'Pro Fusion', 90, 'Beginner'],
  ['Onix', 'Evoke Premier', 80, 'Beginner'], ['Onix', 'Z5 Graphite', 90, 'Beginner'], ['Engage', 'Pursuit Pro', 200, 'Advanced'], ['Engage', 'Encore', 160, 'Intermediate'], ['CRBN', '1X Power Series', 220, 'Pro'], ['CRBN', '2X Power Series', 220, 'Pro'], ['Head', 'Radical Pro', 160, 'Advanced'], ['Head', 'Gravity Tour', 170, 'Advanced'], ['Gamma', 'Needle', 70, 'Beginner'], ['Wilson', 'Juice Pro', 90, 'Beginner']
]);
add('Pickleball', 'Balls & shuttles', 'box6', [['Franklin', 'X-40 outdoor balls', 12], ['Onix', 'Fuse G2 outdoor balls', 14], ['Dura', 'Fast 40 outdoor balls', 16], ['Jugs', 'Outdoor balls', 14], ['Penn', '40 outdoor balls', 12], ['Selkirk', 'Pro S1 balls', 16], ['Gamma', 'Photon indoor balls', 13], ['Franklin', 'X-26 indoor balls', 12]]);
add('Pickleball', 'Court shoes', 'shoes', [['Asics', 'Gel-Renma', 110, 'Intermediate'], ['Asics', 'Gel-Resolution Pickleball', 140, 'Advanced'], ['Skechers', 'Viper Court', 90, 'Intermediate'], ['Nike', 'Court Vapor Lite 2', 110, 'Intermediate'], ['K-Swiss', 'Express Light Pickleball', 90, 'Beginner'], ['Fila', 'Volley Zone', 80, 'Beginner'], ['New Balance', 'Fresh Foam Lav Pickleball', 110, 'Intermediate'], ['Wilson', 'Rush Pro Pickleball', 130, 'Advanced']]);
add('Pickleball', 'Accessories', 'pack3', [['Joola', 'Pickleball overgrip', 9], ['Selkirk', 'Pro Line overgrip', 10], ['Gamma', 'Supreme overgrip', 8]]);
add('Pickleball', 'Accessories', 'none', [['Selkirk', 'Paddle edge guard tape', 8], ['Joola', 'Pickleball visor', 20], ['Franklin', 'Ball retriever tube', 15], ['Nike', 'Pickleball wristbands', 12]]);
add('Pickleball', 'Bags', 'none', [['Joola', 'Tour Elite backpack', 90], ['Selkirk', 'Pro Line bag', 80], ['Franklin', 'Pickleball sling bag', 40], ['Head', 'Tour Team backpack', 70], ['Onix', 'Pickleball tote', 45]]);
add('Pickleball', 'Apparel', 'apparel', [['Under Armour', 'Match polo', 45], ['Nike', 'Dri-FIT court tee', 40], ['Adidas', 'Club tee', 35], ['Joola', 'Team shorts', 35], ['Fila', 'Court skort', 50]]);

// ============ BASKETBALL ============
add('Basketball', 'Basketball', 'bbSize', [['Spalding', 'TF-1000 Legacy', 70, 'Advanced'], ['Spalding', 'NBA Street', 25, 'Beginner'], ['Spalding', 'TF-250', 25, 'Beginner'], ['Wilson', 'Evolution', 80, 'Pro'], ['Wilson', 'NBA Forge', 25, 'Beginner'], ['Wilson', 'NCAA Replica', 30], ['Molten', 'BG4500', 90, 'Pro'], ['Molten', 'GG7X', 70, 'Advanced'], ['Nike', 'Elite Championship 8P', 75, 'Pro'], ['Nike', 'Dominate 8P', 30], ['Under Armour', 'Curry 7 Basketball', 30], ['Spalding', 'Zi/O Excel', 40, 'Intermediate'], ['Spalding', 'Street Phantom', 30]]);
add('Basketball', 'Court shoes', 'shoes', [['Nike', 'Giannis Immortality 3', 85, 'Intermediate'], ['Nike', 'LeBron 21', 200, 'Pro'], ['Nike', 'KD 16', 160, 'Pro'], ['Nike', 'Ja 1', 110, 'Advanced'], ['Nike', 'Air Jordan 39', 200, 'Pro'], ['Adidas', 'Dame 8', 120, 'Advanced'], ['Adidas', 'Harden Vol. 7', 140, 'Advanced'], ['Adidas', 'Trae Young 3', 120, 'Advanced'], ['Under Armour', 'Curry 11', 160, 'Pro'], ['Under Armour', 'Curry Flow 10', 160, 'Advanced'], ['Puma', 'MB.03', 125, 'Advanced'], ['Puma', 'Court Rider Chaos', 90, 'Intermediate'], ['New Balance', 'Two WXY v4', 120, 'Intermediate'], ['New Balance', 'Hesi Low', 130, 'Advanced'], ['Li-Ning', 'Way of Wade 10', 160, 'Advanced'], ['Under Armour', 'Lockdown 6', 70, 'Beginner']]);
add('Basketball', 'Apparel', 'apparel', [['Nike', 'Dri-FIT basketball jersey', 45], ['Adidas', 'Pro Madness jersey', 50], ['Under Armour', 'Baseline tee', 35], ['Nike', 'Dri-FIT basketball shorts', 40], ['Adidas', 'Pro Madness shorts', 45], ['Under Armour', 'Curry Splash shorts', 45], ['Nike', 'Pro compression tights', 45], ['Nike', 'Pro compression shirt', 40]]);
add('Basketball', 'Protective gear', 'small3', [['McDavid', 'Compression knee sleeve', 25], ['Nike', 'Pro elbow sleeve', 22], ['McDavid', 'Ankle brace', 30], ['Shock Doctor', 'Mouthguard', 14], ['Nike', 'Pro Elite compression sleeves', 20]]);
add('Basketball', 'Equipment', 'none', [['Spalding', 'Portable basketball hoop 54"', 349], ['Spalding', 'Basketball net', 14], ['Spalding', 'Ball pump with needles', 12], ['Wilson', 'Basketball ball cart', 79], ['Spalding', 'Training cones set', 15]]);
add('Basketball', 'Accessories', 'apparel', [['Nike', 'Elite crew socks', 18], ['Nike', 'Everyday Max cushioned socks', 16], ['Under Armour', 'Performance crew socks', 15]]);
add('Basketball', 'Bags', 'none', [['Nike', 'Elite Pro backpack', 70], ['Under Armour', 'Hustle backpack', 50], ['Nike', 'Brasilia duffel', 45], ['Spalding', 'Ball bag', 25]]);

// ============ SQUASH ============
add('Squash', 'Squash racquet', 'none', [['Head', 'Speed 120', 159, 'Pro'], ['Head', 'Extreme 135', 129, 'Advanced'], ['Head', 'Radical 135 SB', 119, 'Intermediate'], ['Head', 'Graphene 360+ Speed 120', 169, 'Pro'], ['Head', 'Cyano', 69, 'Beginner'], ['Dunlop', 'Sonic Core Evolution 120', 119, 'Intermediate'], ['Dunlop', 'Hyperfibre XT Revelation Pro', 199, 'Pro'], ['Dunlop', 'Blackstorm Titanium', 89, 'Beginner'], ['Dunlop', 'Apex Supreme', 139, 'Advanced'], ['Tecnifibre', 'Carboflex 125 X-Speed', 159, 'Advanced'], ['Tecnifibre', 'Carboflex 125 NS', 149, 'Advanced'], ['Tecnifibre', 'Suprem 135 X-Top', 119, 'Intermediate'], ['Tecnifibre', 'Spark 135 junior', 49, 'Beginner'], ['Prince', 'Pro Rebel 650', 139, 'Advanced'], ['Harrow', 'Vapor', 129, 'Advanced'], ['Eye', 'X.Lite 125', 169, 'Pro'], ['Wilson', 'Blade 500', 79, 'Beginner']]);
add('Squash', 'Balls & shuttles', 'singleBall', [['Dunlop', 'Pro squash balls', 6.5, 'Pro'], ['Dunlop', 'Competition squash balls', 5], ['Dunlop', 'Progress squash balls', 5, 'Beginner'], ['Head', 'Squash balls', 6], ['Prince', 'Squash balls', 6], ['Tecnifibre', 'Squash balls', 6], ['Dunlop', 'Intro squash balls', 5, 'Beginner']]);
add('Squash', 'Court shoes', 'shoes', [['Asics', 'Gel-Rocket 11', 85, 'Intermediate'], ['Asics', 'Gel-Blade FF', 150, 'Advanced'], ['Hi-Tec', 'Squash Pro', 80, 'Beginner'], ['Salming', 'Viper 5', 110, 'Advanced'], ['Prince', 'NFS Attack', 100, 'Intermediate'], ['Adidas', 'Court Stabil', 100, 'Intermediate'], ['Mizuno', 'Wave Lightning Neo', 110, 'Intermediate']]);
add('Squash', 'Protective gear', 'none', [['Dunlop', 'Pro eyewear', 25], ['Prince', 'Pro Lite eyeguards', 20], ['Head', 'Squash goggles', 28], ['Tecnifibre', 'Squash eye protection', 25]]);
add('Squash', 'Accessories', 'pack3', [['Tecnifibre', 'Squash overgrip', 8], ['Head', 'Super Comp overgrip', 9], ['Dunlop', 'Viper Dry overgrip', 8]]);
add('Squash', 'Bags', 'none', [['Head', 'Tour Team 6R', 80], ['Dunlop', 'CX Performance Thermo', 85], ['Tecnifibre', 'Team Dry 9R', 90], ['Prince', 'Pro Racquet bag', 70]]);
add('Squash', 'Apparel', 'apparel', [['Head', 'Club tee', 30], ['Dunlop', 'Club polo', 32], ['Head', 'Squash shorts', 30], ['Tecnifibre', 'Team tee', 28], ['Head', 'Sports headband', 10], ['Dunlop', 'Wristbands', 8]]);

// ============ TABLE TENNIS ============
add('Table Tennis', 'Table tennis bat', 'ttHandle', [['Butterfly', 'Timo Boll ALC', 189, 'Pro'], ['Butterfly', 'Viscaria', 215, 'Pro'], ['Butterfly', 'Zhang Jike ALC', 200, 'Pro'], ['Butterfly', 'Innerforce Layer ALC', 190, 'Pro'], ['Butterfly', 'Timo Boll Platinum', 69, 'Intermediate'], ['Stiga', 'Pro Carbon', 79, 'Advanced'], ['Stiga', 'Evolution', 90, 'Advanced'], ['Stiga', 'Cybershape Carbon', 85, 'Advanced'], ['Stiga', 'Trophy', 35, 'Beginner'], ['Donic', 'Persson Powerplay', 80, 'Advanced'], ['Donic', 'Hobby 400 bat', 20, 'Beginner'], ['Yasaka', 'Ma Lin Extra Offensive', 70, 'Advanced'], ['DHS', 'Hurricane Long 5', 85, 'Advanced'], ['Joola', 'Rosskopf Classic', 60, 'Intermediate'], ['Joola', 'Rhythm', 25, 'Beginner'], ['Xiom', 'Vega Pro bat', 75, 'Advanced'], ['Nittaku', 'Acoustic Carbon', 110, 'Advanced'], ['Gewo', 'Allround Power bat', 40, 'Intermediate']]);
add('Table Tennis', 'Rubbers', 'rubberColour', [['Butterfly', 'Tenergy 05', 70, 'Pro'], ['Butterfly', 'Dignics 05', 80, 'Pro'], ['Butterfly', 'Rozena', 45, 'Advanced'], ['DHS', 'Hurricane 3 Neo', 38, 'Advanced'], ['Yasaka', 'Rakza 7', 55, 'Advanced'], ['Xiom', 'Vega Asia', 40, 'Advanced'], ['Tibhar', 'Evolution MX-P', 60, 'Advanced'], ['Donic', 'Bluefire M2', 45, 'Advanced'], ['Stiga', 'DNA Platinum M', 50, 'Advanced']]);
add('Table Tennis', 'Balls & shuttles', 'box6', [['Butterfly', '3-star Premium table tennis balls', 14, 'Pro'], ['Nittaku', 'Premium 3-star balls', 14, 'Pro'], ['DHS', 'D40+ 3-star balls', 10], ['Stiga', '3-star Premium balls', 10], ['Joola', 'Flash 40+ balls', 9, 'Beginner'], ['Butterfly', '3-star table tennis balls', 12], ['Donic', 'Avantgarde 3-star balls', 12]]);
add('Table Tennis', 'Equipment', 'none', [['Stiga', 'Advantage indoor table', 899], ['Cornilleau', 'Performance 700 indoor table', 1299], ['Butterfly', 'Centrefold 25 table', 1199], ['Joola', 'Inside 15 table', 699], ['Stiga', 'Premium clipper net set', 29], ['Butterfly', 'Ball collector net', 25], ['Joola', 'Table tennis robot', 349]]);
add('Table Tennis', 'Court shoes', 'shoes', [['Butterfly', 'Lezoline Rifones', 95, 'Advanced'], ['Mizuno', 'Wave Medal 7', 100, 'Advanced'], ['Asics', 'Gel-Rocket 11 Table Tennis', 85, 'Intermediate'], ['Joola', 'Flexpro shoes', 75, 'Intermediate'], ['Stiga', 'Training shoes', 60, 'Beginner']]);
add('Table Tennis', 'Accessories', 'none', [['Butterfly', 'Cell bat case', 18], ['Butterfly', 'Rubber protective sheet', 6], ['Stiga', 'Bat case', 15], ['Butterfly', 'Table tennis towel', 12], ['Donic', 'Edge tape', 5], ['Butterfly', 'Rubber cleaner set', 14]]);
add('Table Tennis', 'Apparel', 'apparel', [['Butterfly', 'Match tee', 30], ['Stiga', 'Team tee', 28], ['Joola', 'Training shorts', 28], ['Donic', 'Polo shirt', 35], ['Butterfly', 'Wristbands', 8]]);

// ============ VOLLEYBALL ============
add('Volleyball', 'Volleyball', 'officialBall', [['Mikasa', 'V200W match volleyball', 79, 'Pro'], ['Mikasa', 'V300W volleyball', 69, 'Advanced'], ['Mikasa', 'V330W volleyball', 55, 'Intermediate'], ['Mikasa', 'VLS300 beach volleyball', 45, 'Intermediate'], ['Molten', 'V5M5000 volleyball', 90, 'Pro'], ['Molten', 'V5M4500 volleyball', 70, 'Advanced'], ['Molten', 'V5M4000 volleyball', 59, 'Intermediate'], ['Wilson', 'AVP Soft Play volleyball', 25, 'Beginner'], ['Wilson', 'Super Soft Play volleyball', 20, 'Beginner'], ['Tachikara', 'SV5W volleyball', 55, 'Advanced'], ['Gala', 'Pro-Line volleyball', 50, 'Intermediate'], ['Mikasa', 'MVA200 volleyball', 45, 'Intermediate']]);
add('Volleyball', 'Court shoes', 'shoes', [['Mizuno', 'Wave Lightning Z8', 130, 'Advanced'], ['Mizuno', 'Wave Momentum 3', 120, 'Advanced'], ['Mizuno', 'Wave Voltage', 110, 'Intermediate'], ['Asics', 'Gel-Rocket 11', 85, 'Beginner'], ['Asics', 'Sky Elite FF 2', 140, 'Pro'], ['Asics', 'Upcourt 5', 70, 'Beginner'], ['Nike', 'Zoom Hyperace 3', 100, 'Intermediate'], ['Adidas', 'Crazyflight', 120, 'Advanced'], ['Adidas', 'Court Team Bounce', 65, 'Beginner']]);
add('Volleyball', 'Apparel', 'apparel', [['Mizuno', 'Volleyball jersey', 40], ['Nike', 'Team volleyball jersey', 38], ['Under Armour', 'Armour jersey', 40], ['Nike', 'Spike shorts', 30], ['Mizuno', 'Compression shorts', 28], ['Asics', 'Women volleyball shorts', 32]]);
add('Volleyball', 'Protective gear', 'small3', [['Mizuno', 'VS1 kneepads', 25], ['Asics', 'Gel kneepads', 28], ['Nike', 'Streak kneepads', 22], ['McDavid', 'Ankle brace', 30], ['Mizuno', 'Elbow pad', 18], ['Mikasa', 'Finger tape', 6]]);
add('Volleyball', 'Equipment', 'none', [['Spalding', 'Portable volleyball net system', 169], ['Mikasa', 'Ball cart', 99], ['Wilson', 'Volleyball ball pump', 12], ['Mikasa', 'Volleyball antenna set', 40], ['Champion', 'Referee stand', 399]]);
add('Volleyball', 'Bags', 'none', [['Mikasa', 'Volleyball bag', 35], ['Mizuno', 'Team backpack', 45], ['Nike', 'Brasilia duffel', 45]]);

// ============ CRICKET ============
add('Cricket', 'Cricket bat', 'batSize', [['Gray-Nicolls', 'Powerbow 6', 289, 'Pro'], ['Gray-Nicolls', 'Scoop 1.0', 199, 'Advanced'], ['Gunn & Moore', 'Diamond', 449, 'Pro'], ['Gunn & Moore', 'Icon', 329, 'Advanced'], ['Kookaburra', 'Rapid 4.0 bat', 99, 'Intermediate'], ['Kookaburra', 'Kahuna Pro', 349, 'Pro'], ['SG', 'KLR Plus', 149, 'Intermediate'], ['SG', 'Sunny Tonny', 129, 'Intermediate'], ['SS', 'Ton Reserve Edition', 189, 'Advanced'], ['SS', 'Gladiator', 119, 'Intermediate'], ['MRF', 'Genius Grand Edition', 279, 'Pro'], ['MRF', 'Virat Kohli Edition', 229, 'Advanced'], ['Adidas', 'Pellara', 169, 'Advanced'], ['New Balance', 'DC 1080', 219, 'Advanced'], ['Kookaburra', 'Ghost Pro', 299, 'Pro']]);
add('Cricket', 'Cricket bat', 'batJunior', [['Gunn & Moore', 'Striker junior bat', 45, 'Beginner'], ['Kookaburra', 'Beast junior bat', 55, 'Beginner'], ['SG', 'Kashmir willow junior bat', 35, 'Beginner'], ['SS', 'Junior Kashmir bat', 30, 'Beginner']]);
add('Cricket', 'Balls & shuttles', 'singleBall', [['Kookaburra', 'Regulation leather ball', 22], ['Kookaburra', 'Turf red ball', 38, 'Pro'], ['Kookaburra', 'Red Special ball', 28, 'Advanced'], ['SG', 'Test red ball', 30, 'Advanced'], ['SS', 'Club leather ball', 14], ['Cosco', 'Leather cricket ball', 10, 'Beginner'], ['Kookaburra', 'White Turf ball', 36, 'Pro'], ['Readers', 'County Crown ball', 20]]);
add('Cricket', 'Protective gear', 'small3', [['Kookaburra', 'Kahuna batting gloves', 55], ['Gray-Nicolls', 'Test batting gloves', 75], ['SG', 'RSD Xtreme gloves', 35], ['Kookaburra', 'Pro batting pads', 80], ['SG', 'Test batting pads', 60], ['Masuri', 'T-Line helmet', 149], ['Gray-Nicolls', 'Test helmet', 119], ['Kookaburra', 'Thigh pad', 25], ['SG', 'Abdomen guard', 15], ['Kookaburra', 'Wicketkeeping gloves', 70], ['SG', 'Arm guard', 18]]);
add('Cricket', 'Court shoes', 'shoes', [['Adidas', 'Howzat spike', 130, 'Advanced'], ['Puma', '22 FH rubber cricket shoes', 80, 'Intermediate'], ['SG', 'Club cricket shoes', 40, 'Beginner'], ['Kookaburra', 'KC 2.0 cricket shoes', 75, 'Intermediate'], ['New Balance', 'CK10 cricket shoes', 90, 'Intermediate']]);
add('Cricket', 'Apparel', 'apparel', [['Kookaburra', 'Pro cricket shirt', 35], ['Kookaburra', 'Pro cricket trouser', 40], ['Gray-Nicolls', 'Whites trouser', 45], ['Adidas', 'Cricket polo', 35], ['Kookaburra', 'Sun hat', 18], ['SG', 'Training tee', 20]]);
add('Cricket', 'Equipment', 'none', [['Kookaburra', 'Stumps set', 45], ['SG', 'Wooden stumps set', 25], ['Gray-Nicolls', 'Practice net', 150], ['Kookaburra', 'Bat grip', 6], ['SG', 'Bat oil', 8], ['Kookaburra', 'Cricket marker cones', 14]]);
add('Cricket', 'Bags', 'none', [['Kookaburra', 'Pro 1500 cricket kit bag', 110], ['Gray-Nicolls', 'Wheelie cricket bag', 129], ['SG', 'Sahara kit bag', 55], ['SS', 'Duffle cricket bag', 40]]);

// ============ FOOTBALL ============
add('Football', 'Football', 'footballSize', [['Adidas', 'Tiro League football', 35, 'Intermediate'], ['Adidas', 'Al Rihla Pro', 160, 'Pro'], ['Adidas', 'Starlancer Club', 20, 'Beginner'], ['Nike', 'Premier League Flight', 165, 'Pro'], ['Nike', 'Strike', 30], ['Nike', 'Pitch', 25, 'Beginner'], ['Puma', 'Orbita La Liga', 40, 'Intermediate'], ['Puma', 'Starter football', 16, 'Beginner'], ['Select', 'Numero 10', 40, 'Advanced'], ['Mitre', 'Delta Max', 30, 'Intermediate'], ['Mitre', 'Ultimax Pro', 90, 'Advanced'], ['Molten', 'F5V Vantaggio', 35, 'Intermediate']]);
add('Football', 'Football boots', 'shoes', [['Nike', 'Mercurial Vapor 15', 279, 'Pro'], ['Nike', 'Phantom GX 2', 250, 'Pro'], ['Nike', 'Tiempo Legend 10', 220, 'Advanced'], ['Nike', 'Mercurial Vapor 15 Club', 70, 'Beginner'], ['Adidas', 'Predator League', 89, 'Intermediate'], ['Adidas', 'Copa Pure', 130, 'Advanced'], ['Adidas', 'F50 Elite', 260, 'Pro'], ['Puma', 'Future 7 Match', 120, 'Advanced'], ['Puma', 'King Match', 90, 'Intermediate'], ['New Balance', 'Furon v7 Dispatch', 80, 'Intermediate'], ['Mizuno', 'Morelia Neo IV', 200, 'Pro'], ['Umbro', 'Speciali Liga', 70, 'Beginner']]);
add('Football', 'Protective gear', 'small3', [['Nike', 'Mercurial Lite shin guards', 22], ['Adidas', 'Tiro SG League shin guards', 20], ['Puma', 'Ultra Light shin guards', 18], ['Adidas', 'Predator GL goalkeeper gloves', 55], ['Nike', 'Vapor Grip3 goalkeeper gloves', 70], ['Puma', 'Future Grip goalkeeper gloves', 50], ['Nike', 'Mouthguard', 12]]);
add('Football', 'Apparel', 'apparel', [['Adidas', 'Tiro training jersey', 40], ['Nike', 'Dri-FIT Academy jersey', 38], ['Puma', 'TeamLIGA jersey', 30], ['Adidas', 'Tiro training shorts', 30], ['Nike', 'Dri-FIT Strike shorts', 30], ['Adidas', 'Football socks', 12], ['Nike', 'Academy training bib', 10]]);
add('Football', 'Equipment', 'none', [['Nike', 'Training cones set of 50', 18], ['Adidas', 'Pop-up goal', 80], ['Kwik Goal', 'Training goal 6x12', 249], ['Select', 'Ball pump with needles', 14], ['Mitre', 'Ball bag', 25], ['Puma', 'Training bibs set of 10', 28], ['Precision', 'Agility ladder', 15]]);
add('Football', 'Bags', 'none', [['Nike', 'Academy Team duffel', 45], ['Adidas', 'Tiro backpack', 40], ['Puma', 'Team bag', 35]]);

export const MASTER_CATALOG = items.map((i) => ({ ...i, key: `${i.sport}|${i.brand}|${i.name}`.toLowerCase() }));
