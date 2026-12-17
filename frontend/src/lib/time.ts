/** "17 Dec, 10:15 am IST": exact time in India Standard Time. Safe on server and client. */
export function formatIST(iso: string) {
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso)) + " IST"
  );
}
