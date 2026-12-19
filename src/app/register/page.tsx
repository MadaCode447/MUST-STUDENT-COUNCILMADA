import Link from "next/link";
import { registerAction } from "@/actions/auth";
import { Container, Field, Flash } from "@/components/ui";

export const metadata = { title: "Register" };

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const q = await searchParams;
  return (
    <Container className="max-w-md">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mt-2 text-sm text-slate-600">
        Enter your official details exactly as they appear on the Student Registry. Your MUST email is generated automatically from your registration number. After your details are checked, the Student Council will send you a verification link.
      </p>
      <div className="card mt-6">
        <Flash {...q} />
        <form action={registerAction} className="space-y-4">
          <Field label="Full name" name="name" required />
          <Field label="Registration number" name="regNumber" required />
          <Field label="Programme" name="programme" required />
          <Field label="Year of study (optional)" name="yearOfStudy" type="number" />
          <Field label="Password" name="password" type="password" required help="At least 10 characters." />
          <button className="btn w-full">Register</button>
        </form>
        <p className="mt-4 text-sm text-slate-500">Already registered? <Link href="/login" className="text-must-600 underline">Log in</Link></p>
      </div>
    </Container>
  );
}
