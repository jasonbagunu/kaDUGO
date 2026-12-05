import { useEffect, useState } from "react";
import { Link } from "react-router";
import { PackageCheck, Trash2, Droplet } from "lucide-react";
import { Badge, PageHeader, SearchInput, Select, Table, Td } from "../components/ui";
import DonationsTabs from "../components/DonationsTabs";
import Pagination from "../components/Pagination";
import { useApi, useDebounced } from "../lib/useApi";
import type { ApiClosedUnitsPage } from "../lib/api";

type View = "all" | "issued" | "disposed";

const BLOOD_TYPE_OPTS = [
  { label: "All Blood Types", value: "" },
  ...["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => ({ label: b, value: b })),
];

// Blood units that have left the inventory for good: issued (given out) or disposed
// (discarded). They appear here automatically the moment their status changes, and
// every unit keeps its full traceability history.
export default function IssuedDisposed() {
  const [view, setView] = useState<View>("all");
  const [search, setSearch] = useState("");
  const [bloodType, setBloodType] = useState("");
  const q = useDebounced(search.trim(), 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  useEffect(() => { setPage(1); }, [view, q, bloodType, pageSize]);

  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (view !== "all") params.set("type", view);
  if (q) params.set("search", q);
  if (bloodType) params.set("bloodType", bloodType);
  const list = useApi<ApiClosedUnitsPage>(`/blood-units/closed?${params.toString()}`);
  const rows = list.data?.items ?? [];
  const counts = list.data?.counts ?? { issued: 0, disposed: 0 };

  const dateHeader = view === "issued" ? "Date Issued" : view === "disposed" ? "Date Disposed" : "Date Issued / Disposed";
  const remarksHeader = view === "issued" ? "Remarks" : view === "disposed" ? "Reason for Disposal" : "Remarks / Reason for Disposal";

  const tabs: { id: View; label: string; count: number; icon: typeof Droplet }[] = [
    { id: "all", label: "All", count: counts.issued + counts.disposed, icon: Droplet },
    { id: "issued", label: "Issued", count: counts.issued, icon: PackageCheck },
    { id: "disposed", label: "Disposed", count: counts.disposed, icon: Trash2 },
  ];

  return (
    <div>
      <PageHeader title="Donations" subtitle="Issued and disposed blood units: records that have left the inventory" />
      <DonationsTabs />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
        <div className="rounded-xl border border-blue-200 bg-blue-50 text-blue-700 p-3 flex items-center gap-3">
          <div className="text-2xl font-bold" style={{ fontFamily: "Outfit, sans-serif" }} data-testid="issued-count">{counts.issued}</div>
          <div className="text-xs font-medium">Issued units (given out to hospitals or offices)</div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3 flex items-center gap-3">
          <div className="text-2xl font-bold" style={{ fontFamily: "Outfit, sans-serif" }} data-testid="disposed-count">{counts.disposed}</div>
          <div className="text-xs font-medium">Disposed units (discarded, with the reason recorded)</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E8E5E2] shadow-sm">
        <div className="p-4 border-b border-[#E8E5E2] flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <div className="flex items-center gap-1 bg-[#F3F0ED] rounded-lg p-1 w-fit" role="tablist" aria-label="Issued or disposed">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={view === t.id}
                data-testid={`closed-tab-${t.id}`}
                onClick={() => setView(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer transition-colors ${
                  view === t.id ? "bg-white text-[#7C2D3E] shadow-sm" : "text-[#6B7280] hover:text-[#1C1C2E]"
                }`}
              >
                <t.icon className="w-3.5 h-3.5" /> {t.label} <span className="text-xs opacity-70">({t.count})</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search unit ID, donation or donor..." />
            <Select value={bloodType} onChange={setBloodType} options={BLOOD_TYPE_OPTS} />
          </div>
        </div>

        <Table headers={["Blood Unit ID", "Blood Type", "Date of Donation", dateHeader, "Status", remarksHeader, "Actions"]}>
          {rows.map((u) => (
            <tr key={u.id} className="hover:bg-[#F9F8F7] transition-colors" data-testid="closed-row">
              <Td>
                <Link to={`/blood-units/${u.id}`} className="text-xs font-mono text-[#7C2D3E] hover:underline font-medium">{u.id}</Link>
                <div className="text-[10px] text-[#9CA3AF]">{u.component}</div>
              </Td>
              <Td>
                <span className="inline-flex items-center justify-center w-9 h-6 bg-[#FDF2F4] text-[#7C2D3E] rounded text-xs font-bold border border-[#F0D0D6]">{u.bloodType}</span>
              </Td>
              <Td><span className="text-xs text-[#6B7280]">{u.donationDate}</span></Td>
              <Td><span className="text-xs text-[#1C1C2E] font-medium">{u.closedDate}</span></Td>
              <Td><Badge status={u.status} /></Td>
              <Td><span className="text-xs text-[#6B7280]">{u.remarks || "—"}</span></Td>
              <Td>
                <Link to={`/blood-units/${u.id}`} className="text-xs text-[#7C2D3E] hover:underline font-medium whitespace-nowrap">View Traceability</Link>
              </Td>
            </tr>
          ))}
        </Table>

        {list.loading && !list.data && <div className="py-12 text-center text-sm text-[#6B7280]">Loading records...</div>}
        {list.error && (
          <div className="m-4 flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
            <span>{list.error}</span>
            <button onClick={() => void list.reload()} className="font-medium underline cursor-pointer">Try again</button>
          </div>
        )}
        {list.data && rows.length === 0 && (
          <div className="py-16 text-center text-[#6B7280]">
            <Droplet className="w-8 h-8 mx-auto mb-2 text-gray-300" />
            <p className="font-medium">{q || bloodType ? "No units match your search" : view === "issued" ? "No issued units yet" : view === "disposed" ? "No disposed units yet" : "No issued or disposed units yet"}</p>
            <p className="text-xs mt-1">Units appear here automatically once they are issued or disposed of.</p>
          </div>
        )}
        {list.data && list.data.total > 0 && (
          <Pagination page={page} pageSize={pageSize} total={list.data.total} onPage={setPage} onPageSize={setPageSize} pageSizes={[10, 25, 50]} />
        )}
      </div>
    </div>
  );
}
