// Demo clubs: 5 countries x 5 cities, one club per city. Coordinates are the postcode centroid from the
// same lookup players use (zippopotam.us), so a player's pincode matches the clubs in their city.
// Each club has an owner login: owner@<slug>.test (password armerd123).
export const COUNTRIES = { US: 'United States', IN: 'India', GB: 'United Kingdom', AU: 'Australia', CA: 'Canada' };

// [slug, club name, city label, country, postcode, lat, lng, sports, tax bps, owner name]
export const CLUBS = [
  // ---- United States ----
  ['lonestar-austin', 'Lone Star Racquet Club', 'Austin, TX', 'US', '78701', 30.2713, -97.7426, ['Tennis', 'Pickleball', 'Padel', 'Basketball'], 825, 'Jake Morrison'],
  ['biscayne-miami', 'Biscayne Tennis & Pickleball', 'Miami, FL', 'US', '33131', 25.7629, -80.1895, ['Tennis', 'Pickleball', 'Padel', 'Football'], 700, 'Sofia Alvarez'],
  ['lakeshore-chicago', 'Lakeshore Court Club', 'Chicago, IL', 'US', '60601', 41.8858, -87.6181, ['Tennis', 'Basketball', 'Volleyball', 'Squash'], 1025, 'Marcus Webb'],
  ['milehigh-denver', 'Mile High Racquet Club', 'Denver, CO', 'US', '80202', 39.7491, -104.9946, ['Pickleball', 'Tennis', 'Squash', 'Volleyball'], 881, 'Hannah Brooks'],
  ['backbay-boston', 'Back Bay Squash & Tennis', 'Boston, MA', 'US', '02110', 42.3576, -71.0514, ['Squash', 'Tennis', 'Badminton', 'Basketball'], 625, 'Patrick Doyle'],
  // ---- India ----
  ['koramangala-bengaluru', 'Koramangala Badminton Academy', 'Bengaluru, KA', 'IN', '560011', 13.0333, 77.55, ['Badminton', 'Cricket', 'Table Tennis', 'Squash'], 1800, 'Ananya Rao'],
  ['marinedrive-mumbai', 'Marine Drive Sports Club', 'Mumbai, MH', 'IN', '400001', 19.0167, 72.85, ['Cricket', 'Badminton', 'Football', 'Tennis'], 1800, 'Rohan Mehta'],
  ['lutyens-delhi', 'Lutyens Racquet Club', 'New Delhi, DL', 'IN', '110001', 28.6333, 77.2167, ['Tennis', 'Squash', 'Badminton', 'Table Tennis'], 1800, 'Kabir Malhotra'],
  ['gachibowli-hyderabad', 'Gachibowli Sports Arena', 'Hyderabad, TS', 'IN', '500016', 17.4381, 78.5406, ['Badminton', 'Pickleball', 'Cricket', 'Football'], 1800, 'Sneha Reddy'],
  ['marina-chennai', 'Marina Cricket & Racquet Club', 'Chennai, TN', 'IN', '600004', 13.0656, 80.2672, ['Cricket', 'Tennis', 'Table Tennis', 'Volleyball'], 1800, 'Karthik Iyer'],
  // ---- United Kingdom ----
  ['borough-london', 'Borough Racquet House', 'London, ENG', 'GB', 'SE1', 51.5045, -0.0910, ['Tennis', 'Badminton'], 2000, 'Priya Nair'],
  ['thames-london', 'Thames Racquets Club', 'London, ENG', 'GB', 'EC1A', 51.5085, -0.1257, ['Tennis', 'Squash', 'Padel', 'Badminton'], 2000, 'Oliver Hartley'],
  ['northernquarter-manchester', 'Northern Quarter Squash & Padel', 'Manchester, ENG', 'GB', 'M1', 53.4809, -2.2374, ['Squash', 'Padel', 'Football', 'Badminton'], 2000, 'Amelia Grant'],
  ['jewellery-birmingham', 'Jewellery Quarter Sports Club', 'Birmingham, ENG', 'GB', 'B1', 52.4814, -1.8998, ['Badminton', 'Cricket', 'Table Tennis', 'Football'], 2000, 'Imran Qureshi'],
  ['royalmile-edinburgh', 'Royal Mile Tennis & Squash', 'Edinburgh, SCT', 'GB', 'EH1', 55.9521, -3.1965, ['Tennis', 'Squash', 'Badminton', 'Padel'], 2000, 'Fiona MacLeod'],
  ['harbourside-bristol', 'Harbourside Racquet Club', 'Bristol, ENG', 'GB', 'BS1', 51.4552, -2.5966, ['Tennis', 'Padel', 'Cricket', 'Table Tennis'], 2000, 'Callum Reid'],
  // ---- Australia ----
  ['harbourbridge-sydney', 'Harbour Bridge Tennis & Padel', 'Sydney, NSW', 'AU', '2000', -33.8666, 151.2082, ['Tennis', 'Padel', 'Volleyball', 'Cricket'], 1000, 'Liam Chambers'],
  ['yarra-melbourne', 'Yarra Racquet Club', 'Melbourne, VIC', 'AU', '3000', -37.8232, 144.9729, ['Tennis', 'Cricket', 'Football', 'Badminton'], 1000, 'Chloe Nguyen'],
  ['riverside-brisbane', 'Riverside Sports Club', 'Brisbane, QLD', 'AU', '4000', -27.4846, 153.0201, ['Tennis', 'Volleyball', 'Cricket', 'Pickleball'], 1000, 'Jack Sullivan'],
  ['swanriver-perth', 'Swan River Padel & Tennis', 'Perth, WA', 'AU', '6000', -31.9428, 115.8439, ['Padel', 'Tennis', 'Cricket', 'Football'], 1000, 'Matilda Hughes'],
  ['rundlemall-adelaide', 'Rundle Mall Squash & Badminton', 'Adelaide, SA', 'AU', '5000', -34.9286, 138.6007, ['Squash', 'Badminton', 'Tennis', 'Table Tennis'], 1000, 'Ethan Walsh'],
  // ---- Canada ----
  ['kingwest-toronto', 'King West Racquet Club', 'Toronto, ON', 'CA', 'M5H', 43.649, -79.3784, ['Tennis', 'Pickleball', 'Badminton', 'Basketball'], 1300, 'Priya Sharma'],
  ['gastown-vancouver', 'Gastown Pickleball & Padel', 'Vancouver, BC', 'CA', 'V6B', 49.2836, -123.1041, ['Pickleball', 'Padel', 'Tennis', 'Volleyball'], 1200, 'Noah Tremblay'],
  ['oldmontreal-montreal', 'Old Montreal Squash Club', 'Montréal, QC', 'CA', 'H2Y', 45.508, -73.554, ['Squash', 'Badminton', 'Tennis', 'Table Tennis'], 1498, 'Camille Gagnon'],
  ['stampede-calgary', 'Stampede Court Club', 'Calgary, AB', 'CA', 'T2P', 51.0472, -114.0802, ['Basketball', 'Volleyball', 'Pickleball', 'Football'], 500, 'Tyler Anderson'],
  ['parliament-ottawa', 'Parliament Hill Racquet Club', 'Ottawa, ON', 'CA', 'K1P', 45.423, -75.702, ['Tennis', 'Squash', 'Pickleball', 'Badminton'], 1300, 'Isabelle Roy']
];
