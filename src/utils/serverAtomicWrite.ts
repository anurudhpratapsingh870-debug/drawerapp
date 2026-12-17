import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Writes a file via a temporary sibling file and renames it atomically,
 * retrying briefly on transient Windows AV/indexer EPERM/EBUSY locks and
 * falling back to direct overwrite if rename remains blocked.
 */
export async function safeAtomicWriteFile(
  targetPath: string,
  data: string | Buffer
): Promise<void> {
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  const encoding = typeof data === 'string' ? 'utf-8' : undefined;
  try {
    await fs.writeFile(tmpPath, data, encoding);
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
        await fs.writeFile(targetPath, data, encoding);
      }
    }
  } finally {
    await fs.unlink(tmpPath).catch(() => undefined);
  }
}
