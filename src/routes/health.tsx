import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Layout } from "~/components/Layout";
import { Card } from "~/components/Card";
import { ErrorCard } from "~/components/ErrorCard";
import { Badge } from "~/components/Badge";
import { Button } from "~/components/Button";
import { usePets } from "~/contexts/PetContext";
import type {
  Vaccination,
  Medication,
  CreateVaccinationInput,
  CreateMedicationInput,
} from "../types";

// ============================================
// Helpers
// ============================================

type VaxStatus = "overdue" | "expiring-soon" | "due-soon" | "current" | "no-expiry";

interface VaxStatusInfo {
  status: VaxStatus;
  label: string;
  variant: "danger" | "warning" | "info" | "success" | "neutral";
  borderClass: string;
}

function getVaccinationStatus(expiryDate: string | null): VaxStatusInfo {
  if (!expiryDate) {
    return {
      status: "no-expiry",
      label: "No Expiry",
      variant: "neutral",
      borderClass: "border-l-gray-400",
    };
  }
  const now = new Date();
  const expiry = new Date(expiryDate);
  const diffMs = expiry.getTime() - now.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  if (diffDays < 0) {
    return {
      status: "overdue",
      label: "Overdue",
      variant: "danger",
      borderClass: "border-l-danger",
    };
  }
  if (diffDays <= 30) {
    return {
      status: "expiring-soon",
      label: "Expiring Soon",
      variant: "warning",
      borderClass: "border-l-warning",
    };
  }
  if (diffDays <= 90) {
    return {
      status: "due-soon",
      label: "Due Soon",
      variant: "info",
      borderClass: "border-l-accent-400",
    };
  }
  return {
    status: "current",
    label: "Current",
    variant: "success",
    borderClass: "border-l-success",
  };
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function toDateInputValue(dateStr: string | null): string {
  if (!dateStr) return "";
  return dateStr.split("T")[0];
}

const SPECIES_EMOJI: Record<string, string> = {
  Dog: "🐕",
  Cat: "🐱",
  Bird: "🐦",
  Rabbit: "🐰",
  Reptile: "🦎",
  Other: "🐾",
};

// ============================================
// Modal component (inline)
// ============================================

function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/40" />
      <div
        className="relative bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full sm:max-w-md max-h-[85vh] overflow-y-auto p-5 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-text-primary">{title}</h3>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-text-primary text-xl leading-none p-1"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ============================================
// Confirm Dialog
// ============================================

function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  danger,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/40" />
      <div
        className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm p-5 mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-text-primary mb-2">{title}</h3>
        <p className="text-sm text-text-secondary mb-5">{message}</p>
        <div className="flex gap-3 justify-end">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel ?? "Confirm"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Vaccination Form
// ============================================

function VaccinationForm({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial?: Vaccination | null;
  onSave: (data: CreateVaccinationInput) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [dateAdministered, setDateAdministered] = useState(
    toDateInputValue(initial?.date_administered ?? null),
  );
  const [expiryDate, setExpiryDate] = useState(
    toDateInputValue(initial?.expiry_date ?? null),
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim(),
      date_administered: dateAdministered,
      expiry_date: expiryDate || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          Vaccine Name <span className="text-danger">*</span>
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
          placeholder="e.g., Rabies, DHPP"
          required
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          Date Administered <span className="text-danger">*</span>
        </label>
        <input
          type="date"
          value={dateAdministered}
          onChange={(e) => setDateAdministered(e.target.value)}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
          required
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          Expiry Date <span className="text-text-muted font-normal">(optional)</span>
        </label>
        <input
          type="date"
          value={expiryDate}
          onChange={(e) => setExpiryDate(e.target.value)}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          Notes <span className="text-text-muted font-normal">(optional)</span>
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent resize-none"
          placeholder="e.g., 3-year vaccine, vet name..."
        />
      </div>
      <div className="flex gap-3 justify-end pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || !name.trim() || !dateAdministered}>
          {saving ? "Saving..." : initial ? "Update" : "Add Vaccine"}
        </Button>
      </div>
    </form>
  );
}

// ============================================
// Medication Form
// ============================================

const FREQUENCY_OPTIONS = [
  "daily",
  "twice daily",
  "once weekly",
  "biweekly",
  "monthly",
] as const;

function MedicationForm({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial?: Medication | null;
  onSave: (data: CreateMedicationInput) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [dosage, setDosage] = useState(initial?.dosage ?? "");
  const [frequency, setFrequency] = useState<string>(
    initial?.frequency ?? "daily",
  );
  const [startDate, setStartDate] = useState(
    toDateInputValue(initial?.start_date ?? null),
  );
  const [endDate, setEndDate] = useState(
    toDateInputValue(initial?.end_date ?? null),
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim(),
      dosage: dosage.trim(),
      frequency,
      start_date: startDate,
      end_date: endDate || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          Medication Name <span className="text-danger">*</span>
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
          placeholder="e.g., Apoquel, Heartgard"
          required
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          Dosage <span className="text-danger">*</span>
        </label>
        <input
          type="text"
          value={dosage}
          onChange={(e) => setDosage(e.target.value)}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
          placeholder="e.g., 16mg, 1 tablet"
          required
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          Frequency <span className="text-danger">*</span>
        </label>
        <select
          value={frequency}
          onChange={(e) => setFrequency(e.target.value)}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent bg-white"
          required
        >
          {FREQUENCY_OPTIONS.map((f) => (
            <option key={f} value={f}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            Start Date <span className="text-danger">*</span>
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text-primary mb-1">
            End Date <span className="text-text-muted font-normal">(optional)</span>
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
          />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-text-primary mb-1">
          Notes <span className="text-text-muted font-normal">(optional)</span>
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent resize-none"
          placeholder="e.g., Give with food..."
        />
      </div>
      <div className="flex gap-3 justify-end pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={
            saving ||
            !name.trim() ||
            !dosage.trim() ||
            !startDate
          }
        >
          {saving ? "Saving..." : initial ? "Update" : "Add Medication"}
        </Button>
      </div>
    </form>
  );
}

// ============================================
// Toggle Switch
// ============================================

function ToggleSwitch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:ring-offset-2 ${
        checked ? "bg-success" : "bg-gray-300"
      } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

// ============================================
// Main Page Component
// ============================================

export const Route = createFileRoute("/health")({
  component: HealthHub,
});

function HealthHub() {
  const { activePet, activePetId, loading: petLoading } = usePets();

  // --- Vaccination state ---
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [vaxLoading, setVaxLoading] = useState(false);
  const [vaxError, setVaxError] = useState(false);
  const [showVaxForm, setShowVaxForm] = useState(false);
  const [editingVax, setEditingVax] = useState<Vaccination | null>(null);
  const [vaxSaving, setVaxSaving] = useState(false);
  const [deleteVaxTarget, setDeleteVaxTarget] = useState<Vaccination | null>(null);

  // --- Medication state ---
  const [medications, setMedications] = useState<Medication[]>([]);
  const [medLoading, setMedLoading] = useState(false);
  const [medError, setMedError] = useState(false);
  const [showMedForm, setShowMedForm] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [medSaving, setMedSaving] = useState(false);
  const [deleteMedTarget, setDeleteMedTarget] = useState<Medication | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // --- Fetch ---
  const fetchVaccinations = useCallback(async () => {
    if (!activePetId) {
      setVaccinations([]);
      setVaxError(false);
      return;
    }
    setVaxLoading(true);
    setVaxError(false);
    try {
      const res = await fetch(`/api/pets/${activePetId}/vaccinations`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data: Vaccination[] = await res.json();
      setVaccinations(data);
    } catch (err) {
      console.error(err);
      setVaxError(true);
    } finally {
      setVaxLoading(false);
    }
  }, [activePetId]);

  const fetchMedications = useCallback(async () => {
    if (!activePetId) {
      setMedications([]);
      setMedError(false);
      return;
    }
    setMedLoading(true);
    setMedError(false);
    try {
      const res = await fetch(`/api/pets/${activePetId}/medications`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data: Medication[] = await res.json();
      setMedications(data);
    } catch (err) {
      console.error(err);
      setMedError(true);
    } finally {
      setMedLoading(false);
    }
  }, [activePetId]);

  useEffect(() => {
    fetchVaccinations();
    fetchMedications();
  }, [fetchVaccinations, fetchMedications]);

  // --- Computed stats ---
  const vaxStats = useMemo(() => {
    let overdue = 0;
    let expiringSoon = 0;
    let dueSoon = 0;
    let current = 0;
    for (const v of vaccinations) {
      const s = getVaccinationStatus(v.expiry_date);
      if (s.status === "overdue") overdue++;
      else if (s.status === "expiring-soon") expiringSoon++;
      else if (s.status === "due-soon") dueSoon++;
      else if (s.status === "current") current++;
    }
    return { total: vaccinations.length, overdue, expiringSoon, dueSoon, current };
  }, [vaccinations]);

  const hasAttention = vaxStats.overdue > 0 || vaxStats.expiringSoon > 0;
  const allClear = vaxStats.total > 0 && !hasAttention;

  // --- Vaccination CRUD ---
  const handleAddVax = async (data: CreateVaccinationInput) => {
    if (!activePetId) return;
    setVaxSaving(true);
    try {
      const res = await fetch(`/api/pets/${activePetId}/vaccinations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to add");
      setShowVaxForm(false);
      await fetchVaccinations();
    } catch (err) {
      console.error(err);
    } finally {
      setVaxSaving(false);
    }
  };

  const handleEditVax = async (data: CreateVaccinationInput) => {
    if (!editingVax) return;
    setVaxSaving(true);
    try {
      const res = await fetch(`/api/vaccinations/${editingVax.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      setEditingVax(null);
      await fetchVaccinations();
    } catch (err) {
      console.error(err);
    } finally {
      setVaxSaving(false);
    }
  };

  const handleDeleteVax = async () => {
    if (!deleteVaxTarget) return;
    try {
      const res = await fetch(`/api/vaccinations/${deleteVaxTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      setDeleteVaxTarget(null);
      await fetchVaccinations();
    } catch (err) {
      console.error(err);
    }
  };

  // --- Medication CRUD ---
  const handleAddMed = async (data: CreateMedicationInput) => {
    if (!activePetId) return;
    setMedSaving(true);
    try {
      const res = await fetch(`/api/pets/${activePetId}/medications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to add");
      setShowMedForm(false);
      await fetchMedications();
    } catch (err) {
      console.error(err);
    } finally {
      setMedSaving(false);
    }
  };

  const handleEditMed = async (data: CreateMedicationInput) => {
    if (!editingMed) return;
    setMedSaving(true);
    try {
      const res = await fetch(`/api/medications/${editingMed.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      setEditingMed(null);
      await fetchMedications();
    } catch (err) {
      console.error(err);
    } finally {
      setMedSaving(false);
    }
  };

  const handleToggleMed = async (med: Medication) => {
    // Prevent double-taps
    if (togglingId === med.id) return;
    setTogglingId(med.id);
    // Optimistic update
    const newActive = !med.is_active;
    setMedications((prev) =>
      prev.map((m) => (m.id === med.id ? { ...m, is_active: newActive } : m)),
    );
    try {
      const res = await fetch(`/api/medications/${med.id}/toggle`, {
        method: "PUT",
      });
      if (!res.ok) throw new Error("Failed to toggle");
      // Sync with server
      const updated: Medication = await res.json();
      setMedications((prev) =>
        prev.map((m) => (m.id === med.id ? updated : m)),
      );
    } catch (err) {
      console.error(err);
      // Revert on error
      setMedications((prev) =>
        prev.map((m) =>
          m.id === med.id ? { ...m, is_active: med.is_active } : m,
        ),
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteMed = async () => {
    if (!deleteMedTarget) return;
    try {
      const res = await fetch(`/api/medications/${deleteMedTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      setDeleteMedTarget(null);
      await fetchMedications();
    } catch (err) {
      console.error(err);
    }
  };

  const activeMedCount = medications.filter((m) => m.is_active).length;

  // If still loading pet context
  if (petLoading) {
    return (
      <Layout title="Health Hub">
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin h-8 w-8 border-4 border-primary-500 border-t-transparent rounded-full" />
        </div>
      </Layout>
    );
  }

  // No pet selected
  if (!activePet) {
    return (
      <Layout title="Health Hub">
        <div className="text-center py-16">
          <span className="text-5xl block mb-4">🐾</span>
          <h2 className="text-xl font-semibold text-text-primary mb-2">
            No Pet Selected
          </h2>
          <p className="text-sm text-text-secondary mb-4">
            Add a pet from the Home tab to start tracking their health.
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Health Hub">
      <div className="space-y-5">
        {/* ============================================
            Health Summary Card
            ============================================ */}
        <Card
          className={`border-l-4 ${
            hasAttention
              ? "border-l-warning"
              : allClear
                ? "border-l-success"
                : "border-l-gray-300"
          } ${
            hasAttention
              ? "bg-warning-light/30"
              : allClear
                ? "bg-success-light/30"
                : "bg-gray-50"
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="text-3xl">
              {SPECIES_EMOJI[activePet.species] ?? "🐾"}
            </span>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-text-primary truncate">
                {activePet.name}'s Health
              </h3>
              <p className="text-sm text-text-secondary mt-0.5">
                {vaxStats.total === 0 && activeMedCount === 0
                  ? "No health records yet. Add vaccines or medications to get started."
                  : hasAttention
                    ? [
                        vaxStats.overdue > 0 &&
                          `${vaxStats.overdue} vaccine${vaxStats.overdue > 1 ? "s" : ""} overdue`,
                        vaxStats.expiringSoon > 0 &&
                          `${vaxStats.expiringSoon} expiring soon`,
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : allClear
                      ? "All clear! 🎉"
                      : `${vaxStats.current} vaccine${vaxStats.current !== 1 ? "s" : ""} current`}
              </p>
              {/* Summary stats */}
              {vaxStats.total > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {vaxStats.overdue > 0 && (
                    <Badge variant="danger" dot>
                      {vaxStats.overdue} Overdue
                    </Badge>
                  )}
                  {vaxStats.expiringSoon > 0 && (
                    <Badge variant="warning" dot>
                      {vaxStats.expiringSoon} Expiring
                    </Badge>
                  )}
                  {vaxStats.dueSoon > 0 && (
                    <Badge variant="info" dot>
                      {vaxStats.dueSoon} Due Soon
                    </Badge>
                  )}
                  {vaxStats.current > 0 && (
                    <Badge variant="success" dot>
                      {vaxStats.current} Current
                    </Badge>
                  )}
                  {activeMedCount > 0 && (
                    <Badge variant="info">
                      💊 {activeMedCount} active med{activeMedCount > 1 ? "s" : ""}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* ============================================
            Vaccination Tracker
            ============================================ */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-text-primary text-sm flex items-center gap-2">
                💉 Vaccinations
              </h3>
              {vaxStats.total > 0 && (
                <p className="text-xs text-text-muted mt-0.5">
                  {vaxStats.total} total · {vaxStats.current} current
                  {vaxStats.overdue > 0 && ` · ${vaxStats.overdue} overdue`}
                </p>
              )}
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingVax(null);
                setShowVaxForm(true);
              }}
            >
              + Add
            </Button>
          </div>

          {vaxLoading ? (
            <div className="flex items-center justify-center py-10">
              <div className="animate-spin h-6 w-6 border-3 border-primary-500 border-t-transparent rounded-full" />
            </div>
          ) : vaxError ? (
            <ErrorCard
              message="Could not load vaccinations."
              onRetry={fetchVaccinations}
            />
          ) : vaccinations.length === 0 ? (
            <div className="text-center py-8 text-text-muted">
              <span className="text-3xl block mb-2">💉</span>
              <p className="text-sm">No vaccinations recorded yet</p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setEditingVax(null);
                  setShowVaxForm(true);
                }}
              >
                Add first vaccine
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {vaccinations.map((vax) => {
                const statusInfo = getVaccinationStatus(vax.expiry_date);
                return (
                  <div
                    key={vax.id}
                    className={`border-l-4 ${statusInfo.borderClass} bg-white rounded-lg p-3 shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition-shadow`}
                    onClick={() => {
                      setEditingVax(vax);
                      setShowVaxForm(true);
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-sm text-text-primary">
                          {vax.name}
                        </h4>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-text-secondary">
                          <span>
                            Given: {formatDate(vax.date_administered)}
                          </span>
                          {vax.expiry_date && (
                            <span>
                              Expires: {formatDate(vax.expiry_date)}
                            </span>
                          )}
                        </div>
                        {vax.notes && (
                          <p className="text-xs text-text-muted mt-1 truncate">
                            {vax.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Badge variant={statusInfo.variant} dot>
                          {statusInfo.label}
                        </Badge>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteVaxTarget(vax);
                          }}
                          className="text-text-muted hover:text-danger p-1 text-sm"
                          title="Delete"
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* ============================================
            Medication Manager
            ============================================ */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-text-primary text-sm flex items-center gap-2">
                💊 Medications
              </h3>
              {medications.length > 0 && (
                <p className="text-xs text-text-muted mt-0.5">
                  {activeMedCount} active · {medications.length - activeMedCount}{" "}
                  paused
                </p>
              )}
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingMed(null);
                setShowMedForm(true);
              }}
            >
              + Add
            </Button>
          </div>

          {medLoading ? (
            <div className="flex items-center justify-center py-10">
              <div className="animate-spin h-6 w-6 border-3 border-primary-500 border-t-transparent rounded-full" />
            </div>
          ) : medError ? (
            <ErrorCard
              message="Could not load medications."
              onRetry={fetchMedications}
            />
          ) : medications.length === 0 ? (
            <div className="text-center py-8 text-text-muted">
              <span className="text-3xl block mb-2">💊</span>
              <p className="text-sm">No medications recorded</p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setEditingMed(null);
                  setShowMedForm(true);
                }}
              >
                Add first medication
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {medications.map((med) => (
                <div
                  key={med.id}
                  className={`bg-white rounded-lg p-3 shadow-sm border ${
                    med.is_active
                      ? "border-l-4 border-l-success border-gray-100"
                      : "border-l-4 border-l-gray-300 border-gray-100"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="flex-1 min-w-0 cursor-pointer"
                      onClick={() => {
                        setEditingMed(med);
                        setShowMedForm(true);
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-sm text-text-primary">
                          {med.name}
                        </h4>
                        {med.is_active ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="neutral">Paused</Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-text-secondary">
                        <span>{med.dosage}</span>
                        <span className="capitalize">{med.frequency}</span>
                        <span>
                          {formatDate(med.start_date)}
                          {med.end_date ? ` – ${formatDate(med.end_date)}` : ""}
                        </span>
                      </div>
                      {med.notes && (
                        <p className="text-xs text-text-muted mt-1 truncate">
                          {med.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <ToggleSwitch
                        checked={med.is_active}
                        onChange={() => handleToggleMed(med)}
                        disabled={togglingId === med.id}
                      />
                      <button
                        type="button"
                        onClick={() => setDeleteMedTarget(med)}
                        className="text-text-muted hover:text-danger p-1 text-sm"
                        title="Delete"
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* ============================================
            Modals & Dialogs
            ============================================ */}

        {/* Vaccination form modal */}
        <Modal
          open={showVaxForm}
          onClose={() => {
            setShowVaxForm(false);
            setEditingVax(null);
          }}
          title={editingVax ? "Edit Vaccination" : "Add Vaccination"}
        >
          <VaccinationForm
            initial={editingVax}
            onSave={editingVax ? handleEditVax : handleAddVax}
            onCancel={() => {
              setShowVaxForm(false);
              setEditingVax(null);
            }}
            saving={vaxSaving}
          />
        </Modal>

        {/* Medication form modal */}
        <Modal
          open={showMedForm}
          onClose={() => {
            setShowMedForm(false);
            setEditingMed(null);
          }}
          title={editingMed ? "Edit Medication" : "Add Medication"}
        >
          <MedicationForm
            initial={editingMed}
            onSave={editingMed ? handleEditMed : handleAddMed}
            onCancel={() => {
              setShowMedForm(false);
              setEditingMed(null);
            }}
            saving={medSaving}
          />
        </Modal>

        {/* Delete vaccination confirm */}
        <ConfirmDialog
          open={deleteVaxTarget !== null}
          onClose={() => setDeleteVaxTarget(null)}
          onConfirm={handleDeleteVax}
          title="Delete Vaccination"
          message={`Are you sure you want to delete "${deleteVaxTarget?.name}"? This action cannot be undone.`}
          confirmLabel="Delete"
          danger
        />

        {/* Delete medication confirm */}
        <ConfirmDialog
          open={deleteMedTarget !== null}
          onClose={() => setDeleteMedTarget(null)}
          onConfirm={handleDeleteMed}
          title="Delete Medication"
          message={`Are you sure you want to delete "${deleteMedTarget?.name}"? This action cannot be undone.`}
          confirmLabel="Delete"
          danger
        />
      </div>
    </Layout>
  );
}
