import { useState, useRef, useEffect, type ReactNode } from "react";
import { usePets } from "~/contexts/PetContext";
import { NavBar } from "./NavBar";

interface LayoutProps {
  children: ReactNode;
  title: string;
}

const SPECIES_EMOJI: Record<string, string> = {
  Dog: "🐕",
  Cat: "🐱",
  Bird: "🐦",
  Rabbit: "🐰",
  Reptile: "🦎",
  Other: "🐾",
};

export function Layout({ children, title }: LayoutProps) {
  const { pets, activePet, setActivePet } = usePets();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const hasMultiplePets = pets.length > 1;

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener("click", handleClick);
      return () => document.removeEventListener("click", handleClick);
    }
  }, [dropdownOpen]);

  return (
    <div className="min-h-dvh bg-bg-app flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-primary-500 text-white shadow-md">
        <div className="flex items-center h-14 px-4 max-w-lg mx-auto gap-2">
          <span className="text-lg font-bold tracking-tight flex-shrink-0">
            PetPal
          </span>

          {hasMultiplePets && (
            <div className="relative flex-1 min-w-0 flex justify-center" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/25 transition-colors max-w-[180px]"
              >
                <span className="text-base leading-none flex-shrink-0">
                  {activePet
                    ? SPECIES_EMOJI[activePet.species] ?? "🐾"
                    : "🐾"}
                </span>
                <span className="truncate">
                  {activePet ? activePet.name : "No pet"}
                </span>
                <svg
                  className={`h-3.5 w-3.5 flex-shrink-0 transition-transform ${dropdownOpen ? "rotate-180" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {dropdownOpen && (
                <div className="absolute top-full mt-1 left-1/2 -translate-x-1/2 bg-white rounded-xl shadow-lg border border-gray-100 py-1 min-w-[160px] z-50">
                  {pets.map((pet) => (
                    <button
                      key={pet.id}
                      type="button"
                      onClick={() => {
                        setActivePet(pet);
                        setDropdownOpen(false);
                      }}
                      className={`flex items-center gap-2 w-full px-3 py-2 text-sm transition-colors ${
                        activePet?.id === pet.id
                          ? "bg-primary-50 text-primary-700 font-medium"
                          : "text-text-primary hover:bg-gray-50"
                      }`}
                    >
                      <span className="text-base">
                        {SPECIES_EMOJI[pet.species] ?? "🐾"}
                      </span>
                      <span className="truncate">{pet.name}</span>
                      {activePet?.id === pet.id && (
                        <span className="ml-auto text-primary-500 text-xs">✓</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* If no multi-pet switcher, still show pet context */}
          {!hasMultiplePets && activePet && (
            <div className="flex-1 min-w-0 flex justify-center">
              <span className="flex items-center gap-1.5 text-sm font-medium text-white/80 truncate">
                <span className="text-base leading-none flex-shrink-0">
                  {SPECIES_EMOJI[activePet.species] ?? "🐾"}
                </span>
                <span className="truncate">{activePet.name}</span>
              </span>
            </div>
          )}

          <h1 className="text-sm font-medium text-white/90 truncate flex-shrink-0 ml-auto">
            {title}
          </h1>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 pb-20 max-w-lg mx-auto w-full px-4 pt-4">
        {children}
      </main>

      {/* Bottom navigation */}
      <NavBar />
    </div>
  );
}
