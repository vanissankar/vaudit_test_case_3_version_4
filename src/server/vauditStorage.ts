import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, ".vaudit-data");

function ensureDir(p: string) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

export function getDataDir() {
  ensureDir(DATA_DIR);
  return DATA_DIR;
}

export function clientUploadDir(clientId: string) {
  const p = path.join(getDataDir(), "uploads", clientId);
  ensureDir(p);
  return p;
}

export function clientMetaPath(clientId: string) {
  return path.join(getDataDir(), "meta", `${clientId}.json`);
}

export function readClientMeta<T = any>(clientId: string): T | null {
  const p = clientMetaPath(clientId);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf-8")) as T;
}

export function writeClientMeta(clientId: string, meta: any) {
  const metaDir = path.join(getDataDir(), "meta");
  ensureDir(metaDir);
  fs.writeFileSync(clientMetaPath(clientId), JSON.stringify(meta, null, 2), "utf-8");
}

