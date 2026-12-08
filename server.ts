import { createServer } from "node:http";
import next from "next";
import { createCollab } from "./src/server/collab";
import { COLLAB_PATH } from "./src/lib/types";

const port = parseInt(process.env.PORT || "3000", 10);
const dev = process.env.NODE_ENV !== "production";

const app = next({ dev, port });
const handle = app.getRequestHandler();
const collab = createCollab();
const server = createServer((req, res) => {
  handle(req, res);
});

async function main() {
  await app.prepare();
  // Next's upgrade handler serves its HMR websocket in dev; ask for it after prepare().
  const nextUpgrade = app.getUpgradeHandler();

  server.on("upgrade", (req, socket, head) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname === COLLAB_PATH || pathname.startsWith(`${COLLAB_PATH}/`)) {
      collab.handleUpgrade(req, socket, head);
    } else {
      nextUpgrade(req, socket, head).catch((err: unknown) => {
        console.error("Next.js upgrade failed", err);
        socket.destroy();
      });
    }
  });

  server.listen(port, () => {
    console.log(`> Ready on http://localhost:${port} (${dev ? "development" : "production"}), collab at ${COLLAB_PATH}`);
  });
}

async function shutdown() {
  // Persist pending edits before exiting.
  await collab.destroy();
  server.close();
  await app.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
