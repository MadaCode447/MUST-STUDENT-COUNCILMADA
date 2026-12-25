import Link from "next/link";
import { requestPasswordResetAction } from "@/actions/auth";
import { Container, Field, Flash } from "@/components/ui";
import { PreserveForm } from "@/components/PreserveForm";

export const metadata = { title: "Forgot password" };

export default async function ForgotPassword({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Reset your password</h1>
      <div className="card mt-6">
        <Flash {...q} />
        <p className="mb-5 text-sm leading-relaxed text-slate-600">Enter your registered university email. If an active account exists, we will send a secure reset link to that address.</p>
        <PreserveForm action={requestPasswordResetAction} storageKey="forgot-password" className="space-y-4">
          <Field label="University email" name="email" type="email" required />
          <button className="btn w-full">Send reset link</button>
        </PreserveForm>
        <Link href="/login" className="mt-5 inline-block text-sm text-must-600 underline">Back to login</Link>
      </div>
    </Container>
  );
}
