import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Writes a file via a temporary sibling file and renames it atomically,
 * retrying briefly on transient Windows AV/indexer EPERM/EBUSY locks and
 * falling back to direct overwrite if rename remains blocked.
 */
export async function safeAtomicWriteFile(
  targetPath: string,
  data: string | Buffer,
  mode = 0o600
): Promise<void> {
  await fs.mkdir(path.dirname(targetPath), { recursive: true, mode: 0o700 });
  const tmpPath = `${targetPath}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const writeOpts: { encoding?: BufferEncoding; mode: number } =
    typeof data === 'string' ? { encoding: 'utf-8', mode } : { mode };
  try {
    await fs.writeFile(tmpPath, data, writeOpts);
    try {
      await fs.rename(tmpPath, targetPath);
    } catch (renameErr: unknown) {
      const code = (renameErr as NodeJS.ErrnoException)?.code;
      if (code === 'ENOSPC') {
        throw renameErr;
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
      try {
        await fs.rename(tmpPath, targetPath);
      } catch {
        await fs.writeFile(targetPath, data, writeOpts);
      }
    }
    await fs.chmod(targetPath, mode).catch(() => undefined);
  } finally {
    await fs.unlink(tmpPath).catch(() => undefined);
  }
}
