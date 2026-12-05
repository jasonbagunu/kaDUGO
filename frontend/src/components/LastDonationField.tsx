import { todayLocal } from "../lib/age";

// "When was your last blood donation?": a date picker plus a "first time" tick box.
// Used on the public pre-registration form and when staff correct a sign-up.
export interface LastDonationValue {
  lastDonationDate: string; // "YYYY-MM-DD" or ""
  firstTimeDonor: boolean;
}

export const EMPTY_LAST_DONATION: LastDonationValue = { lastDonationDate: "", firstTimeDonor: false };

// Why the answer cannot be submitted yet (empty when it is fine). `required` is true on the public form.
export function lastDonationProblem(v: LastDonationValue, required: boolean, dob?: string | null): string {
  if (v.firstTimeDonor) return "";
  if (!v.lastDonationDate) return required ? "Enter the date of your last blood donation, or tick \"This is my first time donating blood\"." : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.lastDonationDate)) return "Enter a valid date for the last blood donation.";
  if (v.lastDonationDate > todayLocal()) return "The last donation date cannot be in the future.";
  if (dob && v.lastDonationDate < dob) return "The last donation date cannot be before the date of birth.";
  return "";
}

export default function LastDonationField({
  value, onChange, idPrefix = "last-donation", inputClassName, label = "When was your last blood donation?", hint, required = true,
}: {
  value: LastDonationValue;
  onChange: (v: LastDonationValue) => void;
  idPrefix?: string;
  inputClassName?: string;
  label?: string;
  hint?: string;
  required?: boolean;
}) {
  const inputClass =
    inputClassName ??
    "w-full border border-[#E8E5E2] rounded-lg px-3 py-2.5 text-sm text-[#1C1C2E] focus:outline-none focus:ring-2 focus:ring-[#7C2D3E]/20 focus:border-[#7C2D3E] disabled:bg-gray-50 disabled:text-[#9CA3AF]";
  return (
    <div>
      <label htmlFor={`${idPrefix}-date`} className="block text-sm font-medium text-[#1C1C2E] mb-1.5">
        {label}{required && <span className="text-[#7C2D3E] ml-0.5">*</span>}
      </label>
      <input
        id={`${idPrefix}-date`}
        data-testid="last-donation-date"
        type="date"
        min="1900-01-01"
        max={todayLocal()}
        value={value.firstTimeDonor ? "" : value.lastDonationDate}
        disabled={value.firstTimeDonor}
        onChange={(e) => onChange({ lastDonationDate: e.target.value, firstTimeDonor: false })}
        className={inputClass}
      />
      <label className="flex items-center gap-2 mt-2 text-sm text-[#1C1C2E] cursor-pointer select-none">
        <input
          id={`${idPrefix}-first`}
          data-testid="first-time-donor"
          type="checkbox"
          checked={value.firstTimeDonor}
          onChange={(e) => onChange({ lastDonationDate: "", firstTimeDonor: e.target.checked })}
          className="w-4 h-4 accent-[#7C2D3E] cursor-pointer"
        />
        This is my first time donating blood
      </label>
      {hint && <p className="text-xs text-[#9CA3AF] mt-1">{hint}</p>}
    </div>
  );
}
