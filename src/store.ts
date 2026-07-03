import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ApplicationRecord, ApplicationStatus } from "./types.js";

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "applications.json");

interface Db {
  applications: Record<string, ApplicationRecord>;
}

function readDb(): Db {
  if (!existsSync(DB_PATH)) return { applications: {} };
  return JSON.parse(readFileSync(DB_PATH, "utf-8")) as Db;
}

function writeDb(db: Db): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

export class Store {
  private db: Db;

  constructor() {
    this.db = readDb();
  }

  has(id: string): boolean {
    return id in this.db.applications;
  }

  get(id: string): ApplicationRecord | undefined {
    return this.db.applications[id];
  }

  upsert(record: ApplicationRecord): void {
    record.updatedAt = new Date().toISOString();
    this.db.applications[record.id] = record;
    writeDb(this.db);
  }

  setStatus(id: string, status: ApplicationStatus, error?: string): void {
    const record = this.db.applications[id];
    if (!record) throw new Error(`No application record for ${id}`);
    record.status = status;
    record.updatedAt = new Date().toISOString();
    if (error !== undefined) record.error = error;
    writeDb(this.db);
  }

  listByStatus(status: ApplicationStatus): ApplicationRecord[] {
    return Object.values(this.db.applications).filter((r) => r.status === status);
  }

  all(): ApplicationRecord[] {
    return Object.values(this.db.applications);
  }
}
