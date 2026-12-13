import { createServer } from "node:http";
import { host, port } from "./server/config.mjs";
import { database, trainingDatabase } from "./server/database.mjs";
import { sendJson } from "./server/http.mjs";
import { startHousekeeping } from "./server/housekeeping.mjs";
import { handleRequest } from "./server/routes.mjs";

const server = createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error("Request failed:", error?.message || error);
    if (!res.headersSent) sendJson(res, 500, { error: "The request could not be completed. Please try again." });
    else res.destroy();
  });
});

startHousekeeping();

server.listen(port, host, () => {
  console.log(`Manasika media server listening at http://${host}:${port}`);
});

function closeServer() {
  server.close(() => {
    database.close();
    trainingDatabase.close();
    process.exit(0);
  });
}

process.on("SIGINT", closeServer);

process.on("SIGTERM", closeServer);
