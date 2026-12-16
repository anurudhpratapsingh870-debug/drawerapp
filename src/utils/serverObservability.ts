export interface RouteMetricBucket {
  count: number;
  errors4xx: number;
  errors5xx: number;
  totalDurationMs: number;
}

export interface ObservabilitySnapshot {
  status: 'ok';
  startedAt: string;
  uptimeSeconds: number;
  requests: {
    total: number;
    status2xx3xx: number;
    status4xx: number;
    status5xx: number;
    avgLatencyMs: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    topRoutes: Array<{ route: string; count: number; avgMs: number; errors: number }>;
  };
  realtime: {
    activeRooms: number;
    activePeers: number;
    wsConnectionsTotal: number;
    wsMessagesProcessed: number;
  };
  integrations: {
    issueSyncOps: number;
    connectorPosts: number;
    oauthExchanges: number;
  };
}

const MAX_LATENCY_SAMPLES = 500;

export class ServerObservabilityTracker {
  private readonly startedAtMs = Date.now();
  private totalRequests = 0;
  private statusOk = 0;
  private status4xx = 0;
  private status5xx = 0;
  private latencySamples: number[] = [];
  private routeBuckets = new Map<string, RouteMetricBucket>();
  private wsConnectionsTotal = 0;
  private wsMessagesProcessed = 0;
  private issueSyncOps = 0;
  private connectorPosts = 0;
  private oauthExchanges = 0;

  recordHttpRequest(routePath: string, statusCode: number, durationMs: number): void {
    const cleanRoute = routePath.split('?')[0].slice(0, 120) || '/';
    const dur = Math.max(0, Number(durationMs) || 0);

    this.totalRequests += 1;
    if (statusCode >= 500) this.status5xx += 1;
    else if (statusCode >= 400) this.status4xx += 1;
    else this.statusOk += 1;

    this.latencySamples.push(dur);
    if (this.latencySamples.length > MAX_LATENCY_SAMPLES) {
      this.latencySamples.shift();
    }

    const bucket = this.routeBuckets.get(cleanRoute) || {
      count: 0,
      errors4xx: 0,
      errors5xx: 0,
      totalDurationMs: 0,
    };
    bucket.count += 1;
    bucket.totalDurationMs += dur;
    if (statusCode >= 500) bucket.errors5xx += 1;
    else if (statusCode >= 400) bucket.errors4xx += 1;

    if (!this.routeBuckets.has(cleanRoute) && this.routeBuckets.size >= 150) {
      const oldest = this.routeBuckets.keys().next().value;
      if (oldest) this.routeBuckets.delete(oldest);
    }
    this.routeBuckets.set(cleanRoute, bucket);
  }

  recordWsConnection(): void {
    this.wsConnectionsTotal += 1;
  }

  recordWsMessage(): void {
    this.wsMessagesProcessed += 1;
  }

  recordIssueSync(): void {
    this.issueSyncOps += 1;
  }

  recordConnectorPost(): void {
    this.connectorPosts += 1;
  }

  recordOAuthExchange(): void {
    this.oauthExchanges += 1;
  }

  getSnapshot(runtime: { activeRooms: number; activePeers: number }): ObservabilitySnapshot {
    const sorted = [...this.latencySamples].sort((a, b) => a - b);
    const len = sorted.length;
    const avgLatencyMs =
      len > 0 ? Number((sorted.reduce((sum, n) => sum + n, 0) / len).toFixed(2)) : 0;
    const p50LatencyMs = len > 0 ? Number(sorted[Math.floor((len - 1) * 0.5)].toFixed(2)) : 0;
    const p95LatencyMs = len > 0 ? Number(sorted[Math.floor((len - 1) * 0.95)].toFixed(2)) : 0;

    const topRoutes = Array.from(this.routeBuckets.entries())
      .map(([route, b]) => ({
        route,
        count: b.count,
        avgMs: Number((b.totalDurationMs / Math.max(1, b.count)).toFixed(2)),
        errors: b.errors4xx + b.errors5xx,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    return {
      status: 'ok',
      startedAt: new Date(this.startedAtMs).toISOString(),
      uptimeSeconds: Math.max(0, Math.round((Date.now() - this.startedAtMs) / 1000)),
      requests: {
        total: this.totalRequests,
        status2xx3xx: this.statusOk,
        status4xx: this.status4xx,
        status5xx: this.status5xx,
        avgLatencyMs,
        p50LatencyMs,
        p95LatencyMs,
        topRoutes,
      },
      realtime: {
        activeRooms: runtime.activeRooms,
        activePeers: runtime.activePeers,
        wsConnectionsTotal: this.wsConnectionsTotal,
        wsMessagesProcessed: this.wsMessagesProcessed,
      },
      integrations: {
        issueSyncOps: this.issueSyncOps,
        connectorPosts: this.connectorPosts,
        oauthExchanges: this.oauthExchanges,
      },
    };
  }
}
