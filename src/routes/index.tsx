import { useCallback, useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Layout } from "~/components/Layout";
import { Card } from "~/components/Card";
import { QuickAction } from "~/components/QuickAction";
import { Badge } from "~/components/Badge";
import { Button } from "~/components/Button";
import { ErrorCard } from "~/components/ErrorCard";
import { AddPetModal } from "~/components/AddPetModal";
import { usePets } from "~/contexts/PetContext";
import { useUser } from "~/contexts/UserContext";
import type { CreatePetInput, UpdatePetInput } from "../types";
import type { Vaccination, Medication, CareLog, CareLogType } from "../types";

export const Route = createFileRoute("/")({
  component: Dashboard,
});

const SPECIES_EMOJI: Record<string, string> = {
  Dog: "🐕",
  Cat: "🐱",
  Bird: "🐦",
  Rabbit: "🐰",
  Reptile: "🦎",
  Other: "🐾",
};

const CARE_LOG_ICONS: Record<CareLogType, string> = {
  feed: "🍽️",
  walk: "🚶",
  behavior: "📝",
  note: "📋",
};

function relativeTime(iso: string): string {
  const date = new Date(iso + (iso.endsWith("Z") ? "" : "Z"));
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHrs = Math.floor(diffMs / 3_600_000);

  const timeStr = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHrs < 6) return `${diffHrs} hr ago`;

  const today = now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === today) return `Today at ${timeStr}`;
  if (date.toDateString() === yesterday.toDateString())
    return `Yesterday at ${timeStr}`;

  return (
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }) + ` at ${timeStr}`
  );
}

function Dashboard() {
  const { userId, user } = useUser();
  const { pets, activePet, addPet, loading } = usePets();
  const [showAddModal, setShowAddModal] = useState(false);
  const [reminderData, setReminderData] = useState<{
    vaccinations: Vaccination[];
    medications: Medication[];
  } | null>(null);
  const [recentLogs, setRecentLogs] = useState<CareLog[]>([]);
  const [fetchError, setFetchError] = useState(false);
  const navigate = useNavigate();

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  // Fetch reminders + recent care logs for active pet
  const fetchDashboardData = useCallback(async () => {
    if (!activePet) {
      setReminderData(null);
      setRecentLogs([]);
      setFetchError(false);
      return;
    }
    setFetchError(false);
    try {
      const [vaxRes, medsRes, logsRes] = await Promise.all([
        fetch(`/api/pets/${activePet.id}/vaccinations`),
        fetch(`/api/pets/${activePet.id}/medications`),
        fetch(`/api/pets/${activePet.id}/care-logs?limit=5`),
      ]);
      if (!vaxRes.ok || !medsRes.ok || !logsRes.ok) {
        throw new Error("Failed to fetch data");
      }
      const [vax, meds, logs] = await Promise.all([
        vaxRes.json(),
        medsRes.json(),
        logsRes.json(),
      ]);
      setReminderData({ vaccinations: vax, medications: meds });
      setRecentLogs(logs);
      setFetchError(false);
    } catch {
      setFetchError(true);
      setReminderData(null);
      setRecentLogs([]);
    }
  }, [activePet]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  async function handleAddPet(data: CreatePetInput | UpdatePetInput) {
    if (!userId) return;
    await addPet({ ...(data as CreatePetInput), user_id: userId });
  }

  // ── Health snapshot computations ──

  const overdueVaxCount =
    reminderData?.vaccinations.filter((v) => {
      if (!v.expiry_date) return false;
      return new Date(v.expiry_date) < new Date();
    }).length ?? 0;

  const expiringVaxCount =
    reminderData?.vaccinations.filter((v) => {
      if (!v.expiry_date) return false;
      const expiry = new Date(v.expiry_date);
      const now = new Date();
      const daysUntilExpiry = Math.ceil(
        (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      return daysUntilExpiry >= 0 && daysUntilExpiry <= 30;
    }).length ?? 0;

  const activeMedCount =
    reminderData?.medications.filter((m) => m.is_active).length ?? 0;

  const upcomingVaxCount =
    reminderData?.vaccinations.filter((v) => {
      if (!v.expiry_date) return false;
      const expiry = new Date(v.expiry_date);
      const now = new Date();
      const daysUntilExpiry = Math.ceil(
        (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      return daysUntilExpiry >= 0 && daysUntilExpiry <= 90;
    }).length ?? 0;

  const totalReminders = upcomingVaxCount + activeMedCount;

  // Determine health snapshot badge variant
  const healthVariant: "danger" | "warning" | "success" =
    overdueVaxCount > 0
      ? "danger"
      : expiringVaxCount > 0
        ? "warning"
        : "success";

  // ── Loading skeleton ──

  if (loading) {
    return (
      <Layout title="Dashboard">
        <div className="space-y-5 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-48" />
          <div className="h-32 bg-gray-200 rounded-xl" />
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 bg-gray-200 rounded-xl" />
            ))}
          </div>
          <div className="h-40 bg-gray-200 rounded-xl" />
          <div className="h-32 bg-gray-200 rounded-xl" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Dashboard">
      <div className="space-y-5">
        {/* Greeting */}
        <div>
          <h2 className="text-2xl font-bold text-text-primary">
            {getGreeting()}{user?.name ? `, ${user.name.split(" ")[0]}` : ""}! 👋
          </h2>
          <p className="text-text-secondary text-sm mt-1">
            {activePet
              ? `Here's how ${activePet.name} is doing today.`
              : "Here's how your pets are doing today."}
          </p>
        </div>

        {/* Pet profile card or add-first-pet prompt */}
        {activePet ? (
          <Card padding="lg" className="hover:shadow-md transition-shadow duration-200">
            <div className="flex items-center gap-4">
              {/* Photo or emoji fallback */}
              {activePet.photo_url ? (
                <img
                  src={activePet.photo_url}
                  alt={activePet.name}
                  className="w-16 h-16 rounded-full object-cover border-2 border-primary-200 flex-shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-primary-100 flex items-center justify-center text-3xl flex-shrink-0">
                  {SPECIES_EMOJI[activePet.species] ?? "🐾"}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-text-primary text-lg">
                  {activePet.name}
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  <Badge variant="info">{activePet.species}</Badge>
                  {activePet.breed && (
                    <Badge variant="neutral">{activePet.breed}</Badge>
                  )}
                  {/* Health snapshot badges */}
                  {reminderData && (upcomingVaxCount > 0 || activeMedCount > 0) && (
                    <>
                      {upcomingVaxCount > 0 && (
                        <Badge
                          variant={
                            overdueVaxCount > 0
                              ? "danger"
                              : expiringVaxCount > 0
                                ? "warning"
                                : "success"
                          }
                          dot
                        >
                          💉 {upcomingVaxCount} vax
                        </Badge>
                      )}
                      {activeMedCount > 0 && (
                        <Badge variant="info">
                          💊 {activeMedCount} med
                        </Badge>
                      )}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-2 text-xs text-text-secondary">
                  {activePet.weight_kg != null && (
                    <span>⚖️ {activePet.weight_kg} kg</span>
                  )}
                  {activePet.age_years != null && (
                    <span>🎂 {activePet.age_years} yrs</span>
                  )}
                  {activePet.microchip_id && (
                    <span>🔍 {activePet.microchip_id}</span>
                  )}
                </div>
              </div>
              {/* Mini health indicator */}
              {!fetchError &&
                reminderData &&
                (overdueVaxCount > 0 || expiringVaxCount > 0 || activeMedCount > 0) && (
                  <div
                    className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-lg ${
                      healthVariant === "danger"
                        ? "bg-danger-light text-danger"
                        : healthVariant === "warning"
                          ? "bg-warning-light text-warning"
                          : "bg-success-light text-success"
                    }`}
                    title={
                      overdueVaxCount > 0
                        ? `${overdueVaxCount} vaccine(s) overdue`
                        : expiringVaxCount > 0
                          ? `${expiringVaxCount} vaccine(s) expiring soon`
                          : "All clear"
                    }
                  >
                    {healthVariant === "danger"
                      ? "⚠️"
                      : healthVariant === "warning"
                        ? "⏰"
                        : "✅"}
                  </div>
                )}
            </div>
          </Card>
        ) : (
          <Card padding="lg">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary-100 flex items-center justify-center text-3xl flex-shrink-0">
                🐕
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-text-primary">
                  Add Your First Pet
                </h3>
                <p className="text-text-secondary text-sm mt-0.5">
                  Create a pet profile to start tracking health, care, and
                  reminders.
                </p>
              </div>
            </div>
            <div className="mt-4">
              <Button
                fullWidth
                icon={<span>➕</span>}
                onClick={() => setShowAddModal(true)}
              >
                Add Pet
              </Button>
            </div>
          </Card>
        )}

        {/* Quick Actions grid */}
        <div>
          <h3 className="text-sm font-semibold text-text-secondary uppercase tracking-wide mb-3">
            Quick Actions
          </h3>
          <div className="grid grid-cols-4 gap-2">
            <QuickAction
              icon="💉"
              label="Add Vaccine"
              color="green"
              onClick={() => navigate({ to: "/health" })}
            />
            <QuickAction
              icon="🚶"
              label="Log Walk"
              color="blue"
              onClick={() => {
                window.location.href = "/care-log?action=walk";
              }}
            />
            <QuickAction
              icon="⏰"
              label="Set Reminder"
              color="orange"
              onClick={() => navigate({ to: "/health" })}
            />
            <QuickAction
              icon="💊"
              label="Add Medication"
              color="red"
              onClick={() => navigate({ to: "/health" })}
            />
          </div>
        </div>

        {/* Upcoming reminders */}
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-text-primary text-sm">
              Upcoming Reminders
            </h3>
            {totalReminders > 0 ? (
              <Badge variant="warning" dot>
                {totalReminders} upcoming
              </Badge>
            ) : (
              <Badge variant="info">0 upcoming</Badge>
            )}
          </div>
          {!activePet ? (
            <div className="text-center py-6 text-text-muted">
              <span className="text-3xl block mb-2">📋</span>
              <p className="text-sm">No upcoming reminders.</p>
              <p className="text-xs mt-1">
                Add your first pet to start tracking vaccines and medications.
              </p>
            </div>
          ) : fetchError ? (
            <ErrorCard
              message="Could not load reminders. Check your connection and try again."
              onRetry={fetchDashboardData}
            />
          ) : totalReminders === 0 ? (
            <div className="text-center py-6 text-text-muted">
              <span className="text-3xl block mb-2">✅</span>
              <p className="text-sm">All clear!</p>
              <p className="text-xs mt-1">
                No upcoming reminders for {activePet.name}.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {reminderData?.vaccinations
                .filter((v) => {
                  if (!v.expiry_date) return false;
                  const expiry = new Date(v.expiry_date);
                  const now = new Date();
                  const daysUntilExpiry = Math.ceil(
                    (expiry.getTime() - now.getTime()) /
                      (1000 * 60 * 60 * 24),
                  );
                  return daysUntilExpiry >= 0 && daysUntilExpiry <= 90;
                })
                .map((v) => {
                  const daysUntilExpiry = v.expiry_date
                    ? Math.ceil(
                        (new Date(v.expiry_date).getTime() -
                          new Date().getTime()) /
                          (1000 * 60 * 60 * 24),
                      )
                    : 0;
                  const isExpiringSoon = daysUntilExpiry <= 30;
                  return (
                    <div
                      key={v.id}
                      className="flex items-center gap-3 py-2 px-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer"
                      onClick={() => navigate({ to: "/health" })}
                    >
                      <span className="text-lg">💉</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-text-primary truncate">
                          {v.name}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {v.expiry_date
                            ? `Expires ${new Date(v.expiry_date).toLocaleDateString()}`
                            : "No expiry"}
                        </p>
                      </div>
                      <Badge
                        variant={isExpiringSoon ? "danger" : "warning"}
                        dot
                      >
                        {daysUntilExpiry}d
                      </Badge>
                    </div>
                  );
                })}
              {reminderData?.medications
                .filter((m) => m.is_active)
                .map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-3 py-2 px-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer"
                    onClick={() => navigate({ to: "/health" })}
                  >
                    <span className="text-lg">💊</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {m.name}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {m.dosage} — {m.frequency}
                      </p>
                    </div>
                    <Badge variant="info" dot>
                      Active
                    </Badge>
                  </div>
                ))}
            </div>
          )}
        </Card>

        {/* Recent Activity Feed */}
        {activePet && (
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-text-primary text-sm">
                Recent Activity
              </h3>
              {recentLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigate({ to: "/care-log" })}
                  className="text-xs font-medium text-primary-500 hover:text-primary-600 transition-colors"
                >
                  View all →
                </button>
              )}
            </div>
            {fetchError ? (
              <ErrorCard
                message="Could not load recent activity."
                onRetry={fetchDashboardData}
              />
            ) : recentLogs.length === 0 ? (
              <div className="text-center py-6 text-text-muted">
                <span className="text-3xl block mb-2">📭</span>
                <p className="text-sm">No recent activity — start logging!</p>
                <button
                  type="button"
                  onClick={() => navigate({ to: "/care-log" })}
                  className="text-xs font-medium text-primary-500 hover:text-primary-600 transition-colors mt-1 inline-block"
                >
                  Go to Care Log →
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {recentLogs.map((log) => {
                  const icon = CARE_LOG_ICONS[log.type];
                  return (
                    <div
                      key={log.id}
                      className="flex items-center gap-3 py-2 px-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer"
                      onClick={() => navigate({ to: "/care-log" })}
                    >
                      <span className="text-lg flex-shrink-0">{icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-text-primary truncate">
                          {log.description}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {log.amount && (
                            <span className="text-xs text-text-muted">
                              {log.amount}
                            </span>
                          )}
                          {log.duration_minutes != null &&
                            log.duration_minutes > 0 && (
                              <span className="text-xs text-text-muted">
                                {log.duration_minutes} min
                              </span>
                            )}
                        </div>
                      </div>
                      <span className="text-xs text-text-muted flex-shrink-0 whitespace-nowrap">
                        {relativeTime(log.logged_at)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        )}

        {/* Add pet button when pets exist — now a subtle text link */}
        {pets.length > 0 && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-primary-500 transition-colors"
            >
              <span>➕</span>
              <span>Add Another Pet</span>
            </button>
          </div>
        )}
      </div>

      {/* Add/Edit Pet Modal */}
      <AddPetModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleAddPet}
      />
    </Layout>
  );
}
