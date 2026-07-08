// Convex wraps server errors as:
//   "[CONVEX A(fn)] [Request ID: …] Server Error\nUncaught Error: <message>\n    at …"
// Extract just the human message for display.

export function cleanError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  let msg = err.message;
  const marker = msg.lastIndexOf("Uncaught Error:");
  if (marker >= 0) msg = msg.slice(marker + "Uncaught Error:".length);
  else {
    const generic = msg.lastIndexOf("Error:");
    if (generic >= 0) msg = msg.slice(generic + "Error:".length);
  }
  // Drop stack tail and metadata lines.
  msg = msg.split("\n    at ")[0].split("\n\n")[0].trim();
  if (!msg || /Request ID|Server Error/.test(msg)) return fallback;
  return msg;
}
