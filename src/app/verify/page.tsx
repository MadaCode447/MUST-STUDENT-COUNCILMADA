import Link from "next/link";
import { verifyEmailTokenAction } from "@/actions/auth";
import { Container } from "@/components/ui";

export const metadata = { title: "Verify email" };

export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token, error } = await searchParams;
  const validShape = !!token && token.length <= 200;
  return (
    <Container className="max-w-md text-center">
      <div className="card">
        <h1 className="text-2xl font-bold">{validShape ? "Confirm your MUST email" : "Verification link invalid"}</h1>
        <p className="mt-2 text-slate-600">
          {validShape
            ? "Press the button below to complete verification. Opening this page alone will not consume your link."
            : "This link is missing or invalid. Ask the Student Council to send a new verification link."}
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">This link is invalid, expired or already used.</p>}
        {validShape && <form action={verifyEmailTokenAction} className="mt-5">
          <input type="hidden" name="token" value={token} />
          <button className="btn w-full">Verify my email address</button>
        </form>}
        <Link href="/login" className="mt-4 inline-block text-sm text-must-600 underline">Go to login</Link>
      </div>
    </Container>
  );
}
