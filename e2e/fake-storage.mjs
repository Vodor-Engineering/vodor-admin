// Stands in for Supabase Storage during e2e (the real one needs the secret key):
// keeps uploads in memory and serves them back at their public URL. Only the
// two calls vodor-backend makes. start-api.sh points the API here.
import { createServer } from "node:http";

const files = new Map();

createServer((req, res) => {
  const upload = req.url.match(/^\/storage\/v1\/object\/media\/(.+)$/);
  if (req.method === "POST" && upload) {
    if (req.headers.apikey !== "e2e-fake-secret") return res.writeHead(403).end();
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      files.set(upload[1], { type: req.headers["content-type"], body: Buffer.concat(chunks) });
      res.end(JSON.stringify({ Key: `media/${upload[1]}` }));
    });
    return;
  }
  const read = req.url.match(/^\/storage\/v1\/object\/public\/media\/(.+)$/);
  const file = read && files.get(read[1]);
  // Like the real bucket, readable from any site: the admin fetches a watermark logo from here.
  if (req.method === "GET" && file)
    return res.writeHead(200, { "Content-Type": file.type, "Access-Control-Allow-Origin": "*" }).end(file.body);
  if (req.url === "/health") return res.end("ok");
  res.writeHead(404).end();
}).listen(8091, "127.0.0.1");
