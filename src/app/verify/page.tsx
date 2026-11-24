import Link from "next/link";
import { verifyEmailToken } from "@/actions/auth";
import { Container } from "@/components/ui";

export const metadata = { title: "Verify email" };

export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const ok = token ? await verifyEmailToken(token) : false;
  return (
    <Container className="max-w-md text-center">
      <div className="card">
        <h1 className="text-2xl font-bold">{ok ? "Email verified" : "Link invalid or expired"}</h1>
        <p className="mt-2 text-slate-600">{ok ? "Your email is confirmed." : "Log in and request a new verification email from your dashboard."}</p>
        <Link href="/login" className="btn mt-4">Go to login</Link>
      </div>
    </Container>
  );
}
