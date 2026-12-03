import type { ReactNode } from "react";

export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return (
    <div role="status" className={`mb-5 rounded-2xl border px-4 py-3 text-sm leading-relaxed ${error ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}>
      {error ?? ok}
    </div>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="hero-glow border-b border-black/5">
      <div className="mx-auto max-w-6xl px-4 pb-12 pt-14 sm:px-6 sm:pt-20">
        <h1 className="text-[2.25rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">{title}</h1>
        {sub && <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-neutral-500 sm:text-xl">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

export const Container = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 ${className}`}>{children}</div>
);

export function Progress({ value, max }: { value: number; max: number }) {
  const pct = Math.min(100, Math.round((value / Math.max(max, 1)) * 100));
  return (
    <div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-must-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-must-500 transition-all duration-700 ease-out" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-neutral-500">{pct}% of target</p>
    </div>
  );
}

export const DemoTag = () => <span className="badge badge-accent ml-2 !px-2 !py-0.5 text-[10px] font-semibold uppercase tracking-wide">Demo</span>;

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-3xl border border-dashed border-black/10 bg-white p-10 text-center text-sm leading-relaxed text-neutral-500">{children}</p>
);

export function Field({ label, name, type = "text", defaultValue, required, placeholder, help }: {
  label: string; name: string; type?: string; defaultValue?: string | number | null; required?: boolean; placeholder?: string; help?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="label">{label}{required && " *"}</label>
      <input id={name} name={name} type={type} defaultValue={defaultValue ?? ""} required={required} placeholder={placeholder} className="input" />
      {help && <p className="mt-1.5 text-xs text-neutral-500">{help}</p>}
    </div>
  );
}

export function TextArea({ label, name, defaultValue, rows = 4, required }: { label: string; name: string; defaultValue?: string | null; rows?: number; required?: boolean }) {
  return (
    <div>
      <label htmlFor={name} className="label">{label}{required && " *"}</label>
      <textarea id={name} name={name} rows={rows} defaultValue={defaultValue ?? ""} required={required} className="input" />
    </div>
  );
}

export function Select({ label, name, options, defaultValue }: { label: string; name: string; options: [string, string][]; defaultValue?: string }) {
  return (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <select id={name} name={name} defaultValue={defaultValue} className="input">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

export const Check = ({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) => (
  <label className="flex items-center gap-2.5 text-sm text-neutral-700">
    <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 rounded-md border border-black/20 accent-[#0071e3]" /> {label}
  </label>
);

export const FileField = ({ label, name, accept = "image/jpeg,image/png,image/webp" }: { label: string; name: string; accept?: string }) => (
  <div>
    <label htmlFor={name} className="label">{label}</label>
    <input id={name} name={name} type="file" accept={accept} className="block w-full text-sm text-neutral-600 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-must-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-must-700 file:transition hover:file:bg-neutral-200" />
  </div>
);

export const enumOptions = (vals: string[]): [string, string][] => vals.map((v) => [v, v.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())]);
