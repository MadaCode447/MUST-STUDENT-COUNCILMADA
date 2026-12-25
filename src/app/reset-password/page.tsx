import Link from "next/link";
import { resetPasswordAction } from "@/actions/auth";
import { Container, Flash } from "@/components/ui";
import { PreserveForm } from "@/components/PreserveForm";
import { PasswordField } from "@/components/PasswordField";

export const metadata = { title: "Choose a new password" };

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const q = await searchParams;
  const token = q.token ?? "";
  const validShape = /^[a-f0-9]{64}$/.test(token);
  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <div className="card mt-6">
        <Flash error={q.error} />
        {validShape ? (
          <PreserveForm action={resetPasswordAction} storageKey={"reset-password-" + token} className="space-y-4">
            <input type="hidden" name="token" value={token} />
            <PasswordField label="New password" name="password" minLength={10} maxLength={200} autoComplete="new-password" required help="Use at least 10 characters." />
            <PasswordField label="Confirm new password" name="confirmPassword" minLength={10} maxLength={200} autoComplete="new-password" required />
            <button className="btn w-full">Save new password</button>
          </PreserveForm>
        ) : (
          <p className="text-sm text-slate-600">This reset link is missing or invalid. Request a new one.</p>
        )}
        <Link href="/forgot-password" className="mt-5 inline-block text-sm text-must-600 underline">Request another reset link</Link>
      </div>
    </Container>
  );
}
