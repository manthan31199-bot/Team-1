// ============================================
// PetPal Seed Data
// Run with: bun run src/db/seed.ts
// ============================================
import { getDb, closeDb } from "./index";

const db = getDb();

// Clean existing data (order matters due to FK constraints)
db.exec("DELETE FROM sessions");
db.exec("DELETE FROM care_logs");
db.exec("DELETE FROM medications");
db.exec("DELETE FROM vaccinations");
db.exec("DELETE FROM pets");
db.exec("DELETE FROM users");

console.log("🧹 Cleared existing data");

// --- Demo user ---
const userId = crypto.randomUUID();
const passwordHash = Bun.password.hashSync("password123");
db.run(
  "INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)",
  [userId, "Alex Johnson", "alex@petpal.app", passwordHash],
);
console.log(`👤 Created user: Alex Johnson (alex@petpal.app / password123)`);

// --- Demo pet: Buddy ---
const today = new Date();
const addDays = (d: Date, n: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};
const fmt = (d: Date) => d.toISOString().split("T")[0];

const petResult = db.run(
  `INSERT INTO pets (user_id, name, species, breed, weight_kg, age_years, microchip_id, notes)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  [
    userId,
    "Buddy",
    "Dog",
    "Golden Retriever",
    32.5,
    4,
    "MC-2024-7842",
    "Loves peanut butter. Allergic to chicken.",
  ],
);
const buddyId = Number(petResult.lastInsertRowid);
console.log(`🐕 Created pet: Buddy (id=${buddyId})`);

// --- Vaccinations ---
// Current (valid for another 10 months)
db.run(
  `INSERT INTO vaccinations (pet_id, name, date_administered, expiry_date, notes)
   VALUES (?, ?, ?, ?, ?)`,
  [
    buddyId,
    "Rabies",
    fmt(addDays(today, -60)),
    fmt(addDays(today, 300)),
    "3-year vaccine. Next due 2027.",
  ],
);
console.log(`💉 Added vaccination: Rabies (current, expires ${fmt(addDays(today, 300))})`);

// Expiring soon (in 14 days — good for testing orange/warning state)
db.run(
  `INSERT INTO vaccinations (pet_id, name, date_administered, expiry_date, notes)
   VALUES (?, ?, ?, ?, ?)`,
  [
    buddyId,
    "DHPP (Distemper/Parvo)",
    fmt(addDays(today, -351)),
    fmt(addDays(today, 14)),
    "Annual booster. Schedule vet visit soon.",
  ],
);
console.log(`💉 Added vaccination: DHPP (expiring soon — ${fmt(addDays(today, 14))})`);

// --- Medication ---
db.run(
  `INSERT INTO medications (pet_id, name, dosage, frequency, start_date, end_date, is_active, notes)
   VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
  [
    buddyId,
    "Apoquel",
    "16mg",
    "twice daily",
    fmt(addDays(today, -14)),
    fmt(addDays(today, 16)),
    "For seasonal allergies. Give with food.",
  ],
);
console.log(`💊 Added medication: Apoquel (active, twice daily)`);

// --- Care Logs ---
// Feed
db.run(
  `INSERT INTO care_logs (pet_id, type, description, amount, logged_at)
   VALUES (?, 'feed', 'Morning kibble — Hill''s Science Diet', '2 cups', ?)`,
  [buddyId, fmt(today) + "T07:30:00"],
);
console.log(`🍽️  Added care log: feed (morning)`);

// Walk
db.run(
  `INSERT INTO care_logs (pet_id, type, description, duration_minutes, logged_at)
   VALUES (?, 'walk', 'Morning walk around the park', 35, ?)`,
  [buddyId, fmt(today) + "T08:15:00"],
);
console.log(`🚶 Added care log: walk (35 min)`);

// Note
db.run(
  `INSERT INTO care_logs (pet_id, type, description, logged_at)
   VALUES (?, 'behavior', 'Buddy was extra playful today — chased squirrels for 10 minutes!', ?)`,
  [buddyId, fmt(today) + "T09:00:00"],
);
console.log(`📝 Added care log: behavior note`);

closeDb();
console.log("\n✅ Seed data complete! Database ready for development.");
