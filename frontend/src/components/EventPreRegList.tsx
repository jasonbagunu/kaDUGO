import { useState } from "react";
import { Link } from "react-router";
import { Users } from "lucide-react";
import { Badge, SearchInput, Select } from "./ui";
import PreRegActions from "./PreRegActions";
import PreRegDetails, { lastDonationText } from "./PreRegDetails";
import { useApi, useDebounced } from "../lib/useApi";
import type { ApiPreReg, Paged } from "../lib/api";

const attendanceOpts = [
  { label: "All statuses", value: "" },
  { label: "Pre-registered", value: "Pre-registered" },
  { label: "Arrived", value: "Arrived" },
  { label: "Did Not Arrive", value: "Did Not Arrive" },
];

function Row({ p, onChanged }: { p: ApiPreReg; onChanged: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <tr className="hover:bg-[#F9F8F7] transition-colors">
      <td className="py-3 px-4">
        <button onClick={() => setOpen(true)} className="font-medium text-[#1C1C2E] hover:text-[#7C2D3E] hover:underline text-left cursor-pointer">{p.name}</button>
        <div className="text-[10px] font-mono text-[#9CA3AF]">{p.id}</div>
        {p.donorId && <Link to={`/donors/${p.donorId}`} className="text-[10px] font-mono text-[#7C2D3E] hover:underline">{p.donorId}</Link>}
      </td>
      <td className="py-3 px-4 text-xs text-[#6B7280]">{p.contact}</td>
      <td className="py-3 px-4">
        {p.bloodType ? (
          <span className="inline-flex items-center justify-center w-9 h-6 bg-[#FDF2F4] text-[#7C2D3E] rounded text-xs font-bold border border-[#F0D0D6]">{p.bloodType}</span>
        ) : (
          <span className="text-xs text-[#9CA3AF]">Unknown</span>
        )}
      </td>
      <td className="py-3 px-4 text-xs text-[#6B7280] whitespace-nowrap" data-testid="last-donation-cell">{lastDonationText(p)}</td>
      <td className="py-3 px-4 text-xs text-[#6B7280] whitespace-nowrap">{p.date}</td>
      <td className="py-3 px-4"><Badge status={p.attendance} /></td>
      <td className="py-3 px-4"><Badge status={p.outcome} /></td>
      <td className="py-3 px-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button onClick={() => setOpen(true)} className="text-xs font-medium text-[#6B7280] hover:text-[#1C1C2E] hover:underline cursor-pointer">Details</button>
          <PreRegActions preReg={p} onChanged={onChanged} />
        </div>
        <PreRegDetails preReg={p} open={open} onClose={() => setOpen(false)} onChanged={onChanged} />
      </td>
    </tr>
  );
}

// Everyone who pre-registered for ONE donation event: search, filter by status,
// open their registration details, update attendance, register as donor, record donation.
// Used inside each event on the Donation Events pages. The list reloads by itself
// when anything changes, and `onChanged` lets the page refresh the event's numbers.
export default function EventPreRegList({
  eventId, onChanged, compact = false,
}: {
  eventId: string;
  onChanged?: () => void | Promise<void>;
  compact?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [attendance, setAttendance] = useState("");
  const q = useDebounced(search.trim(), 300);

  const params = new URLSearchParams({ eventId, pageSize: "500" });
  if (q) params.set("search", q);
  if (attendance) params.set("attendance", attendance);
  const list = useApi<Paged<ApiPreReg>>(`/pre-registrations?${params.toString()}`);
  const rows = list.data?.items ?? [];
  const filtering = q !== "" || attendance !== "";

  const changed = async () => {
    await list.reload();
    await onChanged?.();
  };

  return (
    <div>
      <div className={`flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between ${compact ? "mb-3" : "mb-4"}`}>
        <p className="text-sm text-[#6B7280]">
          {list.data ? `${list.data.total} pre-registered donor${list.data.total === 1 ? "" : "s"}${filtering ? " match" : ""}` : "Loading..."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, contact or ID..." />
          <Select value={attendance} onChange={setAttendance} options={attendanceOpts} />
        </div>
      </div>

      {list.error && (
        <div className="mb-3 flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          <span>{list.error}</span>
          <button onClick={() => void list.reload()} className="font-medium underline cursor-pointer">Try again</button>
        </div>
      )}

      {list.data && rows.length === 0 ? (
        <div className="py-10 text-center text-[#6B7280]">
          <Users className="w-8 h-8 mx-auto mb-2 text-gray-300" />
          <p className="font-medium">{filtering ? "No one matches your search" : "No pre-registrations yet"}</p>
          {!filtering && <p className="text-sm mt-1">Share the public registration link to receive sign-ups.</p>}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E8E5E2]">
                {["Name", "Contact", "Blood Type", "Last Donation", "Reg. Date", "Attendance", "Donation", "Actions"].map((h) => (
                  <th key={h} className="text-left py-3 px-4 text-xs font-semibold text-[#6B7280] uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F0ED]">
              {rows.map((p) => <Row key={p.id} p={p} onChanged={changed} />)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
