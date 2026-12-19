import express from "express";
import { randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
const app = express(),
  block = randomBytes(256 * 1024);
app.disable("etag");
app.use("/measure", (req, res, next) => {
  res.set("Cache-Control", "no-store, no-transform");
  if (req.get("sec-fetch-site") === "cross-site") return res.sendStatus(403);
  next();
});
app.get("/measure/__down", async (req, res) => {
  let size = Number(req.query.bytes);
  if (!Number.isInteger(size) || size < 0 || size > 64 * 1024 ** 2)
    return res.sendStatus(400);
  res.set({
    "Content-Type": "application/octet-stream",
    "Content-Length": String(size),
  });
  function* chunks() {
    while (size > 0) {
      yield block.subarray(0, size);
      size -= block.length;
    }
  }
  try {
    await pipeline(Readable.from(chunks()), res);
  } catch {
    res.destroy();
  }
});
app.post("/measure/__up", (req, res) => {
  let n = 0;
  req.on("data", (b) => {
    n += b.length;
    if (n > 32 * 1024 ** 2) req.destroy();
  });
  req.on("end", () => res.send(String(n)));
});
app.use(express.static("dist"));
app.listen(process.env.PORT || 3000, "0.0.0.0");
