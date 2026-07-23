import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Layout } from "~/components/Layout";
import { Card } from "~/components/Card";
import { Badge } from "~/components/Badge";
import { Button } from "~/components/Button";
import { AddPetModal } from "~/components/AddPetModal";
import { usePets } from "~/contexts/PetContext";
import { useUser } from "~/contexts/UserContext";
import type { CreatePetInput, Pet, UpdatePetInput } from "../types";

export const Route = createFileRoute("/profile")({
  component: Profile,
});

const SPECIES_EMOJI: Record<string, string> = {
  Dog: "🐕",
  Cat: "🐱",
  Bird: "🐦",
  Rabbit: "🐰",
  Reptile: "🦎",
  Other: "🐾",
};

function Profile() {
  const { userId, user, logout } = useUser();
  const { pets, activePet, setActivePet, addPet, updatePet, deletePet, loading } =
    usePets();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const navigate = useNavigate();

  // Close delete confirmation if the pet is no longer in the list
  useEffect(() => {
    if (deleteConfirmId !== null && !pets.find((p) => p.id === deleteConfirmId)) {
      setDeleteConfirmId(null);
    }
  }, [pets, deleteConfirmId]);

  async function handleSignOut() {
    setLoggingOut(true);
    await logout();
    navigate({ to: "/login" });
  }

  async function handleCreatePet(data: CreatePetInput | UpdatePetInput) {
    if (!userId) return;
    await addPet({ ...(data as CreatePetInput), user_id: userId });
  }

  async function handleUpdatePet(data: CreatePetInput | UpdatePetInput) {
    if (!editingPet) return;
    await updatePet(editingPet.id, data as UpdatePetInput);
    setEditingPet(null);
  }

  async function handleDeletePet(id: number) {
    await deletePet(id);
    setDeleteConfirmId(null);
  }

  function openEdit(pet: Pet) {
    setEditingPet(pet);
    setShowAddModal(true);
  }

  return (
    <Layout title="Profile">
      <div className="space-y-5">
        <div>
          <h2 className="text-2xl font-bold text-text-primary">
            Profile &amp; Settings
          </h2>
          <p className="text-text-secondary text-sm mt-1">
            Manage your account and pet profiles.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin h-8 w-8 border-4 border-primary-500 border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            {/* User profile card */}
            <Card padding="lg">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary-100 flex items-center justify-center text-2xl flex-shrink-0">
              👤
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-text-primary">
                {user?.name ?? "Pet Parent"}
              </h3>
              <p className="text-text-muted text-sm">
                {user?.email ?? "Loading…"}
              </p>
            </div>
            <Badge variant="success" dot>
              Active
            </Badge>
          </div>
        </Card>

        {/* My Pets section */}
        <Card padding="none">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <span className="text-sm font-medium text-text-primary">
              🐾 My Pets
            </span>
            <div className="flex items-center gap-2">
              <span className="text-text-muted text-sm">{pets.length} pet{pets.length !== 1 ? "s" : ""}</span>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setEditingPet(null);
                  setShowAddModal(true);
                }}
              >
                + Add
              </Button>
            </div>
          </div>

          {pets.length === 0 ? (
            <div className="text-center py-8 text-text-muted">
              <span className="text-3xl block mb-2">🐾</span>
              <p className="text-sm">No pets added yet.</p>
              <p className="text-xs mt-1">
                Tap the &quot;+ Add&quot; button to create your first pet profile.
              </p>
            </div>
          ) : (
            <div>
              {pets.map((pet) => (
                <div
                  key={pet.id}
                  className={`flex items-center gap-3 px-4 py-3 border-b border-gray-50 last:border-b-0 transition-colors ${
                    activePet?.id === pet.id
                      ? "bg-primary-50/50"
                      : "hover:bg-gray-50"
                  }`}
                >
                  {/* Tap area to switch active pet */}
                  <button
                    type="button"
                    className="flex items-center gap-3 flex-1 min-w-0 text-left"
                    onClick={() => setActivePet(pet)}
                  >
                    {pet.photo_url ? (
                      <img
                        src={pet.photo_url}
                        alt={pet.name}
                        className="w-10 h-10 rounded-full object-cover border border-primary-200 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-xl flex-shrink-0">
                        {SPECIES_EMOJI[pet.species] ?? "🐾"}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-text-primary truncate">
                          {pet.name}
                        </p>
                        {activePet?.id === pet.id && (
                          <Badge variant="success" dot>
                            Active
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-text-muted">
                        {pet.species}
                        {pet.breed ? ` · ${pet.breed}` : ""}
                      </p>
                    </div>
                  </button>

                  {/* Edit + Delete buttons */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(pet)}
                      className="p-2 rounded-lg text-text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                      aria-label={`Edit ${pet.name}`}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(pet.id)}
                      className="p-2 rounded-lg text-text-muted hover:text-danger hover:bg-danger-light transition-colors"
                      aria-label={`Delete ${pet.name}`}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Delete confirmation */}
        {deleteConfirmId !== null && (
          <Card padding="md" className="border-danger/30 bg-danger-light/30">
            <p className="text-sm font-medium text-text-primary mb-1">
              Delete pet?
            </p>
            <p className="text-xs text-text-secondary mb-3">
              This will permanently remove this pet and all associated data
              (vaccinations, medications, care logs). This cannot be undone.
            </p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                fullWidth
                onClick={() => setDeleteConfirmId(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                fullWidth
                onClick={() => handleDeletePet(deleteConfirmId)}
              >
                Delete
              </Button>
            </div>
          </Card>
        )}

        {/* Settings options (static for now) */}
        <Card padding="none">
          <button className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100">
            <span className="text-sm font-medium text-text-primary">
              🔔 Notifications
            </span>
            <span className="text-text-muted text-sm">→</span>
          </button>
          <button className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100">
            <span className="text-sm font-medium text-text-primary">
              🏥 Vet Contacts
            </span>
            <span className="text-text-muted text-sm">0 saved →</span>
          </button>
          <button className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100">
            <span className="text-sm font-medium text-text-primary">
              ⚙️ App Settings
            </span>
            <span className="text-text-muted text-sm">→</span>
          </button>
          <button className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors">
            <span className="text-sm font-medium text-text-primary">
              ℹ️ About PetPal
            </span>
            <Badge variant="info">v0.1.0</Badge>
          </button>
        </Card>

        <Button variant="secondary" fullWidth onClick={handleSignOut} disabled={loggingOut}>
          {loggingOut ? "Signing out..." : "🚪 Sign Out"}
        </Button>
          </>
        )}
      </div>

      {/* Add/Edit Pet Modal */}
      <AddPetModal
        open={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingPet(null);
        }}
        onSubmit={editingPet ? handleUpdatePet : handleCreatePet}
        editPet={editingPet}
      />
    </Layout>
  );
}
