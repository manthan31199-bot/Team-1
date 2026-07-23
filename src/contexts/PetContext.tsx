import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useUser } from "./UserContext";
import type { CreatePetInput, Pet, UpdatePetInput } from "../types";

interface PetContextType {
  pets: Pet[];
  activePet: Pet | null;
  activePetId: number | null;
  setActivePet: (pet: Pet) => void;
  addPet: (data: CreatePetInput) => Promise<Pet>;
  updatePet: (id: number, data: UpdatePetInput) => Promise<Pet>;
  deletePet: (id: number) => Promise<void>;
  refreshPets: () => Promise<void>;
  loading: boolean;
}

const PetContext = createContext<PetContextType>({
  pets: [],
  activePet: null,
  activePetId: null,
  setActivePet: () => {},
  addPet: async () => {
    throw new Error("PetContext not initialized");
  },
  updatePet: async () => {
    throw new Error("PetContext not initialized");
  },
  deletePet: async () => {
    throw new Error("PetContext not initialized");
  },
  refreshPets: async () => {},
  loading: true,
});

export function PetProvider({ children }: { children: ReactNode }) {
  const { userId, loading: userLoading } = useUser();
  const [pets, setPets] = useState<Pet[]>([]);
  const [activePetId, setActivePetId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchPets = useCallback(async () => {
    if (!userId) return;
    const res = await fetch(`/api/pets?userId=${encodeURIComponent(userId)}`);
    if (!res.ok) throw new Error("Failed to fetch pets");
    const data: Pet[] = await res.json();
    setPets(data);

    // Auto-select active pet from localStorage or first pet
    const stored = localStorage.getItem("activePetId");
    if (stored && data.find((p) => p.id === Number(stored))) {
      setActivePetId(Number(stored));
    } else if (data.length > 0) {
      setActivePetId(data[0].id);
      localStorage.setItem("activePetId", String(data[0].id));
    } else {
      setActivePetId(null);
      localStorage.removeItem("activePetId");
    }
  }, [userId]);

  useEffect(() => {
    if (userLoading) return;
    if (!userId) {
      setLoading(false);
      return;
    }
    fetchPets()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId, userLoading, fetchPets]);

  const activePet =
    activePetId !== null ? (pets.find((p) => p.id === activePetId) ?? null) : null;

  const setActivePet = useCallback((pet: Pet) => {
    setActivePetId(pet.id);
    localStorage.setItem("activePetId", String(pet.id));
  }, []);

  const addPet = useCallback(
    async (data: CreatePetInput): Promise<Pet> => {
      const res = await fetch("/api/pets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create pet");
      }
      const pet: Pet = await res.json();
      await fetchPets();
      // Auto-select the newly created pet
      setActivePetId(pet.id);
      localStorage.setItem("activePetId", String(pet.id));
      return pet;
    },
    [fetchPets],
  );

  const updatePetFn = useCallback(
    async (id: number, data: UpdatePetInput): Promise<Pet> => {
      const res = await fetch(`/api/pets/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update pet");
      }
      const pet: Pet = await res.json();
      await fetchPets();
      return pet;
    },
    [fetchPets],
  );

  const deletePet = useCallback(
    async (id: number): Promise<void> => {
      const res = await fetch(`/api/pets/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete pet");
      }
      // If deleting the active pet, clear selection before refetch
      if (activePetId === id) {
        localStorage.removeItem("activePetId");
        setActivePetId(null);
      }
      await fetchPets();
    },
    [activePetId, fetchPets],
  );

  return (
    <PetContext.Provider
      value={{
        pets,
        activePet,
        activePetId,
        setActivePet,
        addPet,
        updatePet: updatePetFn,
        deletePet,
        refreshPets: fetchPets,
        loading,
      }}
    >
      {children}
    </PetContext.Provider>
  );
}

export function usePets() {
  return useContext(PetContext);
}
