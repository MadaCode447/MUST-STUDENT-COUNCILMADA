import Link from "next/link";

// TODO(admin): replace placeholders with the Council's real contact details and social links.
const CONTACT = {
  email: process.env.NEXT_PUBLIC_COUNCIL_EMAIL ?? "studentcouncil@example.com",
  phone: process.env.NEXT_PUBLIC_COUNCIL_PHONE ?? "+265 000 000 000",
  address: "Malawi University of Science and Technology, Thyolo, Malawi",
};

export function Footer() {
  return (
    <footer className="mt-24 bg-must-50 text-neutral-600">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 text-sm sm:grid-cols-3">
        <div>
          <p className="font-semibold text-[#1d1d1f]">MUST Student Council</p>
          <p className="mt-2 max-w-xs leading-relaxed">The official digital platform connecting the Student Council with every MUST student.</p>
        </div>
        <div>
          <p className="font-semibold text-[#1d1d1f]">Quick links</p>
          <ul className="mt-2 space-y-1.5">
            <li><Link href="/elections" className="hover:text-black">Vote</Link></li>
            <li><Link href="/events" className="hover:text-black">Events</Link></li>
            <li><Link href="/register" className="hover:text-black">Register</Link></li>
            <li><Link href="/feedback" className="hover:text-black">Complaints &amp; suggestions</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-[#1d1d1f]">Contact</p>
          <p className="mt-2">{CONTACT.address}</p>
          <p>{CONTACT.email}</p>
          <p>{CONTACT.phone}</p>
          {/* TODO(admin): add Facebook / WhatsApp / X links here */}
        </div>
      </div>
      <p className="border-t border-black/5 py-5 text-center text-xs text-neutral-500">© {new Date().getFullYear()} MUST Student Council</p>
    </footer>
  );
}
