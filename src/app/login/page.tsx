import Link from "next/link";
import { loginAction } from "@/actions/auth";
import { Container, Field, Flash } from "@/components/ui";

export const metadata = { title: "Log in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; next?: string }> }) {
  const q = await searchParams;
  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Log in</h1>
      <div className="card mt-6">
        <Flash {...q} />
        <form action={loginAction} className="space-y-4">\n          <input type="hidden" name="next" value={q.next?.startsWith("/") && !q.next.startsWith("//") ? q.next : ""} />
          <Field label="University email" name="email" type="email" required />
          <Field label="Password" name="password" type="password" required />
          <button className="btn w-full">Log in</button>
        </form>
        <p className="mt-4 text-sm text-slate-500">New here? <Link href="/register" className="text-must-600 underline">Create an account</Link></p>
      </div>
    </Container>
  );
}
