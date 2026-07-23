import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CreatePetInput, Pet, UpdatePetInput } from "../types";
import { Button } from "./Button";

const SPECIES_OPTIONS = ["Dog", "Cat", "Bird", "Rabbit", "Reptile", "Other"] as const;

interface AddPetModalProps {
  open: boolean;
  onClose: () => void;
  /** Called with pet data when form is submitted */
  onSubmit: (data: CreatePetInput | UpdatePetInput) => Promise<void>;
  /** If provided, modal is in edit mode */
  editPet?: Pet | null;
}

export function AddPetModal({ open, onClose, onSubmit, editPet }: AddPetModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<string>("Dog");
  const [breed, setBreed] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [ageYears, setAgeYears] = useState("");
  const [microchipId, setMicrochipId] = useState("");
  const [insurancePolicy, setInsurancePolicy] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEdit = !!editPet;

  // Populate fields when editing
  useEffect(() => {
    if (editPet) {
      setName(editPet.name);
      setSpecies(editPet.species);
      setBreed(editPet.breed ?? "");
      setWeightKg(editPet.weight_kg != null ? String(editPet.weight_kg) : "");
      setAgeYears(editPet.age_years != null ? String(editPet.age_years) : "");
      setMicrochipId(editPet.microchip_id ?? "");
      setInsurancePolicy(editPet.insurance_policy ?? "");
      setNotes(editPet.notes ?? "");
      setPhotoUrl(editPet.photo_url ?? null);
    } else {
      resetForm();
    }
  }, [editPet, open]);

  // Control dialog open/close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else {
      if (dialog.open) dialog.close();
    }
  }, [open]);

  function resetForm() {
    setName("");
    setSpecies("Dog");
    setBreed("");
    setWeightKg("");
    setAgeYears("");
    setMicrochipId("");
    setInsurancePolicy("");
    setNotes("");
    setPhotoUrl(null);
    setError(null);
  }

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Pet name is required.");
      return;
    }
    if (!species) {
      setError("Species is required.");
      return;
    }

    setSubmitting(true);
    try {
      const data: CreatePetInput | UpdatePetInput = {
        name: name.trim(),
        species,
        breed: breed.trim() || undefined,
        weight_kg: weightKg ? parseFloat(weightKg) : undefined,
        age_years: ageYears ? parseInt(ageYears, 10) : undefined,
        photo_url: photoUrl ?? undefined,
        microchip_id: microchipId.trim() || undefined,
        insurance_policy: insurancePolicy.trim() || undefined,
        notes: notes.trim() || undefined,
      };
      await onSubmit(data);
      resetForm();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  function handleCancel() {
    resetForm();
    onClose();
  }

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      onClose={handleCancel}
      className="fixed inset-0 z-50 m-auto max-h-[90dvh] w-full max-w-md rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm open:flex open:flex-col"
    >
      <div className="flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="text-lg font-bold text-text-primary">
            {isEdit ? "Edit Pet" : "Add a Pet"}
          </h2>
          <button
            type="button"
            onClick={handleCancel}
            className="flex h-8 w-8 items-center justify-center rounded-full text-text-muted hover:bg-gray-100 transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <form
          id="add-pet-form"
          onSubmit={handleSubmit}
          className="overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Photo upload */}
          <div className="flex flex-col items-center gap-2">
            <label className="cursor-pointer group">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Pet photo"
                  className="h-24 w-24 rounded-full object-cover border-2 border-primary-200"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary-50 border-2 border-dashed border-primary-300 text-2xl group-hover:bg-primary-100 transition-colors">
                  {species === "Dog" ? "🐕" : species === "Cat" ? "🐱" : species === "Bird" ? "🐦" : species === "Rabbit" ? "🐰" : species === "Reptile" ? "🦎" : "🐾"}
                </div>
              )}
              <span className="block text-xs text-center text-primary-600 mt-1 font-medium">
                {photoUrl ? "Change photo" : "Add photo"}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
          </div>

          {/* Name */}
          <div>
            <label
              htmlFor="pet-name"
              className="block text-sm font-medium text-text-primary mb-1"
            >
              Name <span className="text-danger">*</span>
            </label>
            <input
              id="pet-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Buddy"
              required
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-1 focus:ring-primary-400 placeholder:text-text-muted"
            />
          </div>

          {/* Species */}
          <div>
            <label
              htmlFor="pet-species"
              className="block text-sm font-medium text-text-primary mb-1"
            >
              Species <span className="text-danger">*</span>
            </label>
            <select
              id="pet-species"
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm bg-white focus:border-primary-400 focus:outline-none focus:ring-1 focus:ring-primary-400"
            >
              {SPECIES_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Breed */}
          <div>
            <label
              htmlFor="pet-breed"
              className="block text-sm font-medium text-text-primary mb-1"
            >
              Breed
            </label>
            <input
              id="pet-breed"
              type="text"
              value={breed}
              onChange={(e) => setBreed(e.target.value)}
              placeholder="e.g. Labrador"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-1 focus:ring-primary-400 placeholder:text-text-muted"
            />
          </div>

          {/* Weight + Age row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="pet-weight"
                className="block text-sm font-medium text-text-primary mb-1"
              >
                Weight (kg)
              </label>
              <input
                id="pet-weight"
                type="number"
                step="0.1"
                min="0"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="0.0"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-1 focus:ring-primary-400 placeholder:text-text-muted"
              />
            </div>
            <div>
              <label
                htmlFor="pet-age"
                className="block text-sm font-medium text-text-primary mb-1"
              >
                Age (years)
              </label>
              <input
                id="pet-age"
                type="number"
                step="1"
                min="0"
                value={ageYears}
                onChange={(e) => setAgeYears(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-1 focus:ring-primary-400 placeholder:text-text-muted"
              />
            </div>
          </div>

          {/* Microchip ID */}
          <div>
            <label
              htmlFor="pet-microchip"
              className="block text-sm font-medium text-text-primary mb-1"
            >
              Microchip ID
            </label>
            <input
              id="pet-microchip"
              type="text"
              value={microchipId}
              onChange={(e) => setMicrochipId(e.target.value)}
              placeholder="e.g. 9810200..."
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-1 focus:ring-primary-400 placeholder:text-text-muted"
            />
          </div>

          {/* Insurance */}
          <div>
            <label
              htmlFor="pet-insurance"
              className="block text-sm font-medium text-text-primary mb-1"
            >
              Insurance Policy
            </label>
            <input
              id="pet-insurance"
              type="text"
              value={insurancePolicy}
              onChange={(e) => setInsurancePolicy(e.target.value)}
              placeholder="e.g. Trupanion #12345"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-1 focus:ring-primary-400 placeholder:text-text-muted"
            />
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="pet-notes"
              className="block text-sm font-medium text-text-primary mb-1"
            >
              Notes
            </label>
            <textarea
              id="pet-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any special notes about your pet..."
              rows={3}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-1 focus:ring-primary-400 placeholder:text-text-muted resize-none"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-danger-light px-3 py-2 text-sm text-danger">
              {error}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center gap-3 border-t border-gray-100 px-5 py-4">
          <Button
            type="button"
            variant="secondary"
            onClick={handleCancel}
            fullWidth
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-pet-form"
            disabled={submitting}
            fullWidth
          >
            {submitting ? "Saving…" : isEdit ? "Save Changes" : "Add Pet"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
