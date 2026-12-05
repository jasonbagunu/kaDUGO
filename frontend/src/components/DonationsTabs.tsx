import { NavLink } from "react-router";

// The two pages of the Donations module.
export default function DonationsTabs() {
  const tab = ({ isActive }: { isActive: boolean }) =>
    `px-5 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
      isActive ? "border-[#7C2D3E] text-[#7C2D3E]" : "border-transparent text-[#6B7280] hover:text-[#1C1C2E]"
    }`;
  return (
    <div className="flex overflow-x-auto border-b border-[#E8E5E2] mb-5" role="tablist" aria-label="Donations">
      <NavLink to="/donations" end className={tab}>Donation Records</NavLink>
      <NavLink to="/donations/issued-disposed" className={tab}>Issued &amp; Disposed Blood Units</NavLink>
    </div>
  );
}
