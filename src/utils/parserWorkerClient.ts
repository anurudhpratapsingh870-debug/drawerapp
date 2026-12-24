import {
  importInfraFileToDsl,
  type InfraImportResult,
} from './architectFileImporters';

let workerInstance: Worker | null = null;
let workerUnavailable = false;
let nextRequestId = 1;
const pending = new Map<
  number,
  {
    resolve: (res: InfraImportResult) => void;
    reject: (err: Error) => void;
  }
>();

function getParserWorker(): Worker | null {
  if (workerUnavailable || typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (workerInstance) return workerInstance;
  try {
    const w = new Worker(new URL('../workers/parser.worker.ts', import.meta.url), {
      type: 'module',
    });
    w.onmessage = (
      event: MessageEvent<{
        requestId: number;
        ok: boolean;
        result?: InfraImportResult;
        error?: string;
      }>
    ) => {
      const entry = pending.get(event.data.requestId);
      if (!entry) return;
      pending.delete(event.data.requestId);
      if (event.data.ok && event.data.result) {
        entry.resolve(event.data.result);
      } else {
        entry.reject(new Error(event.data.error || 'Parser worker failed'));
      }
    };
    w.onerror = () => {
      workerUnavailable = true;
      for (const [, entry] of pending) {
        entry.reject(new Error('Parser worker crashed'));
      }
      pending.clear();
      w.terminate();
      workerInstance = null;
    };
    workerInstance = w;
    return w;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

/**
 * Parses SQL DDL, Prisma, OpenAPI, Terraform, Kubernetes, or Docker Compose
 * files into Calque DSL off the main thread when files are large (> 4 KB).
 */
export async function importInfraFileToDslAsync(
  filename: string,
  content: string,
  signal?: AbortSignal
): Promise<InfraImportResult> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (content.length < 4096) {
    return importInfraFileToDsl(filename, content);
  }
  const worker = getParserWorker();
  if (!worker) {
    return importInfraFileToDsl(filename, content);
  }
  const requestId = nextRequestId++;
  return new Promise<InfraImportResult>((resolve, reject) => {
    const onAbort = () => {
      pending.delete(requestId);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    pending.set(requestId, {
      resolve: (res) => {
        signal?.removeEventListener('abort', onAbort);
        resolve(res);
      },
      reject: (err) => {
        signal?.removeEventListener('abort', onAbort);
        if (err.name === 'AbortError') reject(err);
        else resolve(importInfraFileToDsl(filename, content));
      },
    });
    worker.postMessage({ requestId, filename, content });
  });
}
