import { loadCriteria, loadProfile } from "../config.js";
import { sites } from "../sites/index.js";
import { Store } from "../store.js";

export async function applyCommand(): Promise<void> {
  const criteria = loadCriteria();
  const profile = loadProfile();
  const store = new Store();
  const approved = store.listByStatus("approved").slice(0, criteria.maxApplicationsPerRun);

  if (approved.length === 0) {
    console.log("Nothing approved to apply to. Run \"npm run review\" first.");
    return;
  }

  console.log(`Applying to ${approved.length} approved job(s) (cap: ${criteria.maxApplicationsPerRun}/run)...\n`);

  for (const record of approved) {
    const site = sites[record.job.site];
    console.log(`-> ${record.job.title} @ ${record.job.company} (${record.job.site})`);
    try {
      const result = await site.apply(record.job, record.coverLetter ?? "", profile);
      if (result.success) {
        store.setStatus(record.id, "applied");
        console.log("   applied");
      } else {
        store.setStatus(record.id, "failed", result.error);
        console.log(`   not submitted: ${result.error}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      store.setStatus(record.id, "failed", message);
      console.log(`   error: ${message}`);
    }
  }

  console.log("\nRun \"npm run status\" for a summary.");
}
