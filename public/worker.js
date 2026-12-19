const time = () => performance.now(),
  wait = (n) => new Promise((r) => setTimeout(r, n));
let server,
  start,
  phase,
  bytes = 0,
  errors = 0,
  probes = [],
  round = 0;
async function request(size, body, timeout = 5000, advance = null) {
  const u =
    server + (body ? "/__up?" : "/__down?bytes=" + size + "&") + "t=" + time();
  // Same-origin upload progress is available without a CORS preflight.
  if (body && server.startsWith("/")) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", u);
      xhr.timeout = timeout;
      let sent = 0;
      xhr.upload.onprogress = (e) => {
        advance(e.loaded - sent);
        sent = e.loaded;
      };
      xhr.onload = () => {
        if (xhr.status !== 200 || Number(xhr.responseText) !== size)
          return reject(Error("Upload"));
        advance(size - sent);
        resolve();
      };
      xhr.onerror = xhr.ontimeout = () => reject(Error("Upload"));
      xhr.send(body);
    });
  }
  const res = await fetch(u, {
    method: body ? "POST" : "GET",
    body,
    signal: AbortSignal.timeout(timeout),
    cache: "no-store",
    credentials: "omit",
  });
  if (!res.ok) throw Error(res.status);
  if (body) {
    await res.text();
    advance(size);
  } else {
    let n = 0;
    const reader = res.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      advance?.(value.length);
    }
    if (n !== size || res.headers.get("content-type")?.includes("html"))
      throw Error("Antwort");
  }
}
function send(data) {
  postMessage({
    phase,
    round,
    bytes,
    errors,
    t: time() - start,
    server,
    ...data,
  });
}
async function ping() {
  const before = time();
  try {
    await request(0, null, 2500);
    return time() - before;
  } catch {
    return null;
  }
}
async function probe() {
  const p = await ping();
  probes.push(p);
  send({ p });
}
async function load(key, seconds) {
  phase = key;
  send({});
  const upload = key === "up",
    begin = time(),
    until = begin + seconds * 1000;
  let total = 0,
    warm = 0,
    warmTime = begin,
    last = begin,
    previous = 0,
    count = 0,
    active = true;
  async function lane() {
    let size = 32768,
      body;
    while (time() < until) {
      if (upload && body?.length !== size) {
        body = new Uint8Array(size);
        for (let i = 0; i < size; i += 65536)
          crypto.getRandomValues(body.subarray(i, i + 65536));
      }
      let t = time();
      try {
        await request(size, body, 12000, (n) => {
          total += n;
          bytes += n;
        });
        const factor = Math.min(8, Math.max(0.25, 780 / (time() - t)));
        size = Math.max(
          16384,
          Math.min(
            (upload ? 8 : 32) * 1048576,
            Math.round((size * factor) / 16384) * 16384,
          ),
        );
      } catch {
        errors++;
        break;
      }
    }
  }
  function sample() {
    let t = time();
    if (t - begin < 650 && total > 0) {
      warm = total;
      warmTime = t;
    }
    if (total > previous && t - last >= 200) {
      send({ rate: ((total - previous) * 0.008) / (t - last), dt: t - last });
      count++;
      previous = total;
      last = t;
    }
  }
  const timer = setInterval(sample, 500);
  const monitor = (async () => {
    while (active) {
      await probe();
      await wait(140);
    }
  })();
  await Promise.all(Array.from({ length: 4 }, lane));
  clearInterval(timer);
  sample();
  active = false;
  const dt = time() - warmTime;
  await monitor;
  if (!count || total === warm || errors)
    throw Error(
      "Übertragung unvollständig. Server wechseln oder Test wiederholen.",
    );
  send({ mean: ((total - warm) * 0.008) / dt, dt });
  await wait(450);
}
onmessage = async ({ data: { mode, minutes, servers } }) => {
  start = time();
  phase = "server";
  try {
    const results = await Promise.all(
      servers.map(async (url) => {
        const samples = [];
        for (let i = 0; i < 3; i++) {
          const t = time();
          try {
            const r = await fetch(url + "/__down?bytes=0&t=" + t, {
              cache: "no-store",
              credentials: "omit",
              signal: AbortSignal.timeout(2200),
            });
            if (!r.ok || (await r.arrayBuffer()).byteLength) break;
            samples.push(time() - t);
          } catch {
            break;
          }
        }
        return {
          url,
          p: samples.length === 3 ? samples.sort((a, b) => a - b)[1] : null,
        };
      }),
    );
    server = results
      .filter((s) => s.p != null)
      .sort((a, b) => a.p - b.p)[0]?.url;
    // A loopback host cannot measure the Internet access link.
    if (
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
      servers.length > 1
    ) {
      server =
        results.find((s) => s.p != null && s.url.startsWith("https:"))?.url ||
        server;
    }
    send({ results });
    if (!server) throw Error("Kein Messserver erreichbar.");
    for (round = 1; round <= (mode === 2 ? 3 : 1); round++) {
      probes = [];
      phase = "idle";
      const end =
        time() +
        (mode === 6
          ? minutes * 60000
          : [1100, 2300, 3600, 15000, 3500, 2500][mode] || 2500);
      do {
        await probe();
        await wait(mode === 6 ? 800 : 120);
      } while (time() < end);
      if (probes.filter((p) => p != null).length < 2)
        throw Error("Keine gültige Latenzmessung.");
      if (mode !== 3 && mode !== 6) {
        if (mode !== 5) await load("down", [3, 7, 10, 0, 14][mode] || 7);
        await load("up", [3, 7, 10, 0, 14, 30][mode] || 7);
      }
    }
    send({ done: true });
  } catch (e) {
    send({ error: e.message });
  }
};
