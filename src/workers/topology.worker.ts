/// <reference lib="webworker" />
import type { ExcalidrawElement } from '../types/excalidraw';
import {
  analyzeDiagramTopology,
  type TopologyAnalysisResult,
} from '../utils/aiWorkspaceEngine';

interface TopologyWorkerRequest {
  requestId: number;
  elements: ExcalidrawElement[];
}

interface TopologyWorkerResponse {
  requestId: number;
  ok: boolean;
  result?: TopologyAnalysisResult;
  error?: string;
}

self.onmessage = (event: MessageEvent<TopologyWorkerRequest>) => {
  const { requestId, elements } = event.data;
  try {
    const result = analyzeDiagramTopology(elements);
    const payload: TopologyWorkerResponse = { requestId, ok: true, result };
    self.postMessage(payload);
  } catch (err) {
    const payload: TopologyWorkerResponse = {
      requestId,
      ok: false,
      error: err instanceof Error ? err.message : String(err || 'Topology analysis failed'),
    };
    self.postMessage(payload);
  }
};
