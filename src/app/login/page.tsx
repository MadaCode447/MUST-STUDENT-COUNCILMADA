import Link from "next/link";
import { loginAction, verifySessionTakeoverAction } from "@/actions/auth";
import { Container, Field, Flash } from "@/components/ui";
import { PasswordField } from "@/components/PasswordField";

export const metadata = { title: "Log in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; next?: string; takeover?: string; email?: string }> }) {
  const q = await searchParams;
  const next = q.next?.startsWith("/") && !q.next.startsWith("//") ? q.next : "";
  const email = q.email?.trim().toLowerCase() ?? "";
  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Log in</h1>
      <div className="card mt-6">
        <Flash {...q} />
        {q.takeover === "1" && email ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Your account already has an active session. Enter the six-digit code sent to <strong>{email}</strong> to verify your identity and sign in here. This will sign out the previous session.</p>
            <form action={verifySessionTakeoverAction} className="space-y-4">
              <input type="hidden" name="email" value={email} />
              <input type="hidden" name="next" value={next} />
              <div>
              <label htmlFor="code" className="label">Email verification code *</label>
              <input id="code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required className="input" />
            </div>
              <button className="btn w-full">Verify and sign in</button>
            </form>
            <p className="text-xs text-slate-500">The code expires in 10 minutes and can only be used once.</p>
          </div>
        ) : (
          <form action={loginAction} className="space-y-4">
            <input type="hidden" name="next" value={next} />
            <Field label="University email" name="email" type="email" required />
            <PasswordField label="Password" name="password" required autoComplete="current-password" />
            <button className="btn w-full">Log in</button>
          </form>
        )}
        {!q.takeover && <p className="mt-4 text-right text-sm"><Link href="/forgot-password" className="text-must-600 underline">Forgot password?</Link></p>}
        <p className="mt-4 text-sm text-slate-500">New here? <Link href="/register" className="text-must-600 underline">Create an account</Link></p>
      </div>
    </Container>
  );
}
