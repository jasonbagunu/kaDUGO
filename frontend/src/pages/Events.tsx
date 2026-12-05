import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Plus, Calendar, MapPin, Users, Droplets, ChevronRight, ChevronDown, Trash2, RotateCcw } from "lucide-react";
import { Badge, PageHeader, PrimaryButton, SearchInput, Select, Toast } from "../components/ui";
import EventFormModal from "../components/EventFormModal";
import RemoveEventModal, { type RemoveResult } from "../components/RemoveEventModal";
import EventPreRegList from "../components/EventPreRegList";
import Pagination from "../components/Pagination";
import { useData } from "../context/DataContext";
import { useApi, useDebounced } from "../lib/useApi";
import { api, errorMessage, type ApiEvent } from "../lib/api";

const statusOpts = [
  { label: "All Status", value: "" },
  { label: "Upcoming", value: "Upcoming" },
  { label: "Ongoing", value: "Ongoing" },
  { label: "Completed", value: "Completed" },
  { label: "Cancelled", value: "Cancelled" },
];

interface EventsPage {
  events: ApiEvent[]; total: number; page: number; pageSize: number;
  statusCounts: Record<string, number>; archivedCount: number;
}

export default function Events() {
    const [searchParams, setSearchParams] = useSearchParams();
  const { toast, showToast } = useData();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [view, setView] = useState<"active" | "removed">("active");
  const [removeTarget, setRemoveTarget] = useState<ApiEvent | null>(null);
  // Events whose pre-registered donors list is open (each event has its own list).
  const [openLists, setOpenLists] = useState<Set<string>>(new Set());
  const toggleList = (id: string) => setOpenLists((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const q = useDebounced(search.trim(), 300);
  useEffect(() => { setPage(1); }, [q, status, pageSize, view]);

  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (q) params.set("search", q);
  if (status) params.set("status", status);
  if (view === "removed") params.set("archived", "only");
  const { data, loading, error, reload } = useApi<EventsPage>(`/events?${params.toString()}`);
  const filtered = data?.events ?? [];
  const total = data?.total ?? 0;
  const counts = data?.statusCounts ?? {};
  const allEvents = Object.values(counts).reduce((a, b) => a + b, 0);
  const archivedCount = data?.archivedCount ?? 0;

  const restore = async (event: ApiEvent) => {
    try {
      await api(`/events/${event.id}/restore`, { method: "POST" });
      void reload();
      showToast(`"${event.name}" was restored. Registration stays closed until you reopen it.`);
    } catch (e) {
      showToast(errorMessage(e), "error");
    }
  };

  // The old /events/create address opens the pop-up (?create=1) so existing links still work.
  const [createOpen, setCreateOpen] = useState(searchParams.get("create") === "1");
  const closeCreate = () => {
    setCreateOpen(false);
    if (searchParams.has("create")) setSearchParams({}, { replace: true });
  };

  return (
    <div>
      <PageHeader
        title="Donation Events"
        subtitle={`${allEvents} blood donation events`}
        actions={
          <PrimaryButton onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> Create Event
          </PrimaryButton>
        }
      />

      <EventFormModal
        open={createOpen}
        onClose={closeCreate}
        onCreated={(event) => {
          closeCreate();
          setPage(1);
          void reload();
          showToast(`Event "${event.name}" created as ${event.id}.`);
        }}
      />

      <RemoveEventModal
        open={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        events={filtered}
        eventId={removeTarget?.id}
        onRemoved={(r: RemoveResult) => {
          void reload();
          showToast(r.result === "archived" ? `"${r.name}" was archived. Its records were kept.` : `"${r.name}" was deleted.`);
        }}
      />

      {/* Summary (counted over every event, not just this page) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {(["Upcoming", "Ongoing", "Completed", "Cancelled"] as const).map((s) => {
          const count = counts[s] ?? 0;
          const colors: Record<string, string> = {
            Upcoming: "bg-blue-50 border-blue-200 text-blue-700",
            Ongoing: "bg-green-50 border-green-200 text-green-700",
            Completed: "bg-gray-50 border-gray-200 text-gray-600",
            Cancelled: "bg-red-50 border-red-200 text-red-700",
          };
          return (
            <div key={s} className={`rounded-xl border p-3 flex items-center gap-3 ${colors[s]}`}>
              <div className={`text-2xl font-bold`} style={{ fontFamily: "Outfit, sans-serif" }}>{count}</div>
              <div className="text-xs font-medium">{s}</div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search event name, location..." />
        <Select value={status} onChange={setStatus} options={statusOpts} />
        <Select value={view} onChange={(v) => setView(v as "active" | "removed")} options={[
          { label: "Active events", value: "active" },
          { label: `Removed events (${archivedCount})`, value: "removed" },
        ]} />
        <span className="text-xs text-[#6B7280] ml-auto">{total} events</span>
      </div>

      {loading && !data && <div className="py-16 text-center text-sm text-[#6B7280]">Loading events...</div>}
      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          <span>{error}</span>
          <button onClick={() => void reload()} className="font-medium underline cursor-pointer">Try again</button>
        </div>
      )}
      {data && filtered.length === 0 && (
        <div className="py-16 text-center text-[#6B7280]">
          <p className="font-medium">{view === "removed" ? "No removed events" : allEvents === 0 ? "No events yet" : "No events match your filters"}</p>
          {allEvents === 0 && view === "active" && <p className="text-xs mt-1">Click Create Event to schedule your first donation drive.</p>}
        </div>
      )}

      {/* Event cards */}
      <div className="space-y-3">
        {filtered.map((event) => {
          const conversionRate = event.totalRegistered > 0
            ? Math.round((event.donations / event.totalRegistered) * 100)
            : 0;
          const listOpen = openLists.has(event.id);

          return (
            <div key={event.id} className="bg-white rounded-xl border border-[#E8E5E2] shadow-sm hover:border-[#D0C8C2] transition-colors">
              <div className="p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge status={event.status} />
                      {event.archived && <span className="text-[10px] bg-gray-100 text-gray-600 border border-gray-200 rounded-full px-2 py-0.5 font-medium">Archived</span>}
                      {event.registrationOpen && (
                        <span className="text-[10px] bg-[#FDF2F4] text-[#7C2D3E] border border-[#F0D0D6] rounded-full px-2 py-0.5 font-medium">Registration Open</span>
                      )}
                    </div>
                    <h3 className="font-bold text-[#1C1C2E] text-base leading-snug" style={{ fontFamily: "Outfit, sans-serif" }}>{event.name}</h3>
                    <div className="flex flex-wrap items-center gap-3 mt-2">
                      <div className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                        <Calendar className="w-3.5 h-3.5" />
                        {event.date} · {event.startTime} – {event.endTime}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                        <MapPin className="w-3.5 h-3.5" />
                        {event.location}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {event.archived ? (
                      <button onClick={() => void restore(event)} className="flex items-center gap-1.5 text-xs border border-[#E8E5E2] hover:bg-gray-50 text-[#6B7280] rounded-lg px-2.5 py-1.5 font-medium cursor-pointer">
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                    ) : (
                      <button onClick={() => setRemoveTarget(event)} className="flex items-center gap-1.5 text-xs border border-red-200 text-red-600 hover:bg-red-50 rounded-lg px-2.5 py-1.5 font-medium cursor-pointer" title="Remove this event">
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                    <Link to={`/events/${event.id}`} className="flex items-center gap-1.5 text-sm text-[#7C2D3E] hover:text-[#6B2535] font-medium whitespace-nowrap">
                      View Details <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-4 pt-4 border-t border-[#E8E5E2]">
                  {[
                    { label: "Total Sign-ups", value: event.totalRegistered, icon: Users },
                    { label: "Pre-Registered", value: event.preRegistered, icon: Users },
                    { label: "Arrived", value: event.arrived, icon: Users },
                    { label: "Eligible", value: event.eligibleDonors, icon: Users },
                    { label: "Donations", value: event.donations, icon: Droplets },
                    { label: "Blood Units", value: event.bloodUnits, icon: Droplets },
                  ].map(({ label, value, icon: Icon }) => (
                    <div key={label} className="text-center">
                      <div className="text-xl font-bold text-[#1C1C2E]" style={{ fontFamily: "Outfit, sans-serif" }}>{value}</div>
                      <div className="text-[10px] text-[#9CA3AF] font-medium uppercase tracking-wide">{label}</div>
                    </div>
                  ))}
                </div>

                {event.status !== "Upcoming" && event.totalRegistered > 0 && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs text-[#6B7280] mb-1">
                      <span>Conversion rate (donations / total sign-ups)</span>
                      <span className="font-semibold text-[#1C1C2E]">{conversionRate}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#7C2D3E] rounded-full" style={{ width: `${conversionRate}%` }} />
                    </div>
                  </div>
                )}

                {/* Everyone who pre-registered for THIS event */}
                <div className="mt-4 pt-3 border-t border-[#E8E5E2]">
                  <button
                    onClick={() => toggleList(event.id)}
                    aria-expanded={listOpen}
                    data-testid={`prereg-toggle-${event.id}`}
                    className="flex items-center gap-2 text-sm font-medium text-[#7C2D3E] hover:text-[#6B2535] cursor-pointer"
                  >
                    {listOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    Pre-registered donors ({event.totalRegistered})
                  </button>
                  {listOpen && (
                    <div className="mt-3">
                      <EventPreRegList eventId={event.id} compact onChanged={reload} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {data && total > 0 && (
        <div className="mt-4 bg-white rounded-xl border border-[#E8E5E2] shadow-sm">
          <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} onPageSize={setPageSize} pageSizes={[5, 10, 25]} />
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  );
}
