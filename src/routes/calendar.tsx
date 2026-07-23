import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Layout } from "~/components/Layout";
import { Card } from "~/components/Card";
import { ErrorCard } from "~/components/ErrorCard";
import { Badge } from "~/components/Badge";
import { usePets } from "~/contexts/PetContext";
import type { Vaccination, Medication, CareLog, CareLogType } from "../types";

// ============================================
// Timeline Event type (local)
// ============================================

type EventType = "vaccination" | "medication" | "care-log";
type EventStatus =
  | "overdue"
  | "expiring-soon"
  | "due-soon"
  | "current"
  | "active"
  | "paused"
  | "completed"
  | "no-expiry";

interface TimelineEvent {
  id: string;
  type: EventType;
  date: string; // ISO date string for sorting
  title: string;
  subtitle: string;
  status: EventStatus;
  icon: string;
  borderColor: string;
  linkTo: string;
  careLogType?: CareLogType; // for care-log badge
}

// ============================================
// Filter type
// ============================================

type FilterType = "all" | "vaccines" | "medications" | "care";

// ============================================
// Helpers
// ============================================

const CARE_LOG_ICONS: Record<CareLogType, string> = {
  feed: "🍽️",
  walk: "🚶",
  behavior: "📝",
  note: "📝",
};

const CARE_LOG_LABELS: Record<CareLogType, string> = {
  feed: "Meal",
  walk: "Walk",
  behavior: "Behavior",
  note: "Note",
};

function getVaxStatus(expiryDate: string | null): {
  status: EventStatus;
  borderColor: string;
} {
  if (!expiryDate) {
    return { status: "no-expiry", borderColor: "border-l-gray-400" };
  }
  const now = new Date();
  const exp = new Date(expiryDate);
  const diffDays = (exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

  if (diffDays < 0)
    return { status: "overdue", borderColor: "border-l-danger" };
  if (diffDays <= 30)
    return { status: "expiring-soon", borderColor: "border-l-warning" };
  if (diffDays <= 90)
    return { status: "due-soon", borderColor: "border-l-accent-400" };
  return { status: "current", borderColor: "border-l-success" };
}

function formatDateLabel(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const dStr = d.toDateString();
  const todayStr = today.toDateString();
  const yesterdayStr = yesterday.toDateString();

  if (dStr === todayStr) return "Today";
  if (dStr === yesterdayStr) return "Yesterday";

  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatMonthYear(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function toDateOnly(isoStr: string): string {
  return isoStr.split("T")[0];
}

// ============================================
// Vax status badge helper
// ============================================

function VaxStatusBadge({ status }: { status: EventStatus }) {
  const map: Record<string, { label: string; variant: "danger" | "warning" | "info" | "success" | "neutral" }> = {
    overdue: { label: "Overdue", variant: "danger" },
    "expiring-soon": { label: "Expiring", variant: "warning" },
    "due-soon": { label: "Due Soon", variant: "info" },
    current: { label: "Current", variant: "success" },
    "no-expiry": { label: "No Expiry", variant: "neutral" },
  };
  const info = map[status] ?? { label: status, variant: "neutral" as const };
  return <Badge variant={info.variant} dot>{info.label}</Badge>;
}

// ============================================
// Page component
// ============================================

export const Route = createFileRoute("/calendar")({
  component: Calendar,
});

function Calendar() {
  const { activePet, activePetId, loading: petLoading } = usePets();

  // --- Data state ---
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [careLogs, setCareLogs] = useState<CareLog[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [fetchError, setFetchError] = useState(false);

  // --- UI state ---
  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [filter, setFilter] = useState<FilterType>("all");

  // --- Fetch data ---
  const fetchData = useCallback(async () => {
    if (!activePetId) {
      setVaccinations([]);
      setMedications([]);
      setCareLogs([]);
      setFetchError(false);
      return;
    }
    setDataLoading(true);
    setFetchError(false);
    try {
      const [vaxRes, medRes, logRes] = await Promise.all([
        fetch(`/api/pets/${activePetId}/vaccinations`),
        fetch(`/api/pets/${activePetId}/medications`),
        fetch(`/api/pets/${activePetId}/care-logs`),
      ]);
      if (!vaxRes.ok || !medRes.ok || !logRes.ok) {
        throw new Error("Failed to fetch");
      }
      const [vax, meds, logs] = await Promise.all([
        vaxRes.json(),
        medRes.json(),
        logRes.json(),
      ]);
      setVaccinations(vax as Vaccination[]);
      setMedications(meds as Medication[]);
      setCareLogs(logs as CareLog[]);
    } catch (err) {
      console.error("Failed to fetch calendar data", err);
      setFetchError(true);
    } finally {
      setDataLoading(false);
    }
  }, [activePetId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- Combine into TimelineEvent[] ---
  const allEvents = useMemo<TimelineEvent[]>(() => {
    const events: TimelineEvent[] = [];

    // Vaccinations
    for (const v of vaccinations) {
      const { status, borderColor } = getVaxStatus(v.expiry_date);
      const date = toDateOnly(v.date_administered);
      const expStr = v.expiry_date
        ? `Expires ${new Date(v.expiry_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
        : "No expiry date";
      events.push({
        id: `vax-${v.id}`,
        type: "vaccination",
        date,
        title: `${v.name} vaccine`,
        subtitle: expStr,
        status,
        icon: "💉",
        borderColor,
        linkTo: "/health",
      });
    }

    // Medications
    for (const m of medications) {
      const date = toDateOnly(m.start_date);
      const status: EventStatus = m.is_active ? "active" : "paused";
      const borderColor = m.is_active
        ? "border-l-success"
        : "border-l-gray-300";
      const detail = [m.dosage, m.frequency].filter(Boolean).join(" — ");
      events.push({
        id: `med-${m.id}`,
        type: "medication",
        date,
        title: `${m.name} ${m.dosage}`,
        subtitle: detail || m.frequency,
        status,
        icon: "💊",
        borderColor,
        linkTo: "/health",
      });
    }

    // Care logs
    for (const log of careLogs) {
      const date = toDateOnly(log.logged_at);
      const icon = CARE_LOG_ICONS[log.type] ?? "📝";
      const label = CARE_LOG_LABELS[log.type] ?? log.type;
      const detailParts: string[] = [];
      if (log.amount) detailParts.push(log.amount);
      if (log.duration_minutes != null) detailParts.push(`${log.duration_minutes} min`);
      const subtitle = detailParts.length > 0 ? detailParts.join(" · ") : log.description;
      events.push({
        id: `log-${log.id}`,
        type: "care-log",
        date,
        title: `${label}: ${log.description.length > 40 ? log.description.slice(0, 40) + "…" : log.description}`,
        subtitle,
        status: "completed",
        icon,
        borderColor: "border-l-blue-500",
        linkTo: "/care-log",
        careLogType: log.type,
      });
    }

    // Sort by date descending (newest first)
    events.sort((a, b) => b.date.localeCompare(a.date));
    return events;
  }, [vaccinations, medications, careLogs]);

  // --- Filter by type ---
  const filteredEvents = useMemo(() => {
    if (filter === "all") return allEvents;
    const typeMap: Record<Exclude<FilterType, "all">, EventType> = {
      vaccines: "vaccination",
      medications: "medication",
      care: "care-log",
    };
    return allEvents.filter((e) => e.type === typeMap[filter]);
  }, [allEvents, filter]);

  // --- Filter by month ---
  const monthEvents = useMemo(() => {
    const monthStart = currentMonth;
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
    const startStr = monthStart.toISOString().split("T")[0];
    const endStr = monthEnd.toISOString().split("T")[0];
    return filteredEvents.filter((e) => e.date >= startStr && e.date <= endStr);
  }, [filteredEvents, currentMonth]);

  // --- Group by date ---
  const groupedEvents = useMemo(() => {
    const groups: { date: string; events: TimelineEvent[] }[] = [];
    const seen = new Map<string, number>();
    for (const e of monthEvents) {
      if (seen.has(e.date)) {
        groups[seen.get(e.date)!].events.push(e);
      } else {
        seen.set(e.date, groups.length);
        groups.push({ date: e.date, events: [e] });
      }
    }
    return groups;
  }, [monthEvents]);

  // --- Upcoming summary (next 7 days) ---
  const upcomingSummary = useMemo(() => {
    const now = new Date();
    const nowStr = now.toISOString().split("T")[0];
    const weekEnd = new Date(now);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndStr = weekEnd.toISOString().split("T")[0];

    let vaxExpiring = 0;
    let medActive = 0;
    let careCount = 0;

    for (const e of allEvents) {
      if (e.date < nowStr || e.date > weekEndStr) continue;
      if (e.type === "vaccination" && (e.status === "overdue" || e.status === "expiring-soon" || e.status === "due-soon")) {
        vaxExpiring++;
      } else if (e.type === "medication" && e.status === "active") {
        medActive++;
      } else if (e.type === "care-log") {
        careCount++;
      }
    }
    return { vaxExpiring, medActive, careCount, total: vaxExpiring + medActive + careCount };
  }, [allEvents]);

  // --- Month navigation ---
  const goToPrevMonth = () => {
    setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1));
  };
  const goToNextMonth = () => {
    setCurrentMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1));
  };
  const isCurrentMonth =
    currentMonth.getFullYear() === new Date().getFullYear() &&
    currentMonth.getMonth() === new Date().getMonth();

  // --- Loading state ---
  if (petLoading) {
    return (
      <Layout title="Calendar">
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin h-8 w-8 border-4 border-primary-500 border-t-transparent rounded-full" />
        </div>
      </Layout>
    );
  }

  // --- No pet state ---
  if (!activePet) {
    return (
      <Layout title="Calendar">
        <div className="text-center py-16">
          <span className="text-5xl block mb-4">📅</span>
          <h2 className="text-xl font-semibold text-text-primary mb-2">
            No Pet Selected
          </h2>
          <p className="text-sm text-text-secondary">
            Add a pet to see their calendar.
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Calendar">
      <div className="space-y-4">
        {/* ============================================
            Page header
            ============================================ */}
        <div>
          <h2 className="text-2xl font-bold text-text-primary">
            Smart Calendar
          </h2>
          <p className="text-text-secondary text-sm mt-1">
            All {activePet.name}&apos;s health and care events in one timeline.
          </p>
        </div>

        {/* ============================================
            Upcoming summary card
            ============================================ */}
        <Card className="border-l-4 border-l-primary-500">
          <div className="flex items-center gap-3">
            <span className="text-2xl">📋</span>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-text-primary text-sm">
                Next 7 Days
              </h3>
              {upcomingSummary.total > 0 ? (
                <p className="text-xs text-text-secondary mt-0.5">
                  {upcomingSummary.vaxExpiring > 0 &&
                    `${upcomingSummary.vaxExpiring} vaccine${upcomingSummary.vaxExpiring > 1 ? "s" : ""} expiring · `}
                  {upcomingSummary.medActive > 0 &&
                    `${upcomingSummary.medActive} active medication${upcomingSummary.medActive > 1 ? "s" : ""} · `}
                  {upcomingSummary.careCount > 0 &&
                    `${upcomingSummary.careCount} care log${upcomingSummary.careCount > 1 ? "s" : ""}`}
                </p>
              ) : (
                <p className="text-xs text-text-muted mt-0.5">
                  No upcoming events this week
                </p>
              )}
            </div>
            {upcomingSummary.total > 0 && (
              <Badge variant={upcomingSummary.vaxExpiring > 0 ? "warning" : "info"} dot>
                {upcomingSummary.total}
              </Badge>
            )}
          </div>
        </Card>

        {/* ============================================
            Month navigation
            ============================================ */}
        <div className="flex items-center justify-between">
          <button
            onClick={goToPrevMonth}
            className="p-2 rounded-lg hover:bg-gray-100 text-text-secondary hover:text-text-primary transition-colors"
            aria-label="Previous month"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="text-center">
            <h3 className="text-lg font-semibold text-text-primary">
              {formatMonthYear(currentMonth)}
            </h3>
            {isCurrentMonth && (
              <span className="text-xs text-primary-500 font-medium">Current month</span>
            )}
          </div>
          <button
            onClick={goToNextMonth}
            className="p-2 rounded-lg hover:bg-gray-100 text-text-secondary hover:text-text-primary transition-colors"
            aria-label="Next month"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* ============================================
            Filter pills
            ============================================ */}
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {([
            { key: "all", label: "All", icon: "📋" },
            { key: "vaccines", label: "Vaccines", icon: "💉" },
            { key: "medications", label: "Medications", icon: "💊" },
            { key: "care", label: "Care", icon: "📝" },
          ] as const).map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors flex-shrink-0 ${
                filter === key
                  ? "bg-primary-500 text-white shadow-sm"
                  : "bg-white text-text-secondary border border-gray-200 hover:bg-gray-50"
              }`}
            >
              <span className="text-base leading-none">{icon}</span>
              {label}
            </button>
          ))}
        </div>

        {/* ============================================
            Timeline
            ============================================ */}
        {dataLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin h-8 w-8 border-4 border-primary-500 border-t-transparent rounded-full" />
          </div>
        ) : fetchError ? (
          <ErrorCard
            message="Could not load calendar data. Check your connection and try again."
            onRetry={fetchData}
          />
        ) : groupedEvents.length === 0 ? (
          <Card>
            <div className="text-center py-10 text-text-muted">
              <span className="text-4xl block mb-3">📅</span>
              <p className="text-sm font-medium">No events recorded yet</p>
              <p className="text-xs mt-1 max-w-xs mx-auto">
                {filter !== "all"
                  ? "Try selecting a different filter or add new records."
                  : `${activePet.name}'s vaccines, medications, and care logs will appear here.`}
              </p>
            </div>
          </Card>
        ) : (
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-[19px] top-2 bottom-2 w-0.5 bg-gray-200" />

            <div className="space-y-0">
              {groupedEvents.map((group) => (
                <div key={group.date} className="relative">
                  {/* Date header */}
                  <div className="sticky top-14 z-10 bg-bg-app py-2 pl-10">
                    <span className="text-xs font-semibold text-text-secondary uppercase tracking-wide">
                      {formatDateLabel(group.date)}
                    </span>
                  </div>

                  {/* Events for this date */}
                  <div className="space-y-2">
                    {group.events.map((event) => (
                      <Link
                        key={event.id}
                        to={event.linkTo}
                        className="block relative pl-10 group"
                      >
                        {/* Timeline dot */}
                        <div
                          className={`absolute left-[15px] top-4 w-[9px] h-[9px] rounded-full border-2 border-white z-[1] ${
                            event.type === "vaccination"
                              ? event.status === "overdue"
                                ? "bg-danger"
                                : event.status === "expiring-soon" || event.status === "due-soon"
                                  ? "bg-warning"
                                  : "bg-success"
                              : event.type === "medication"
                                ? event.status === "active"
                                  ? "bg-success"
                                  : "bg-gray-400"
                                : "bg-blue-500"
                          }`}
                        />

                        {/* Event card */}
                        <div
                          className={`bg-white rounded-lg shadow-sm border border-l-4 ${event.borderColor} border-gray-100 p-3 hover:shadow-md transition-shadow cursor-pointer`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-lg leading-none">{event.icon}</span>
                                <h4 className="font-medium text-sm text-text-primary truncate">
                                  {event.title}
                                </h4>
                              </div>
                              <p className="text-xs text-text-secondary mt-1 ml-7">
                                {event.subtitle}
                              </p>
                            </div>
                            <div className="flex-shrink-0">
                              {event.type === "vaccination" ? (
                                <VaxStatusBadge status={event.status} />
                              ) : event.type === "medication" ? (
                                <Badge variant={event.status === "active" ? "success" : "neutral"}>
                                  {event.status === "active" ? "Active" : "Paused"}
                                </Badge>
                              ) : (
                                <Badge variant="info">{CARE_LOG_LABELS[event.careLogType!] ?? "Done"}</Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
