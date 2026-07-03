import "dotenv/config";
import { Command } from "commander";
import { scanCommand } from "./commands/scan.js";
import { reviewCommand } from "./commands/review.js";
import { applyCommand } from "./commands/apply.js";
import { statusCommand } from "./commands/status.js";

const program = new Command();

program
  .name("autoapply")
  .description("Finds job listings matching your criteria and helps you apply with a tailored cover letter.");

program
  .command("scan")
  .description("Search enabled sites, score matches against your criteria, and queue good fits for review.")
  .action(scanCommand);

program
  .command("review")
  .description("Interactively approve, reject, or edit queued applications.")
  .action(reviewCommand);

program
  .command("apply")
  .description("Submit applications for everything approved in review (only these get sent, nothing else does).")
  .action(applyCommand);

program
  .command("status")
  .description("Show counts of tracked listings by status.")
  .action(statusCommand);

program.parseAsync(process.argv).catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
