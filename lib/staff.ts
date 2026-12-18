import { readSession } from "@/lib/session";

export type StaffSession = {
  email: string;
};

export { isStaffEmail, staffEmails } from "@/lib/staff-list";

export async function getStaffSession(): Promise<StaffSession | null> {
  const session = await readSession();
  if (session === "anonymous" || session === "stale" || session.role !== "admin") {
    return null;
  }

  return { email: session.email };
}
