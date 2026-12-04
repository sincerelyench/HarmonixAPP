import { createServer } from "http";
import { parse } from "url";
import next from "next";

const dev = process.env.COZE_PROJECT_ENV !== "PROD";
const hostname = process.env.HOSTNAME || "localhost";
const port = parseInt(process.env.PORT || "15100", 10);
const listenHost =
  process.env.HOST ||
  (process.env.COZE_PROJECT_ENV === "PROD" ? "127.0.0.1" : undefined);

const app = next({
  dev,
  hostname,
  port,
  ...(dev ? { webpack: true } : {}),
});
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url!, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error("Error handling", req.url, err);
      res.statusCode = 500;
      res.end("Internal server error");
    }
  });
  server.once("error", (err) => {
    console.error(err);
    process.exit(1);
  });
  const onListen = () => {
    console.log(
      `> Someone SPA listening at http://${listenHost || hostname}:${port}`,
    );
  };
  if (listenHost) {
    server.listen(port, listenHost, onListen);
  } else {
    server.listen(port, onListen);
  }
});
