import type { JobResult } from "./types.js";

export function formatJobResults(jobs: JobResult[]): string {
  const lines: string[] = [];

  for (const job of jobs) {
    lines.push(`Job ${job.id}: ${job.state}`);

    if (job.state === "completed" && job.result) {
      const r = job.result;
      const icon =
        r.status === "verified"
          ? "✅"
          : r.status === "unverified"
            ? "❌"
            : "⚠️";
      lines.push(`  ${icon} Status: ${r.status}`);
      if (r.message) {
        lines.push(`  Explanation: ${r.message}`);
      }
      if (r.reference) {
        lines.push(`  Corrected: ${r.reference}`);
      }
    } else if (job.state === "failed") {
      lines.push(`  Error: ${job.error ?? "Unknown failure"}`);
    } else if (job.state === "active") {
      lines.push(`  In progress...`);
    } else if (job.state === "waiting" || job.state === "delayed") {
      lines.push(`  Queued`);
    } else if (job.state === "not-found") {
      lines.push(`  Job not found (may have expired)`);
    } else if (job.state === "unauthorized") {
      lines.push(`  Access denied`);
    }

    lines.push("");
  }

  return lines.join("\n").trimEnd();
}
