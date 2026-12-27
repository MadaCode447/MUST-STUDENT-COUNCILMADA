/** Build the student's actual MUST mailbox from the official registration number.
 * Keep the registry number unchanged; only the email local-part uses hyphens.
 */
export function studentEmailFromRegNumber(regNumber: string): string {
  const mailboxId = regNumber.trim().toLowerCase().split("/").join("-");
  return `${mailboxId}@must.ac.mw`;
}
