import Link from "next/link";

// Official MUST Student Council contact details.
const CONTACT = {
  email: "studentcouncil@must.ac.mw",
  phone: "+265998 657 432",
  address: "Malawi University of Science and Technology, Thyolo, Malawi",
};

const linkClass = "text-neutral-600 transition duration-200 hover:text-black hover:underline underline-offset-4";

export function Footer() {
  return (
    <footer className="mt-28 border-t border-black/5 bg-must-50 text-[14px] text-neutral-600">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        <div>
          <p className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">MUST Student Council</p>
          <p className="mt-3 max-w-xs leading-relaxed text-neutral-500">The official digital platform connecting the Student Council with every MUST student.</p>
        </div>
        <div>
          <p className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">Quick links</p>
          <ul className="mt-3 space-y-2.5">
            <li><Link href="/elections" className={linkClass}>Vote</Link></li>
            <li><Link href="/events" className={linkClass}>Events</Link></li>
            <li><Link href="/register" className={linkClass}>Register</Link></li>
            <li><Link href="/feedback" className={linkClass}>Complaints &amp; suggestions</Link></li>
          </ul>
        </div>
        <div className="sm:col-span-2 lg:col-span-1">
          <p className="text-[15px] font-semibold tracking-tight text-[#1d1d1f]">Contact</p>
          <div className="mt-3 space-y-2 leading-relaxed">
            <p>{CONTACT.address}</p>
            <p><a href={`mailto:${CONTACT.email}`} className={linkClass}>{CONTACT.email}</a></p>
            <p><a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`} className={linkClass}>{CONTACT.phone}</a></p>
          </div>
          {/* TODO(admin): add Facebook / WhatsApp / X links here */}
        </div>
      </div>
      <div className="border-t border-black/5 px-4 py-6 text-center text-xs text-neutral-500">
        <p>© {new Date().getFullYear()} MUST Student Council</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>Developed by <strong className="font-semibold text-neutral-700">Madalitso Chimkwita</strong></span>
          <span aria-hidden="true">·</span>
          <a href="https://www.facebook.com/share/1F3fjEihxL/" target="_blank" rel="noopener noreferrer" aria-label="Facebook profile" className={`inline-flex items-center gap-1.5 ${linkClass}`}><i className="fa-brands fa-facebook-f text-base" aria-hidden="true" />Facebook</a>
          <span aria-hidden="true">·</span>
          <a href="https://www.instagram.com/espen_101?lqvp=MXFod2N0azlrd3Zv" target="_blank" rel="noopener noreferrer" aria-label="Instagram profile" className={`inline-flex items-center gap-1.5 ${linkClass}`}><i className="fa-brands fa-instagram text-base" aria-hidden="true" />Instagram</a>
        </div>
        <p className="mt-2">All Rights Reserved.</p>
      </div>
    </footer>
  );
}
