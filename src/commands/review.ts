import prompts from "prompts";
import { Store } from "../store.js";

export async function reviewCommand(): Promise<void> {
  const store = new Store();
  const pending = store.listByStatus("pending_review");

  if (pending.length === 0) {
    console.log("Nothing pending review. Run \"npm run scan\" first.");
    return;
  }

  console.log(`${pending.length} application(s) pending review.\n`);

  for (const record of pending) {
    console.log("=".repeat(70));
    console.log(`${record.job.title}  @  ${record.job.company}`);
    console.log(`${record.job.site}  |  ${record.job.location}  |  ${record.job.url}`);
    console.log(`Fit score: ${record.match.score}/100`);
    console.log(`Rationale: ${record.match.rationale}`);
    if (record.match.concerns.length) {
      console.log(`Concerns: ${record.match.concerns.join("; ")}`);
    }
    console.log(`\n--- Cover letter draft ---\n${record.coverLetter}\n`);

    const { action } = await prompts({
      type: "select",
      name: "action",
      message: "What do you want to do with this application?",
      choices: [
        { title: "Approve (queue for apply)", value: "approve" },
        { title: "Reject", value: "reject" },
        { title: "Edit cover letter, then approve", value: "edit" },
        { title: "Skip for now (decide later)", value: "skip" },
      ],
    });

    if (action === "approve") {
      store.setStatus(record.id, "approved");
      console.log("-> approved");
    } else if (action === "reject") {
      store.setStatus(record.id, "rejected");
      console.log("-> rejected");
    } else if (action === "edit") {
      const { editedLetter } = await prompts({
        type: "text",
        name: "editedLetter",
        message: "Paste the edited cover letter (single line - use an editor for multi-line edits and re-run):",
        initial: record.coverLetter,
      });
      if (typeof editedLetter === "string" && editedLetter.trim()) {
        record.coverLetter = editedLetter.trim();
        store.upsert(record);
      }
      store.setStatus(record.id, "approved");
      console.log("-> approved with edited cover letter");
    } else {
      console.log("-> skipped, still pending_review");
    }
  }

  console.log("\nReview complete. Run \"npm run apply\" to submit approved applications.");
}
