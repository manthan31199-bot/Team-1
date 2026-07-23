import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Layout } from "~/components/Layout";
import { Card } from "~/components/Card";
import { ErrorCard } from "~/components/ErrorCard";
import { Button } from "~/components/Button";
import { usePets } from "~/contexts/PetContext";
import type { CareLog, CareLogType } from "~/types";

export const Route = createFileRoute("/care-log")({
  component: CareLog,
});

// ── helpers ──────────────────────────────────────────────

const TYPE_META: Record<
  CareLogType,
  { emoji: string; label: string; border: string; bg: string }
> = {
  feed: { emoji: "🍽️", label: "Meal", border: "border-l-green-500", bg: "bg-green-50" },
  walk: { emoji: "🚶", label: "Walk", border: "border-l-blue-500", bg: "bg-blue-50" },
  behavior: { emoji: "📝", label: "Behavior", border: "border-l-orange-400", bg: "bg-orange-50" },
  note: { emoji: "📋", label: "Note", border: "border-l-gray-400", bg: "bg-gray-50" },
};

const FILTER_TABS: { key: "all" | CareLogType; label: string }[] = [
  { key: "all", label: "All" },
  { key: "feed", label: "Meals" },
  { key: "walk", label: "Walks" },
  { key: "behavior", label: "Behavior" },
  { key: "note", label: "Notes" },
];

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
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday at ${timeStr}`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  }) + ` at ${timeStr}`;
}

// ── form state ───────────────────────────────────────────

type FormState = {
  type: CareLogType;
  description: string;
  amount: string;
  duration: string; // stored as string for input, parsed to number
  loggedAt: string; // datetime-local value
};

const emptyForm = (type: CareLogType): FormState => ({
  type,
  description: "",
  amount: "",
  duration: "",
  loggedAt: new Date().toISOString().slice(0, 16),
});

// ── component ────────────────────────────────────────────

function CareLog() {
  const { activePet, activePetId } = usePets();

  // data
  const [todayLogs, setTodayLogs] = useState<CareLog[]>([]);
  const [historyLogs, setHistoryLogs] = useState<CareLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(false);

  // UI
  const [activeForm, setActiveForm] = useState<CareLogType | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm("feed"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<"all" | CareLogType>("all");

  // ── fetch helpers ──

  const fetchToday = useCallback(async () => {
    if (!activePetId) return;
    const res = await fetch(
      `/api/pets/${activePetId}/care-logs?today=true`
    );
    if (!res.ok) throw new Error("Failed to fetch");
    setTodayLogs(await res.json());
  }, [activePetId]);

  const fetchHistory = useCallback(async () => {
    if (!activePetId) return;
    let url = `/api/pets/${activePetId}/care-logs?limit=20`;
    if (filterType !== "all") url += `&type=${filterType}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to fetch");
    setHistoryLogs(await res.json());
  }, [activePetId, filterType]);

  // ── initial load + filter change ──

  useEffect(() => {
    if (!activePetId) {
      setTodayLogs([]);
      setHistoryLogs([]);
      setFetchError(false);
      return;
    }
    setLoading(true);
    setFetchError(false);
    Promise.all([fetchToday(), fetchHistory()])
      .then(() => setFetchError(false))
      .catch(() => setFetchError(true))
      .finally(() => setLoading(false));
  }, [activePetId, fetchToday, fetchHistory]);

  // ── today summary ──

  const todaySummary = useMemo(() => {
    const meals = todayLogs.filter((l) => l.type === "feed").length;
    const walkMins = todayLogs
      .filter((l) => l.type === "walk")
      .reduce((sum, l) => sum + (l.duration_minutes ?? 0), 0);
    const behaviors = todayLogs.filter((l) => l.type === "behavior").length;
    return { meals, walkMins, behaviors };
  }, [todayLogs]);

  // ── form actions ──

  const openForm = (type: CareLogType) => {
    setError(null);
    setForm(emptyForm(type));
    setActiveForm(type);
  };

  const closeForm = () => {
    setActiveForm(null);
    setError(null);
  };

  // ── Auto-open form from URL search param ──
  useEffect(() => {
    if (!activePet) return; // Don't auto-open if no active pet
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    if (action === "walk") {
      openForm("walk");
      // Clean up the URL without reloading
      const url = new URL(window.location.href);
      url.searchParams.delete("action");
      window.history.replaceState({}, "", url.toString());
    }
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async () => {
    if (!activePetId) return;
    if (!form.description.trim()) {
      setError("Please enter a description.");
      return;
    }
    setSaving(true);
    setError(null);

    const body: {
      type: CareLogType;
      description: string;
      amount?: string;
      duration_minutes?: number;
      logged_at: string;
    } = {
      type: form.type,
      description: form.description.trim(),
      logged_at: new Date(form.loggedAt).toISOString(),
    };

    if (form.type === "feed" && form.amount.trim()) {
      body.amount = form.amount.trim();
    }
    if (form.type === "walk") {
      const mins = parseInt(form.duration, 10);
      if (!isNaN(mins) && mins > 0) body.duration_minutes = mins;
    }

    try {
      const res = await fetch(`/api/pets/${activePetId}/care-logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to save");
      }
      closeForm();
      await Promise.all([fetchToday(), fetchHistory()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  // ── render ──

  return (
    <Layout title="Care Log">
      <div className="space-y-4">
        {/* ── No pet state ── */}
        {!activePet && (
          <Card className="text-center py-10">
            <span className="text-4xl block mb-3">🐾</span>
            <h2 className="text-lg font-semibold text-text-primary mb-1">
              No pet selected
            </h2>
            <p className="text-text-secondary text-sm">
              Add a pet from the profile page to start tracking care.
            </p>
          </Card>
        )}

        {activePet && (
          <>
            {/* ── Today's Summary Bar ── */}
            <Card padding="md">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-text-primary text-sm">
                  Today&apos;s Summary
                </h3>
                <span className="text-xs text-text-muted">
                  {new Date().toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>

              {todayLogs.length === 0 ? (
                <p className="text-sm text-text-muted text-center py-2">
                  Nothing logged yet today — start by tapping a button below!
                </p>
              ) : (
                <div className="flex gap-3">
                  <div className="flex-1 bg-green-50 rounded-lg p-3 text-center">
                    <span className="text-xl block mb-0.5">🍽️</span>
                    <span className="text-sm font-semibold text-green-700">
                      {todaySummary.meals}
                    </span>
                    <span className="block text-xs text-green-600">
                      meal{todaySummary.meals !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="flex-1 bg-blue-50 rounded-lg p-3 text-center">
                    <span className="text-xl block mb-0.5">🚶</span>
                    <span className="text-sm font-semibold text-blue-700">
                      {todaySummary.walkMins}
                    </span>
                    <span className="block text-xs text-blue-600">min</span>
                  </div>
                  <div className="flex-1 bg-orange-50 rounded-lg p-3 text-center">
                    <span className="text-xl block mb-0.5">📝</span>
                    <span className="text-sm font-semibold text-orange-700">
                      {todaySummary.behaviors}
                    </span>
                    <span className="block text-xs text-orange-600">
                      note{todaySummary.behaviors !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              )}
            </Card>

            {/* ── Quick Log Buttons ── */}
            <div className="grid grid-cols-2 gap-3">
              {(["feed", "walk", "behavior", "note"] as CareLogType[]).map(
                (type) => {
                  const meta = TYPE_META[type];
                  const isActive = activeForm === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() =>
                        isActive ? closeForm() : openForm(type)
                      }
                      className={`${meta.bg} rounded-xl p-4 text-left transition-all duration-150
                        border-2 ${isActive ? "border-primary-500 shadow-md" : "border-transparent hover:shadow-sm"}
                        active:scale-[0.98]`}
                    >
                      <span className="text-2xl block mb-1">{meta.emoji}</span>
                      <span className="text-sm font-semibold text-text-primary">
                        {type === "feed"
                          ? "Log Meal"
                          : type === "walk"
                            ? "Log Walk"
                            : type === "behavior"
                              ? "Log Behavior"
                              : "Quick Note"}
                      </span>
                    </button>
                  );
                }
              )}
            </div>

            {/* ── Inline Form ── */}
            {activeForm && (
              <Card className="animate-slide-up border-primary-200">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xl">
                    {TYPE_META[activeForm].emoji}
                  </span>
                  <h3 className="font-semibold text-text-primary text-sm">
                    {activeForm === "feed"
                      ? "Log a Meal"
                      : activeForm === "walk"
                        ? "Log a Walk"
                        : activeForm === "behavior"
                          ? "Log Behavior"
                          : "Quick Note"}
                  </h3>
                </div>

                <div className="space-y-3">
                  {/* Description (all types) */}
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      {activeForm === "feed"
                        ? "What was fed?"
                        : activeForm === "walk"
                          ? "Where / notes"
                          : "Description"}
                    </label>
                    <input
                      type="text"
                      value={form.description}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, description: e.target.value }))
                      }
                      placeholder={
                        activeForm === "feed"
                          ? "e.g. Hill's Science Diet kibble"
                          : activeForm === "walk"
                            ? "e.g. Morning walk around the park"
                            : "What happened?"
                      }
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm
                        focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
                      autoFocus
                    />
                  </div>

                  {/* Amount (feed only) */}
                  {activeForm === "feed" && (
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Amount
                      </label>
                      <input
                        type="text"
                        value={form.amount}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, amount: e.target.value }))
                        }
                        placeholder="e.g. 2 cups"
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm
                          focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
                      />
                    </div>
                  )}

                  {/* Duration (walk only) */}
                  {activeForm === "walk" && (
                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1">
                        Duration (minutes)
                      </label>
                      <input
                        type="number"
                        value={form.duration}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, duration: e.target.value }))
                        }
                        placeholder="e.g. 30"
                        min={1}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm
                          focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
                      />
                    </div>
                  )}

                  {/* Logged at (datetime-local for all) */}
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">
                      When
                    </label>
                    <input
                      type="datetime-local"
                      value={form.loggedAt}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, loggedAt: e.target.value }))
                      }
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm
                        focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
                    />
                  </div>

                  {/* Error */}
                  {error && (
                    <p className="text-danger text-xs">{error}</p>
                  )}

                  {/* Buttons */}
                  <div className="flex gap-2 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleSave}
                      disabled={saving}
                      className="flex-1"
                    >
                      {saving ? "Saving..." : "Save"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={closeForm}
                      disabled={saving}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </Card>
            )}

            {/* ── Filter Tabs & History ── */}
            <div>
              {/* Filter tabs */}
              <div className="flex gap-1 mb-3 overflow-x-auto pb-1 scrollbar-hide">
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterType(tab.key)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors
                      ${
                        filterType === tab.key
                          ? "bg-primary-500 text-white shadow-sm"
                          : "bg-white text-text-secondary border border-gray-200 hover:bg-gray-50"
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* History list */}
              {loading ? (
                <div className="flex items-center justify-center py-10">
                  <div className="animate-spin h-6 w-6 border-3 border-primary-500 border-t-transparent rounded-full" />
                </div>
              ) : fetchError ? (
                <ErrorCard
                  message="Could not load care logs."
                  onRetry={() => {
                    setLoading(true);
                    setFetchError(false);
                    Promise.all([fetchToday(), fetchHistory()])
                      .catch(() => setFetchError(true))
                      .finally(() => setLoading(false));
                  }}
                />
              ) : historyLogs.length === 0 ? (
                <Card className="text-center py-8">
                  <span className="text-3xl block mb-2">📭</span>
                  <p className="text-text-muted text-sm">
                    {filterType !== "all"
                      ? `No ${TYPE_META[filterType].label.toLowerCase()} logs recorded yet`
                      : "No care logs recorded yet"}
                  </p>
                </Card>
              ) : (
                <div className="space-y-2">
                  {historyLogs.map((log) => {
                    const meta = TYPE_META[log.type];
                    return (
                      <div
                        key={log.id}
                        className={`bg-white rounded-lg shadow-sm border border-gray-100 border-l-4 ${meta.border} p-3 flex items-start gap-3`}
                      >
                        <span className="text-lg flex-shrink-0 mt-0.5">
                          {meta.emoji}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-text-primary leading-snug">
                            {log.description}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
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
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
