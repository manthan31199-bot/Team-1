// ============================================
// PetPal API Handlers
// Single entry-point for all /api/* requests.
// Used by both serve.ts (production) and
// vite.config.ts dev middleware.
// ============================================
import { getDb } from "../db/index";
import type {
  CareLog,
  CreateCareLogInput,
  CreateMedicationInput,
  CreatePetInput,
  CreateUserInput,
  LoginInput,
  SignupInput,
  UpdateMedicationInput,
  UpdatePetInput,
  UpdateVaccinationInput,
  User,
  Vaccination,
  Medication,
  Pet,
  Session,
} from "../types";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function parseParams(pathname: string, pattern: string): Record<string, string> | null {
  const pathParts = pathname.replace(/\/$/, "").split("/");
  const patternParts = pattern.split("/");
  if (pathParts.length !== patternParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(":")) {
      params[patternParts[i].slice(1)] = pathParts[i];
    } else if (patternParts[i] !== pathParts[i]) {
      return null;
    }
  }
  return params;
}

// ---------- Auth Helper ----------

function getUserId(req: Request): string | null {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  if (!token) return null;
  const db = getDb();
  const session = db.query("SELECT user_id FROM sessions WHERE id = ?").get(token) as { user_id: string } | null;
  return session?.user_id ?? null;
}

// ---------- Users & Auth ----------

async function createUser(req: Request): Promise<Response> {
  const body: CreateUserInput = await req.json();
  const db = getDb();
  if (!body.name || !body.email) {
    return json({ error: "name and email are required" }, 400);
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    db.run(
      "INSERT INTO users (id, name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
      [id, body.name, body.email, now, now],
    );
    const user = db.query("SELECT * FROM users WHERE id = ?").get(id) as User | null;
    return json(user, 201);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    if (msg.includes("UNIQUE")) {
      return json({ error: "Email already exists" }, 409);
    }
    return json({ error: msg }, 500);
  }
}

async function signup(req: Request): Promise<Response> {
  const body: SignupInput = await req.json();
  const db = getDb();
  if (!body.name || !body.email || !body.password) {
    return json({ error: "name, email, and password are required" }, 400);
  }
  if (body.password.length < 6) {
    return json({ error: "Password must be at least 6 characters" }, 400);
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = Bun.password.hashSync(body.password);
  try {
    db.run(
      "INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      [id, body.name, body.email, passwordHash, now, now],
    );
    const user = db.query("SELECT id, name, email, created_at, updated_at FROM users WHERE id = ?").get(id) as User | null;
    // Create session token
    const token = crypto.randomUUID();
    db.run("INSERT INTO sessions (id, user_id) VALUES (?, ?)", [token, id]);
    return json({ user, token }, 201);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    if (msg.includes("UNIQUE")) {
      return json({ error: "Email already exists" }, 409);
    }
    return json({ error: msg }, 500);
  }
}

async function login(req: Request): Promise<Response> {
  const body: LoginInput = await req.json();
  const db = getDb();
  if (!body.email || !body.password) {
    return json({ error: "email and password are required" }, 400);
  }
  const user = db.query("SELECT * FROM users WHERE email = ?").get(body.email) as (User & { password_hash: string | null }) | null;
  if (!user) {
    return json({ error: "Invalid email or password" }, 401);
  }
  if (!user.password_hash) {
    return json({ error: "Account has no password set. Please sign up again." }, 401);
  }
  const valid = Bun.password.verifySync(body.password, user.password_hash);
  if (!valid) {
    return json({ error: "Invalid email or password" }, 401);
  }
  // Create session token
  const token = crypto.randomUUID();
  db.run("INSERT INTO sessions (id, user_id) VALUES (?, ?)", [token, user.id]);
  const { password_hash: _, ...safeUser } = user;
  return json({ user: safeUser, token });
}

async function logout(req: Request): Promise<Response> {
  const body: { token: string } = await req.json();
  if (!body.token) return json({ error: "token is required" }, 400);
  const db = getDb();
  db.run("DELETE FROM sessions WHERE id = ?", [body.token]);
  return json({ success: true });
}

async function getMe(req: Request): Promise<Response> {
  const userId = getUserId(req);
  if (!userId) return json({ error: "Unauthorized" }, 401);
  const db = getDb();
  const user = db.query("SELECT id, name, email, created_at, updated_at FROM users WHERE id = ?").get(userId) as User | null;
  if (!user) return json({ error: "User not found" }, 404);
  return json(user);
}

// ---------- Pets ----------

async function listPets(req: Request): Promise<Response> {
  const url = new URL(req.url);
  let userId = url.searchParams.get("userId");
  // Fall back to Bearer token
  if (!userId) userId = getUserId(req);
  const db = getDb();
  if (!userId) {
    return json({ error: "userId query parameter or Authorization header is required" }, 400);
  }
  const pets = db
    .query("SELECT * FROM pets WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as Pet[];
  return json(pets);
}

async function createPet(req: Request): Promise<Response> {
  const body: CreatePetInput = await req.json();
  const db = getDb();
  let userId = body.user_id;
  // Fall back to Bearer token
  if (!userId) userId = getUserId(req);
  if (!userId || !body.name || !body.species) {
    return json({ error: "user_id, name, and species are required" }, 400);
  }
  const now = new Date().toISOString();
  const result = db.run(
    `INSERT INTO pets (user_id, name, species, breed, weight_kg, age_years, photo_url, microchip_id, insurance_policy, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId, body.name, body.species,
      body.breed ?? null, body.weight_kg ?? null, body.age_years ?? null,
      body.photo_url ?? null, body.microchip_id ?? null,
      body.insurance_policy ?? null, body.notes ?? null,
      now, now,
    ],
  );
  const pet = db.query("SELECT * FROM pets WHERE id = ?").get(Number(result.lastInsertRowid)) as Pet | null;
  return json(pet, 201);
}

async function updatePet(req: Request, petId: number): Promise<Response> {
  const body: UpdatePetInput = await req.json();
  const db = getDb();
  const existing = db.query("SELECT * FROM pets WHERE id = ?").get(petId) as Pet | null;
  if (!existing) return json({ error: "Pet not found" }, 404);
  const now = new Date().toISOString();
  db.run(
    `UPDATE pets SET name=?, species=?, breed=?, weight_kg=?, age_years=?,
     photo_url=?, microchip_id=?, insurance_policy=?, notes=?, updated_at=?
     WHERE id=?`,
    [
      body.name ?? existing.name, body.species ?? existing.species,
      body.breed !== undefined ? body.breed : existing.breed,
      body.weight_kg !== undefined ? body.weight_kg : existing.weight_kg,
      body.age_years !== undefined ? body.age_years : existing.age_years,
      body.photo_url !== undefined ? body.photo_url : existing.photo_url,
      body.microchip_id !== undefined ? body.microchip_id : existing.microchip_id,
      body.insurance_policy !== undefined ? body.insurance_policy : existing.insurance_policy,
      body.notes !== undefined ? body.notes : existing.notes,
      now, petId,
    ],
  );
  const updated = db.query("SELECT * FROM pets WHERE id = ?").get(petId) as Pet | null;
  return json(updated);
}

async function deletePet(petId: number): Promise<Response> {
  const db = getDb();
  const existing = db.query("SELECT * FROM pets WHERE id = ?").get(petId) as Pet | null;
  if (!existing) return json({ error: "Pet not found" }, 404);
  db.run("DELETE FROM pets WHERE id = ?", [petId]);
  return json({ success: true });
}

// ---------- Vaccinations ----------

async function listVaccinations(petId: number): Promise<Response> {
  const db = getDb();
  const pet = db.query("SELECT id FROM pets WHERE id = ?").get(petId) as Pet | null;
  if (!pet) return json({ error: "Pet not found" }, 404);
  const vax = db
    .query("SELECT * FROM vaccinations WHERE pet_id = ? ORDER BY date_administered DESC")
    .all(petId) as Vaccination[];
  return json(vax);
}

async function createVaccination(req: Request, petId: number): Promise<Response> {
  const body: CreateVaccinationInput = await req.json();
  const db = getDb();
  const pet = db.query("SELECT id FROM pets WHERE id = ?").get(petId) as Pet | null;
  if (!pet) return json({ error: "Pet not found" }, 404);
  if (!body.name || !body.date_administered) {
    return json({ error: "name and date_administered are required" }, 400);
  }
  const result = db.run(
    "INSERT INTO vaccinations (pet_id, name, date_administered, expiry_date, notes) VALUES (?, ?, ?, ?, ?)",
    [petId, body.name, body.date_administered, body.expiry_date ?? null, body.notes ?? null],
  );
  const vax = db.query("SELECT * FROM vaccinations WHERE id = ?").get(Number(result.lastInsertRowid)) as Vaccination | null;
  return json(vax, 201);
}

async function updateVaccination(req: Request, vaxId: number): Promise<Response> {
  const body: UpdateVaccinationInput = await req.json();
  const db = getDb();
  const existing = db.query("SELECT * FROM vaccinations WHERE id = ?").get(vaxId) as Vaccination | null;
  if (!existing) return json({ error: "Vaccination not found" }, 404);
  db.run(
    "UPDATE vaccinations SET name=?, date_administered=?, expiry_date=?, notes=? WHERE id=?",
    [
      body.name ?? existing.name,
      body.date_administered ?? existing.date_administered,
      body.expiry_date !== undefined ? body.expiry_date : existing.expiry_date,
      body.notes !== undefined ? body.notes : existing.notes,
      vaxId,
    ],
  );
  const updated = db.query("SELECT * FROM vaccinations WHERE id = ?").get(vaxId) as Vaccination | null;
  return json(updated);
}

async function deleteVaccination(vaxId: number): Promise<Response> {
  const db = getDb();
  const existing = db.query("SELECT * FROM vaccinations WHERE id = ?").get(vaxId) as Vaccination | null;
  if (!existing) return json({ error: "Vaccination not found" }, 404);
  db.run("DELETE FROM vaccinations WHERE id = ?", [vaxId]);
  return json({ success: true });
}

// ---------- Medications ----------

async function listMedications(petId: number): Promise<Response> {
  const db = getDb();
  const pet = db.query("SELECT id FROM pets WHERE id = ?").get(petId) as Pet | null;
  if (!pet) return json({ error: "Pet not found" }, 404);
  const meds = db
    .query("SELECT * FROM medications WHERE pet_id = ? ORDER BY created_at DESC")
    .all(petId) as Medication[];
  return json(meds);
}

async function createMedication(req: Request, petId: number): Promise<Response> {
  const body: CreateMedicationInput = await req.json();
  const db = getDb();
  const pet = db.query("SELECT id FROM pets WHERE id = ?").get(petId) as Pet | null;
  if (!pet) return json({ error: "Pet not found" }, 404);
  if (!body.name || !body.dosage || !body.frequency || !body.start_date) {
    return json({ error: "name, dosage, frequency, and start_date are required" }, 400);
  }
  const result = db.run(
    "INSERT INTO medications (pet_id, name, dosage, frequency, start_date, end_date, is_active, notes) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
    [petId, body.name, body.dosage, body.frequency, body.start_date, body.end_date ?? null, body.notes ?? null],
  );
  const med = db.query("SELECT * FROM medications WHERE id = ?").get(Number(result.lastInsertRowid)) as Medication | null;
  return json(med, 201);
}

async function updateMedication(req: Request, medId: number): Promise<Response> {
  const body: UpdateMedicationInput = await req.json();
  const db = getDb();
  const existing = db.query("SELECT * FROM medications WHERE id = ?").get(medId) as Medication | null;
  if (!existing) return json({ error: "Medication not found" }, 404);
  db.run(
    "UPDATE medications SET name=?, dosage=?, frequency=?, start_date=?, end_date=?, is_active=?, notes=? WHERE id=?",
    [
      body.name ?? existing.name,
      body.dosage ?? existing.dosage,
      body.frequency ?? existing.frequency,
      body.start_date ?? existing.start_date,
      body.end_date !== undefined ? body.end_date : existing.end_date,
      body.is_active !== undefined ? (body.is_active ? 1 : 0) : (existing.is_active ? 1 : 0),
      body.notes !== undefined ? body.notes : existing.notes,
      medId,
    ],
  );
  const updated = db.query("SELECT * FROM medications WHERE id = ?").get(medId) as Medication | null;
  return json(updated);
}

async function toggleMedication(medId: number): Promise<Response> {
  const db = getDb();
  const existing = db.query("SELECT * FROM medications WHERE id = ?").get(medId) as Medication | null;
  if (!existing) return json({ error: "Medication not found" }, 404);
  const newActive = existing.is_active ? 0 : 1;
  db.run("UPDATE medications SET is_active = ? WHERE id = ?", [newActive, medId]);
  const updated = db.query("SELECT * FROM medications WHERE id = ?").get(medId) as Medication | null;
  return json(updated);
}

async function deleteMedication(medId: number): Promise<Response> {
  const db = getDb();
  const existing = db.query("SELECT * FROM medications WHERE id = ?").get(medId) as Medication | null;
  if (!existing) return json({ error: "Medication not found" }, 404);
  db.run("DELETE FROM medications WHERE id = ?", [medId]);
  return json({ success: true });
}

// ---------- Care Logs ----------

async function listCareLogs(req: Request, petId: number): Promise<Response> {
  const url = new URL(req.url);
  const typeFilter = url.searchParams.get("type");
  const todayOnly = url.searchParams.get("today") === "true";
  const limitParam = url.searchParams.get("limit");
  const db = getDb();
  const pet = db.query("SELECT id FROM pets WHERE id = ?").get(petId) as Pet | null;
  if (!pet) return json({ error: "Pet not found" }, 404);

  const conditions: string[] = ["pet_id = ?"];
  const params: (number | string)[] = [petId];

  if (typeFilter) {
    conditions.push("type = ?");
    params.push(typeFilter);
  }

  if (todayOnly) {
    conditions.push("date(logged_at) = date('now')");
  }

  let query = `SELECT * FROM care_logs WHERE ${conditions.join(" AND ")} ORDER BY logged_at DESC`;

  if (limitParam) {
    const limit = parseInt(limitParam, 10);
    if (!isNaN(limit) && limit > 0) {
      query += ` LIMIT ${limit}`;
    }
  }

  const logs = db.query(query).all(...params) as CareLog[];
  return json(logs);
}

async function createCareLog(req: Request, petId: number): Promise<Response> {
  const body: CreateCareLogInput = await req.json();
  const db = getDb();
  const pet = db.query("SELECT id FROM pets WHERE id = ?").get(petId) as Pet | null;
  if (!pet) return json({ error: "Pet not found" }, 404);
  if (!body.type || !body.description) {
    return json({ error: "type and description are required" }, 400);
  }
  const validTypes = ["feed", "walk", "behavior", "note"];
  if (!validTypes.includes(body.type)) {
    return json({ error: `type must be one of: ${validTypes.join(", ")}` }, 400);
  }
  const loggedAt = body.logged_at ?? new Date().toISOString();
  const result = db.run(
    "INSERT INTO care_logs (pet_id, type, description, amount, duration_minutes, logged_at) VALUES (?, ?, ?, ?, ?, ?)",
    [petId, body.type, body.description, body.amount ?? null, body.duration_minutes ?? null, loggedAt],
  );
  const log = db.query("SELECT * FROM care_logs WHERE id = ?").get(Number(result.lastInsertRowid)) as CareLog | null;
  return json(log, 201);
}

// ============================================
// Router
// ============================================

export async function handleApiRequest(req: Request): Promise<Response | null> {
  const url = new URL(req.url);
  const pathname = url.pathname;
  const method = req.method.toUpperCase();

  if (!pathname.startsWith("/api/")) return null;

  // POST /api/auth/signup
  if (method === "POST" && pathname === "/api/auth/signup") {
    return signup(req);
  }
  // POST /api/auth/login
  if (method === "POST" && pathname === "/api/auth/login") {
    return login(req);
  }
  // POST /api/auth/logout
  if (method === "POST" && pathname === "/api/auth/logout") {
    return logout(req);
  }
  // GET /api/auth/me
  if (method === "GET" && pathname === "/api/auth/me") {
    return getMe(req);
  }

  // POST /api/users
  if (method === "POST" && pathname === "/api/users") {
    return createUser(req);
  }

  // GET /api/pets?userId=...
  if (method === "GET" && pathname === "/api/pets") {
    return listPets(req);
  }
  // POST /api/pets
  if (method === "POST" && pathname === "/api/pets") {
    return createPet(req);
  }

  // PUT /api/pets/:id
  let m = parseParams(pathname, "/api/pets/:id");
  if (m && method === "PUT") return updatePet(req, Number(m.id));
  if (m && method === "DELETE") return deletePet(Number(m.id));

  // GET/POST /api/pets/:id/vaccinations
  m = parseParams(pathname, "/api/pets/:id/vaccinations");
  if (m && method === "GET") return listVaccinations(Number(m.id));
  if (m && method === "POST") return createVaccination(req, Number(m.id));

  // GET/POST /api/pets/:id/medications
  m = parseParams(pathname, "/api/pets/:id/medications");
  if (m && method === "GET") return listMedications(Number(m.id));
  if (m && method === "POST") return createMedication(req, Number(m.id));

  // GET/POST /api/pets/:id/care-logs
  m = parseParams(pathname, "/api/pets/:id/care-logs");
  if (m && method === "GET") return listCareLogs(req, Number(m.id));
  if (m && method === "POST") return createCareLog(req, Number(m.id));

  // PUT/DELETE /api/vaccinations/:id
  m = parseParams(pathname, "/api/vaccinations/:id");
  if (m && method === "PUT") return updateVaccination(req, Number(m.id));
  if (m && method === "DELETE") return deleteVaccination(Number(m.id));

  // PUT/DELETE /api/medications/:id
  m = parseParams(pathname, "/api/medications/:id");
  if (m && method === "PUT") return updateMedication(req, Number(m.id));
  if (m && method === "DELETE") return deleteMedication(Number(m.id));

  // PUT /api/medications/:id/toggle
  m = parseParams(pathname, "/api/medications/:id/toggle");
  if (m && method === "PUT") return toggleMedication(Number(m.id));

  // Unknown API route
  return json({ error: "Not found" }, 404);
}
