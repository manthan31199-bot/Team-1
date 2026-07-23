// ============================================
// PetPal — Shared TypeScript interfaces
// ============================================

export interface User {
  id: string; // TEXT UUID
  name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface Pet {
  id: number;
  user_id: string;
  name: string;
  species: string;
  breed: string | null;
  weight_kg: number | null;
  age_years: number | null;
  photo_url: string | null;
  microchip_id: string | null;
  insurance_policy: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Vaccination {
  id: number;
  pet_id: number;
  name: string;
  date_administered: string;
  expiry_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface Medication {
  id: number;
  pet_id: number;
  name: string;
  dosage: string;
  frequency: string;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
}

export type CareLogType = "feed" | "walk" | "behavior" | "note";

export interface CareLog {
  id: number;
  pet_id: number;
  type: CareLogType;
  description: string;
  amount: string | null;
  duration_minutes: number | null;
  logged_at: string;
  created_at: string;
}

// Request/response types for API
export interface Session {
  id: string;
  user_id: string;
  created_at: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password?: string;
}

export interface SignupInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreatePetInput {
  user_id: string;
  name: string;
  species: string;
  breed?: string;
  weight_kg?: number;
  age_years?: number;
  photo_url?: string;
  microchip_id?: string;
  insurance_policy?: string;
  notes?: string;
}

export interface UpdatePetInput {
  name?: string;
  species?: string;
  breed?: string | null;
  weight_kg?: number | null;
  age_years?: number | null;
  photo_url?: string | null;
  microchip_id?: string | null;
  insurance_policy?: string | null;
  notes?: string | null;
}

export interface CreateVaccinationInput {
  name: string;
  date_administered: string;
  expiry_date?: string;
  notes?: string;
}

export interface UpdateVaccinationInput {
  name?: string;
  date_administered?: string;
  expiry_date?: string | null;
  notes?: string | null;
}

export interface CreateMedicationInput {
  name: string;
  dosage: string;
  frequency: string;
  start_date: string;
  end_date?: string;
  notes?: string;
}

export interface UpdateMedicationInput {
  name?: string;
  dosage?: string;
  frequency?: string;
  start_date?: string;
  end_date?: string | null;
  is_active?: boolean;
  notes?: string | null;
}

export interface CreateCareLogInput {
  type: CareLogType;
  description: string;
  amount?: string;
  duration_minutes?: number;
  logged_at?: string;
}
