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
        Use your university email and registration number. We check your registration number against the official student list,
        and your email by sending you a verification link. Both are needed to vote.
      </p>
      <div className="card mt-6">
        <Flash {...q} />
        <form action={registerAction} className="space-y-4">
          <Field label="Full name" name="name" required />
          <Field label="University email" name="email" type="email" required />
          <Field label="Registration number" name="regNumber" required />
          <Field label="Programme (optional)" name="programme" />
          <Field label="Year of study (optional)" name="yearOfStudy" type="number" />
          <Field label="Password" name="password" type="password" required help="At least 10 characters." />
          <button className="btn w-full">Register</button>
        </form>
        <p className="mt-4 text-sm text-slate-500">Already registered? <Link href="/login" className="text-must-600 underline">Log in</Link></p>
      </div>
    </Container>
  );
}
