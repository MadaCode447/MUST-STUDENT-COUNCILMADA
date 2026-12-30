import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Flash } from "@/components/ui";
import { saveMessagingPreferencesAction } from "@/actions/messaging";

export const metadata = { title: "Messaging Privacy Settings" };

export default async function MessagingSettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const params = await searchParams;
  const user = await requireUser();
  const preference = await db.studentMessagingPreference.findUnique({ where: { userId: user.id } });
  return <Container>
    <Flash {...params}/>
    <div className="flex items-center justify-between gap-3"><div><h1 className="text-3xl font-bold">Messaging Privacy</h1><p className="mt-1 text-sm text-slate-600">Choose how other students can find and contact you.</p></div><Link href="/students" className="btn btn-ghost">Directory</Link></div>
    <form action={saveMessagingPreferencesAction} className="card mt-6 max-w-2xl space-y-5">
      <label className="flex items-start gap-3"><input type="checkbox" name="discoverable" defaultChecked={preference?.discoverable ?? true} className="mt-1"/><span><b>Show my profile in the Student Directory</b><span className="mt-1 block text-sm text-slate-600">When turned off, your profile will not appear in directory searches.</span></span></label>
      <div className="border-t pt-5"><label className="flex items-start gap-3"><input type="checkbox" name="allowMessagesFromEveryone" defaultChecked={preference?.allowMessagesFromEveryone ?? false} className="mt-1"/><span><b>Allow messages from everyone</b><span className="mt-1 block text-sm text-slate-600">When off, students must send a message request and you must accept it before a conversation begins. This is the default setting.</span></span></label></div>
      <button className="btn" type="submit">Save privacy settings</button>
    </form>
  </Container>;
}
