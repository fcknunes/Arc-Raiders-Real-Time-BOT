import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const filePath = path.resolve(__dirname, '../guild-settings.json');

export async function readGuildSettings() {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function writeGuildSettings(data) {
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}