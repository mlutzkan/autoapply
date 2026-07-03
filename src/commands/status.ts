import { Store } from "../store.js";
import type { ApplicationStatus } from "../types.js";

const STATUSES: ApplicationStatus[] = [
  "pending_review",
  "approved",
  "rejected",
  "applied",
  "failed",
  "scored_low",
];

export async function statusCommand(): Promise<void> {
  const store = new Store();
  const all = store.all();
  console.log(`${all.length} total tracked listings.\n`);
  for (const status of STATUSES) {
    const records = store.listByStatus(status);
    console.log(`${status.padEnd(15)} ${records.length}`);
  }

  const pending = store.listByStatus("pending_review");
  if (pending.length > 0) {
    console.log(`\nPending review:`);
    for (const r of pending) {
      console.log(`  - [${r.match.score}] ${r.job.title} @ ${r.job.company} (${r.job.site})`);
    }
  }

  const failed = store.listByStatus("failed");
  if (failed.length > 0) {
    console.log(`\nFailed (needs attention):`);
    for (const r of failed) {
      console.log(`  - ${r.job.title} @ ${r.job.company}: ${r.error}`);
    }
  }
}
