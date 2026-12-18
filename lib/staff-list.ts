export function staffEmails() {
  return (process.env.STAFF_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isStaffEmail(email: string | undefined) {
  if (!email) {
    return false;
  }

  return staffEmails().includes(email.trim().toLowerCase());
}
