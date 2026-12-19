const time = () => performance.now(),
  wait = (n) => new Promise((r) => setTimeout(r, n));
let server,
  start,
  phase,
  bytes = 0,
  errors = 0,
  probes = [],
  round = 0,
  phaseStart = 0,
  phaseDuration = 0,
  elapsed = 0,
  roundDuration = 1;
function enter(name, duration) {
  elapsed = name === "idle" ? 0 : elapsed + phaseDuration;
  phase = name;
  phaseStart = time();
  phaseDuration = duration;
  send({});
}
const isLibre = (url) => url.endsWith("/backend");
let counter = 0;
function endpoint(url, size, upload) {
  const suffix = "t=" + time() + "-" + ++counter;
  if (isLibre(url)) {
    const path =
      upload || size === 0
        ? "empty.php?cors=true&"
        : "garbage.php?cors=true&ckSize=" + size / 1048576 + "&";
    return url + "/" + path + suffix;
  }
  return url + (upload ? "/__up?" : "/__down?bytes=" + size + "&") + suffix;
}
async function request(
  size,
  body,
  timeout = 5000,
  advance = null,
  until = Infinity,
) {
  const u = endpoint(server, size, !!body);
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
    const reply = await res.text();
    if (isLibre(server) && reply.trim()) throw Error("Upload");
    advance(size);
  } else {
    let n = 0;
    if (!size && !res.body) return;
    const reader = res.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      advance?.(value.length);
      // LibreSpeed downloads use whole MiB blocks. Stop a slow stream at the phase boundary.
      if (isLibre(server) && size && time() >= until && n < size) {
        if (res.headers.get("content-type")?.includes("html"))
          throw Error("Antwort");
        await reader.cancel();
        return;
      }
    }
    if (
      n !== size ||
      (size > 0 && res.headers.get("content-type")?.includes("html"))
    )
      throw Error("Antwort");
  }
}
function send(data) {
  postMessage({
    phase,
    progress: phaseDuration
      ? (elapsed + Math.min(phaseDuration, time() - phaseStart)) / roundDuration
      : 0,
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
  enter(key, seconds * 1000);
  const upload = key === "up",
    begin = phaseStart,
    until = begin + seconds * 1000;
  let total = 0,
    warm = 0,
    warmTime = begin,
    last = begin,
    previous = 0,
    count = 0,
    active = true;
  // Only streamed responses provide a byte count independent of request boundaries.
  const warmup = Math.min(1500, seconds * 200);
  let stopTime = 0,
    stopBytes = 0;
  async function lane() {
    let size = upload ? 32768 : 131072,
      body;
    while (time() < until) {
      if (!upload && isLibre(server))
        size = Math.ceil(size / 1048576) * 1048576;
      if (upload && body?.length !== size) {
        body = new Uint8Array(size);
        for (let i = 0; i < size; i += 65536)
          crypto.getRandomValues(body.subarray(i, i + 65536));
      }
      let t = time();
      try {
        await request(
          size,
          body,
          isLibre(server) && !upload
            ? Math.max(12000, until - time() + 2500)
            : 12000,
          (n) => {
            total += n;
            bytes += n;
          },
          until,
        );
        const factor = Math.min(
          12,
          Math.max(0.25, (upload ? 940 : 1550) / (time() - t)),
        );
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
    if ((!upload || server.startsWith("/")) && t - begin < warmup) {
      warm = total;
      warmTime = t;
    }
    if (t <= until) {
      stopTime = t;
      stopBytes = total;
    }
    if (t - last >= 350 && t <= until) {
      send({
        rate: ((total - previous) * 0.008) / (t - last),
        dt: t - last,
        warmup: t - begin < warmup,
      });
      count++;
      previous = total;
      last = t;
    }
  }
  const timer = setInterval(sample, 400);
  const monitor = (async () => {
    while (active) {
      await probe();
      await wait(140);
    }
  })();
  await Promise.all(Array.from({ length: 5 }, lane));
  clearInterval(timer);
  active = false;
  // Include all acknowledged uploads, even when acknowledgements arrive in bursts.
  const steady =
    (!upload || server.startsWith("/")) &&
    stopTime - warmTime >= 1200 &&
    stopBytes > warm;
  const dt = steady ? stopTime - warmTime : time() - begin;
  const measured = steady ? stopBytes - warm : total;
  await monitor;
  if (!count || !measured || errors)
    throw Error(
      "Übertragung unvollständig. Server wechseln oder Test wiederholen.",
    );
  send({ mean: (measured * 0.008) / dt, dt, measured, steady });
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
            const r = await fetch(endpoint(url, 0, false), {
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
    const reachable = results
      .filter((s) => s.p != null)
      .sort((a, b) => a.p - b.p);
    server = reachable[0]?.url;
    // A loopback host cannot measure the Internet access link.
    if (
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
      servers.length > 1
    ) {
      server = reachable.find((s) => s.url.startsWith("https:"))?.url || server;
    }
    send({ results });
    if (!server) throw Error("Kein Messserver erreichbar.");
    for (round = 1; round <= (mode === 2 ? 3 : 1); round++) {
      probes = [];
      const duration =
        mode === 6
          ? minutes * 60000
          : [1100, 2300, 3600, 15000, 3500, 2500][mode] || 2500;
      const up = [3, 7, 10, 0, 14, 30, 0, 7][mode],
        down = mode === 5 ? 0 : up;
      roundDuration = duration + 1000 * (down + up);
      enter("idle", duration);
      const end = phaseStart + duration;
      do {
        await probe();
        await wait(mode === 6 ? 800 : 120);
      } while (time() < end);
      if (probes.filter((p) => p != null).length < 2)
        throw Error("Keine gültige Latenzmessung.");
      if (mode !== 3 && mode !== 6) {
        if (down) await load("down", down);
        await load("up", up);
      }
    }
    send({ done: true });
  } catch (e) {
    send({ error: e.message });
  }
};
