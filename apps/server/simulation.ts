import { Worker } from "node:worker_threads";
import { GameError, type GalaxySystem, type Snapshot, type WorldSummary } from "../../packages/shared/index.js";
import type { Request } from "./worker.js";

type Reply = {ready?: boolean; seq: number; value: unknown; wake: number | null; changed?: number[];
  error?: {known: boolean; message: string}};

export class Simulation {
  private readonly worker: Worker;
  private readonly requests = new Map<number, {resolve: (result: unknown) => void; reject: (error: Error) => void}>();
  private seq = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private closed = false;
  private failure?: Error;
  readonly ready: Promise<void>;

  constructor(path: string, private readonly changed: (id: number) => void, private readonly report: (error: unknown) => void) {
    this.worker = new Worker(new URL("./worker.js", import.meta.url), {workerData: {path}});
    this.ready = new Promise((resolve, reject) => {
      const failed = (error: Error) => {
        this.failure = error;
        reject(error);
        for (const request of this.requests.values()) request.reject(error);
        this.requests.clear();
        clearTimeout(this.timer);
      };
      this.worker.on("error", failed);
      this.worker.on("exit", code => {
        if (!this.closed || code !== 0) failed(new Error(`Worker de simulation arrêté (${code}).`));
      });
      this.worker.on("message", (reply: Reply) => {
        this.schedule(reply.wake);
        reply.changed?.forEach(this.changed);
        if (reply.ready) {
          resolve();
          return;
        }
        const request = this.requests.get(reply.seq);
        this.requests.delete(reply.seq);
        if (reply.error) {
          request?.reject(reply.error.known ? new GameError(reply.error.message) : new Error(reply.error.message));
        } else request?.resolve(reply.value);
      });
    });
  }

  private send<T>(request: Request): Promise<T> {
    if (this.failure) return Promise.reject(this.failure);
    if (this.closed && request.kind !== "stop") return Promise.reject(new Error("Simulation en cours d’arrêt."));
    return new Promise<T>((resolve, reject) => {
      const seq = ++this.seq;
      this.requests.set(seq, {resolve: result => resolve(result as T), reject});
      this.worker.postMessage({seq, request});
    });
  }

  private schedule(wake: number | null) {
    clearTimeout(this.timer);
    if (this.closed || wake === null) return;
    this.timer = setTimeout(() => {
      void this.send({kind: "settle"}).catch(this.report);
    }, Math.min(wake, 2_147_483_647));
  }

  list() { return this.send<WorldSummary[]>({kind: "list"}); }
  create(value: unknown) { return this.send<number>({kind: "create", value}); }
  galaxy(id: number, galaxy: number, system: number) {
    return this.send<GalaxySystem>({kind: "galaxy", id, galaxy, system});
  }
  state(id: number, action?: Extract<Request, {kind: "state"}>["action"], value?: unknown) {
    return this.send<Snapshot>({kind: "state", id, action, value});
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    try { await this.send({kind: "stop"}); }
    finally { await this.worker.terminate(); }
  }
}
