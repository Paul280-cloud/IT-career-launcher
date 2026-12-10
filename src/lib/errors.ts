// Turns anything thrown (Error, Supabase error object, string) into a readable message.
export function errorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err) {
    const m = String((err as { message: unknown }).message);
    if (/failed to fetch|networkerror/i.test(m)) {
      return "Couldn't reach the server. Check your internet connection and try again.";
    }
    return m;
  }
  return fallback;
}
