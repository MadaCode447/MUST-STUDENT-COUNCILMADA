import Link from "next/link";
import { loginAction } from "@/actions/auth";
import { Container, Field, Flash } from "@/components/ui";
import { PasswordField } from "@/components/PasswordField";

export const metadata = { title: "Log in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; next?: string }> }) {
  const q = await searchParams;
  const next = q.next?.startsWith("/") && !q.next.startsWith("//") ? q.next : "";
  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Log in</h1>
      <div className="card mt-6">
        <Flash {...q} />
        <form action={loginAction} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <Field label="University email" name="email" type="email" required />
          <PasswordField label="Password" name="password" required autoComplete="current-password" />
          <button className="btn w-full">Log in</button>
        </form>
        <p className="mt-4 text-right text-sm"><Link href="/forgot-password" className="text-must-600 underline">Forgot password?</Link></p>
        <p className="mt-4 text-sm text-slate-500">You can stay signed in on up to three devices. Signing in on a fourth device automatically signs out the oldest session.</p>
        <p className="mt-4 text-sm text-slate-500">New here? <Link href="/register" className="text-must-600 underline">Create an account</Link></p>
      </div>
    </Container>
  );
}
