import type { ExcalidrawElement } from '../types/excalidraw';
import {
  analyzeDiagramTopology,
  type TopologyAnalysisResult,
} from './aiWorkspaceEngine';

let workerInstance: Worker | null = null;
let workerUnavailable = false;
let nextRequestId = 1;
const pending = new Map<
  number,
  {
    resolve: (res: TopologyAnalysisResult) => void;
    reject: (err: Error) => void;
  }
>();

function getTopologyWorker(): Worker | null {
  if (workerUnavailable || typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (workerInstance) return workerInstance;
  try {
    const w = new Worker(new URL('../workers/topology.worker.ts', import.meta.url), {
      type: 'module',
    });
    w.onmessage = (
      event: MessageEvent<{
        requestId: number;
        ok: boolean;
        result?: TopologyAnalysisResult;
        error?: string;
      }>
    ) => {
      const entry = pending.get(event.data.requestId);
      if (!entry) return;
      pending.delete(event.data.requestId);
      if (event.data.ok && event.data.result) {
        entry.resolve(event.data.result);
      } else {
        entry.reject(new Error(event.data.error || 'Topology worker failed'));
      }
    };
    w.onerror = () => {
      workerUnavailable = true;
      for (const [, entry] of pending) {
        entry.reject(new Error('Topology worker crashed'));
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
 * Runs diagram topology analysis (cycle detection, orphans, fan-in hubs) off the
 * main thread via `topology.worker.ts` when available, falling back cleanly to
 * synchronous execution for small boards (< 40 elements), Node tests, or SSR.
 */
export async function analyzeDiagramTopologyAsync(
  elements: ExcalidrawElement[],
  signal?: AbortSignal
): Promise<TopologyAnalysisResult> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  // Small boards run faster synchronously than structured clone overhead
  if (elements.length < 40) {
    return analyzeDiagramTopology(elements);
  }
  const worker = getTopologyWorker();
  if (!worker) {
    return analyzeDiagramTopology(elements);
  }
  const requestId = nextRequestId++;
  return new Promise<TopologyAnalysisResult>((resolve, reject) => {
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
        // Safe graceful fallback
        if (err.name === 'AbortError') {
          reject(err);
        } else {
          resolve(analyzeDiagramTopology(elements));
        }
      },
    });
    worker.postMessage({ requestId, elements });
  });
}
