import "server-only";
import nodemailer from "nodemailer";

let transport: nodemailer.Transporter | null = null;
export const mailConfigured = () => !!process.env.SMTP_HOST;

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transport;
}

export async function sendMail(to: string, subject: string, text: string) {
  if (!mailConfigured()) {
    // Dev convenience only: never log message bodies in production.
    if (process.env.NODE_ENV !== "production") console.log(`\n[mail:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return false;
  }
  try {
    await getTransport().sendMail({ from: process.env.MAIL_FROM, to, subject, text });
    return true;
  } catch (e) {
    console.error("[mail] send failed", (e as Error).message);
    return false;
  }
}
