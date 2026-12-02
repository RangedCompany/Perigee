import { parentPort, workerData } from "node:worker_threads";
import { Game } from "../../packages/game-engine/index.js";
import { GameError, type Action } from "../../packages/shared/index.js";

export type Request =
  | {kind: "create"; value: unknown}
  | {kind: "galaxy"; id: number; galaxy: number; system: number}
  | {kind: "state"; id: number; action?: Action; value?: unknown}
  | {kind: "list" | "settle" | "stop"};

const port = parentPort;
if (!port) throw new Error("Un Worker Thread est requis.");
const game = new Game(workerData.path);
game.checkpoint();
port.postMessage({ready: true, wake: game.nextWake()});

port.on("message", ({seq, request}: {seq: number; request: Request}) => {
  try {
    let value: unknown;
    let changed: number[] = [];
    switch (request.kind) {
      case "list": value = game.list(); break;
      case "create": value = game.create(request.value); break;
      case "galaxy": value = game.galaxy(request.id, request.galaxy, request.system); break;
      case "state":
        value = game.state(request.id, request.action, request.value,
          request.action ? undefined : () => changed.push(request.id));
        break;
      case "settle": changed = game.settleDue(); break;
      case "stop":
        game.checkpoint();
        game.close();
        port.postMessage({seq, wake: null});
        port.close();
        return;
    }
    port.postMessage({seq, value, changed, wake: game.nextWake()});
  } catch (error) {
    port.postMessage({seq, error: {
      known: error instanceof GameError,
      message: error instanceof Error ? error.message : String(error),
    }, wake: request.kind === "settle" ? 1000 : game.nextWake()});
  }
});
