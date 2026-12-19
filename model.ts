export const modes = [
  "Quick Test",
  "Standard Test",
  "Precision Test",
  "Gaming Test",
  "Bufferbloat Test",
  "Streaming Test",
  "Stability Test",
  "Network Comparison",
];
// Public LibreSpeed nodes listed by librespeed.org/backend-servers/servers.php
const endpoints = [
  ["/measure", "Nexus Host", "Eigener Messserver"],
  ["https://speed.cloudflare.com", "Cloudflare", "Cloudflare"],
  [
    "https://fra.speedtest.clouvider.net/backend",
    "Frankfurt",
    "Frankfurt · Clouvider",
  ],
  [
    "https://speed.fs-it.systems/backend",
    "Frankfurt FS",
    "Frankfurt · FS IT-Systeme",
  ],
  [
    "https://ams.speedtest.clouvider.net/backend",
    "Amsterdam",
    "Amsterdam · Clouvider",
  ],
  [
    "https://lon.speedtest.clouvider.net/backend",
    "London",
    "London · Clouvider",
  ],
];
export const servers = endpoints.map((x) => x[0]);
export const serverName = (url: string, full = false) =>
  endpoints.find((x) => x[0] === url)?.[full ? 2 : 1] ||
  (url ? "Unbekannt" : "Automatisch");
export type Point = {
  p?: number | null;
  progress?: number;
  warmup?: boolean;
  measured?: number;
  steady?: boolean;
  rate?: number;
  mean?: number;
  phase: string;
  round: number;
  t: number;
  dt: number;
  bytes: number;
  server: string;
};
export type Run = {
  id: number;
  mode: number;
  events: Point[];
  config: Record<string, string>;
  done?: boolean;
};
export const fmt = (n: number, d = 1) =>
  Number.isFinite(n)
    ? n.toLocaleString("de-DE", { maximumFractionDigits: d })
    : "—";
export const avg = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;
export function quant(a: number[], q = 0.5) {
  const x = [...a].sort((a, b) => a - b),
    i = q * (x.length - 1);
  return x[Math.floor(i)] + (i % 1) * (x[Math.ceil(i)] - x[Math.floor(i)]);
}
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
export const levels = [
  {
    min: 0,
    name: "Kritisch",
    en: "Critical",
    color: "#ff596f",
    hue: "Rot",
    hint: "Starke Einschränkungen. Prüfe zuerst die Messdetails.",
  },
  {
    min: 30,
    name: "Schlecht",
    en: "Poor",
    color: "#ff9946",
    hue: "Orange",
    hint: "Deutliche Schwächen. Störungen sind wahrscheinlich.",
  },
  {
    min: 50,
    name: "Mittelmäßig",
    en: "Moderate",
    color: "#ffda54",
    hue: "Gelb",
    hint: "Für einfache Aufgaben ausreichend, wenig Reserve.",
  },
  {
    min: 70,
    name: "Gut",
    en: "Good",
    color: "#4ce593",
    hue: "Grün",
    hint: "Für die meisten Anwendungen gut geeignet.",
  },
  {
    min: 85,
    name: "Sehr gut",
    en: "Excellent",
    color: "#32dfff",
    hue: "Türkis",
    hint: "Auch für anspruchsvolle Nutzung gut geeignet.",
  },
  {
    min: 95,
    name: "Hervorragend",
    en: "Outstanding",
    color: "#c299ff",
    hue: "Violett",
    hint: "Spitzenwert in dieser Kategorie.",
  },
];
export const missing = {
  min: -1,
  name: "Nicht gemessen",
  en: "—",
  color: "#9baac0",
  hue: "Grau",
  hint: "Für diese Bewertung fehlen Messdaten.",
};
export const level = (n: number) =>
  Number.isFinite(n)
    ? (levels.findLast((l) => l.min <= n) ?? missing)
    : missing;
export const grade = (n: number) => level(n).en;
export function stats(events: Point[]) {
  const all = events.filter((e) => "p" in e),
    pings = all.filter((e) => e.p != null),
    lost = all.length - pings.length;
  const values = (key: string) =>
    pings.filter((e) => e.phase === key).map((e) => e.p!);
  const idle = values("idle"),
    ping = quant(idle),
    jit = all.flatMap((e, i) => {
      const prev = all[i - 1];
      return e.phase === "idle" &&
        prev?.phase === "idle" &&
        e.round === prev.round &&
        e.p != null &&
        prev.p != null
        ? [Math.abs(e.p - prev.p)]
        : [];
    }),
    jitter = avg(jit);
  const pd = quant(values("down")),
    pu = quant(values("up")),
    bloat = Math.max(0, pd - ping, pu - ping);
  function speed(key: string) {
    const points = events.filter((e) => e.phase === key),
      samples = points
        .filter((e) => e.rate != null && !e.warmup)
        .map((e) => e.rate!),
      means = points.filter((e) => e.mean != null);
    const mean = means.length
      ? means.reduce((s, e) => s + e.mean! * e.dt, 0) /
        means.reduce((s, e) => s + e.dt, 0)
      : NaN;
    return {
      samples,
      mean,
      min: quant(samples, 0),
      max: quant(samples, 1),
      cv:
        Math.sqrt(avg(samples.map((x) => (x - avg(samples)) ** 2))) /
        avg(samples),
    };
  }
  const d = speed("down"),
    u = speed("up"),
    down = d.mean,
    up = u.mean;
  const p95 = quant(idle, 0.95),
    fail = lost / all.length,
    spikes = pings.filter((e) => e.p! > ping + 30);
  const stability = clamp(100 - 2 * jitter - (p95 - ping) * 0.4 - 300 * fail);
  const latency = clamp(110 - ping),
    game = (factor = 1) =>
      clamp(
        100 -
          factor *
            (Math.max(0, ping - 15) * 0.58 +
              jitter * 1.6 +
              (p95 - ping) * 0.25 +
              (bloat || 0) * 0.24 +
              400 * fail),
      );
  const gaming = game(),
    stream = clamp(Math.min(up / 12, 1) * 100 - 40 * u.cv - 300 * fail);
  const scores = {
    Gesamt: clamp(
      avg([gaming, stream, stability, latency, clamp(down), clamp(up * 5)]),
    ),
    Gaming: gaming,
    Streaming: stream,
    Download: clamp(down),
    Upload: clamp(up * 5),
    Stabilität: stability,
    Latenz: latency,
    Competitive: game(1.28),
  };
  return {
    d,
    u,
    down,
    up,
    ping,
    p95,
    pd,
    pu,
    bloat,
    jitter,
    jit,
    spikes,
    lost,
    fail,
    game,
    scores,
    idle,
    pings,
    all,
    avgPing: avg(idle),
    obs: Math.floor(
      Math.min(up * 0.68, quant(u.samples, 0.15) * 0.8) * (1 - fail) * 1000,
    ),
  };
}
export type Stats = ReturnType<typeof stats>;
export function advice(s: Stats, c: Run["config"]) {
  const a: string[][] = [];
  if (s.lost)
    a.push([
      "HTTP-Aussetzer",
      "Hoch",
      "Zeitüberschreitung oder Serverfehler",
      "Sitzungsabbrüche möglich",
      "Anderen Messserver testen. Kabel und Routerprotokoll prüfen, dann per LAN wiederholen.",
      "Mittel",
    ]);
  if (s.bloat > 25 || s.pu - s.ping > 25)
    a.push([
      "Lastlatenz erhöht",
      "Hoch",
      "Warteschlangen am Router oder Anschluss",
      "Verzögerte Eingaben beim Streamen",
      "Hintergrundtransfers pausieren. SQM oder QoS prüfen, zunächst 90 % der stabilen Datenrate einstellen und Lasttest wiederholen.",
      "Fortgeschritten",
    ]);
  if (s.ping > 50)
    a.push([
      "Hohe Grundlatenz",
      "Mittel",
      "Entfernte Region, VPN oder Provider-Routing",
      "Treffer werden später registriert",
      "VPN-Einfluss prüfen, Referenzregionen vergleichen und im Spiel die nächste stabile Region wählen.",
      "Einfach",
    ]);
  if (s.jitter > 8 || s.p95 - s.ping > 20)
    a.push([
      "Unruhige Latenz",
      "Hoch",
      "Funkstörungen oder ausgelastetes Mesh",
      "Positionssprünge möglich",
      "Direkt per Ethernet testen. Router frei aufstellen, 5 oder 6 GHz und weniger belegten Kanal prüfen. Repeater näher zum Router stellen oder per Kabel anbinden.",
      "Mittel",
    ]);
  for (const [name, v, target] of [
    ["Download", s.d, c.Download],
    ["Upload", s.u, c.Upload],
  ] as const) {
    if (v.cv > 0.25)
      a.push([
        name + " schwankt",
        "Mittel",
        "Parallelverkehr, Serverlast oder blockweise HTTP-Übertragung",
        "Kurze Verzögerungen unter Last",
        "Updates und Cloud-Synchronisation pausieren. Mit anderem Server wiederholen, Treiber und Router-Firmware prüfen.",
        "Einfach",
      ]);
    if (+target > 0 && v.mean < +target * 0.8)
      a.push([
        name + " unter 80 % des Tarifs",
        "Mittel",
        "Kabel, Routerlimit, Testserver oder Anschluss",
        "Weniger Reserve für parallele Nutzung",
        "LAN-Linkrate prüfen. Zu mehreren Tageszeiten direkt am Router messen und bei anhaltender Abweichung Anbieter kontaktieren.",
        "Mittel",
      ]);
  }
  return a;
}
