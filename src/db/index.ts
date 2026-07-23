// ============================================
// PetPal Database — Singleton SQLite connection
// ============================================
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, MIGRATION_SQL } from "./schema";

let db: Database | null = null;

export function getDb(): Database {
  if (!db) {
    // Store the SQLite file in the project root (git-ignored)
    db = new Database("petpal.db", { create: true });

    // Enable WAL mode for better concurrent read performance
    db.exec("PRAGMA journal_mode=WAL");
    db.exec("PRAGMA foreign_keys=ON");

    // Run migrations on first access
    db.exec(SCHEMA_SQL);

    // Run migration for password_hash (ignore if column already exists)
    try { db.exec(MIGRATION_SQL); } catch { /* column already exists */ }
  }
  return db;
}

/**
 * Close the database connection. Useful for seed scripts
 * and tests where we want a clean exit.
 */
export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}
