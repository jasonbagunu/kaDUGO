import { useEffect, useState } from "react";
import { AlertTriangle, Archive, Trash2 } from "lucide-react";
import { ConfirmDialog, FormField, Modal, SecondaryButton, SelectInput } from "./ui";
import { api, errorMessage, type ApiEvent } from "../lib/api";

export type RemoveResult = { result: "deleted" | "archived"; id: string; name: string };

/** What removing an event will do, in plain words (mirrors the server rule). */
export function removalOutcome(e: ApiEvent) {
  const hasRecords = e.donations > 0 || e.totalRegistered > 0;
  return hasRecords
    ? `"${e.name}" has ${e.donations} donation record${e.donations === 1 ? "" : "s"} and ${e.totalRegistered} pre-registration${e.totalRegistered === 1 ? "" : "s"}. It will be archived, not erased: it disappears from active event lists and registration closes, but every record stays and it can be restored.`
    : `"${e.name}" has no donation records or pre-registrations, so it will be deleted permanently.`;
}

/**
 * Two steps: pick/read what will happen, then a confirmation dialog.
 * Pass `eventId` to lock the event (used on the event's own page).
 */
export default function RemoveEventModal({ open, onClose, events, eventId, onRemoved }: {
  open: boolean; onClose: () => void; events: ApiEvent[]; eventId?: string; onRemoved: (r: RemoveResult) => void;
}) {
  const [selected, setSelected] = useState(eventId ?? "");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { if (open) { setSelected(eventId ?? ""); setError(""); setConfirmOpen(false); } }, [open, eventId]);

  const event = events.find((e) => e.id === selected);
  const options = [{ label: "Select an event", value: "" }, ...events.map((e) => ({ label: `${e.name} (${e.date})`, value: e.id }))];
  const willArchive = !!event && (event.donations > 0 || event.totalRegistered > 0);

  const doRemove = async () => {
    if (!event) return;
    setBusy(true);
    setError("");
    try {
      const res = await api<{ result: "deleted" | "archived" }>(`/events/${event.id}`, { method: "DELETE" });
      setConfirmOpen(false);
      onRemoved({ result: res.result, id: event.id, name: event.name });
      onClose();
    } catch (err) {
      setConfirmOpen(false);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal open={open && !confirmOpen} onClose={onClose} title="Remove Event" size="sm">
        <div className="space-y-4">
          {!eventId && (
            <FormField label="Event to remove">
              <SelectInput value={selected} onChange={setSelected} options={options} />
            </FormField>
          )}
          {event ? (
            <div className={`flex gap-3 rounded-lg border px-3 py-3 text-xs leading-relaxed ${willArchive ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-red-50 border-red-200 text-red-700"}`}>
              {willArchive ? <Archive className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{removalOutcome(event)}</span>
            </div>
          ) : (
            <p className="text-xs text-[#6B7280]">Choose an event to see what will happen to it. Events with records are archived so history is never lost.</p>
          )}
          {error && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2">{error}</div>}
          <div className="flex justify-end gap-2 pt-1">
            <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
            <button
              type="button"
              disabled={!event}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Remove Event
            </button>
          </div>
        </div>
      </Modal>
      <ConfirmDialog
        open={open && confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => { if (!busy) void doRemove(); }}
        title="Remove this event?"
        message={event ? `${removalOutcome(event)} This action will be recorded in the audit log.` : ""}
        confirmLabel={willArchive ? "Archive Event" : "Delete Event"}
        danger
      />
    </>
  );
}
