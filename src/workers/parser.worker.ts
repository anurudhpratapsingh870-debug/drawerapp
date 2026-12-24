/// <reference lib="webworker" />
import {
  importInfraFileToDsl,
  type InfraImportResult,
} from '../utils/architectFileImporters';

interface ParserWorkerRequest {
  requestId: number;
  filename: string;
  content: string;
}

interface ParserWorkerResponse {
  requestId: number;
  ok: boolean;
  result?: InfraImportResult;
  error?: string;
}

self.onmessage = (event: MessageEvent<ParserWorkerRequest>) => {
  const { requestId, filename, content } = event.data;
  try {
    const result = importInfraFileToDsl(filename, content);
    const payload: ParserWorkerResponse = { requestId, ok: true, result };
    self.postMessage(payload);
  } catch (err) {
    const payload: ParserWorkerResponse = {
      requestId,
      ok: false,
      error: err instanceof Error ? err.message : String(err || 'Infra parser failed'),
    };
    self.postMessage(payload);
  }
};
