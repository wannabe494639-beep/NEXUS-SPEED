import React, { useState } from "react";
import {
  levels,
  level,
  missing,
  Stats,
  Run,
  fmt,
  advice,
  modes,
  serverName,
  stats,
} from "./model";
import { Router, Wifi, Monitor, Globe, ArrowRight } from "lucide-react";
const guides = {
  "FRITZ!Box":
    "Heimnetz → Mesh und Internet → DSL- oder Kabel-Informationen prüfen.",
  "FRITZ!Repeater":
    "Mesh-Übersicht öffnen und Datenrate der WLAN-Brücke prüfen.",
  Speedport: "speedport.ip → Heimnetzwerk und verbundene Geräte prüfen.",
  "Vodafone Station": "Im Routermenü Kanalbelegung und DOCSIS-Status prüfen.",
  ASUS: "Adaptive QoS → Bandbreitenmonitor ansehen.",
  "TP-Link": "Tether → Clients und Mesh-Verbindung prüfen.",
  UniFi: "Network → Topology und Client Experience vergleichen.",
  Andere: "Im Mesh-Menü Signalqualität und Backhaul prüfen.",
};
const options = {
  Gerät: Object.keys(guides),
  Anschluss: [
    "Unbekannt",
    "DSL",
    "Kabel",
    "Glasfaser",
    "Mobilfunk",
    "Satellit",
  ],
  Verbindung: [
    "Unbekannt",
    "LAN direkt",
    "WLAN",
    "LAN über WLAN-Repeater",
    "Mesh",
  ],
  WLAN: ["Unbekannt", "Wi-Fi 4", "Wi-Fi 5", "Wi-Fi 6", "Wi-Fi 6E", "Wi-Fi 7"],
};
export function Network({
  c,
  set,
  s,
}: {
  c: Run["config"];
  set: (v: Run["config"]) => void;
  s: Stats;
}) {
  const [info, I] = useState(""),
    [dns, D] = useState("");
  async function check() {
    I("Prüfung läuft …");
    I(
      (
        await Promise.all(
          [
            "https://api.ipify.org",
            "https://api6.ipify.org",
            "https://ipwho.is/",
          ].map(async (url, i) => {
            try {
              let r = await fetch(url, {
                cache: "no-store",
                signal: AbortSignal.timeout(4500),
              });
              if (!r.ok) throw Error();
              if (i === 2) return (await r.json()).connection.isp;
              return (await r.text()).includes(i ? ":" : ".")
                ? "IPv" + (i ? 6 : 4) + " erreichbar"
                : "Unklar";
            } catch {
              return ["IPv4", "IPv6", "Anbieter"][i] + " nicht prüfbar";
            }
          }),
        )
      ).join(" · "),
    );
  }
  async function resolve() {
    D("Prüfung läuft …");
    let results = [];
    for (const host of [
      "https://dns.google/resolve",
      "https://cloudflare-dns.com/dns-query",
    ]) {
      try {
        let t = performance.now(),
          r = await fetch(host + "?name=example.com&type=A", {
            headers: { Accept: "application/dns-json" },
            cache: "no-store",
            signal: AbortSignal.timeout(4000),
          });
        if (!(await r.json()).Answer) throw Error();
        results.push(
          new URL(host).hostname + " " + fmt(performance.now() - t) + " ms",
        );
      } catch {
        results.push("Nicht erreichbar");
      }
    }
    D(results.join(" · "));
  }
  return (
    <>
      <h1>Heimnetz & Tarif</h1>
      <section>
        <div className="wrap topology">
          <Globe />
          <ArrowRight />
          <Router />
          {(Number(c.Repeater) > 0 || /Repeater|Mesh/.test(c.Verbindung)) && (
            <>
              <ArrowRight />
              <Wifi /> {c.Repeatermodell}
            </>
          )}
          <ArrowRight />
          <Monitor />
        </div>
        <p>
          Manuelle Angaben · lokal automatisch gespeichert. Für einen Vergleich
          beide Konfigurationen getrennt testen und im Verlauf auswählen.
        </p>
        <div className="grid">
          {[
            ...Object.keys(options),
            "Routermodell",
            "Repeatermodell",
            "Anbieter",
            "Repeater",
            "Download",
            "Upload",
            "Bedarf",
          ].map((k, i) => {
            const props = {
              value: c[k] || "",
              onChange: (e) => set({ ...c, [k]: e.target.value }),
            };
            return (
              <label key={k}>
                {k}
                {i >= 8 ? " (Mbit/s)" : k === "Repeater" ? " (Anzahl)" : ""}
                {i < 4 ? (
                  <select {...props}>
                    <option value="">Auswählen</option>
                    {options[k].map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input {...props} type={i >= 7 ? "number" : "text"} min="0" />
                )}
              </label>
            );
          })}
        </div>
        <p>
          {guides[c.Gerät]} Menüs je nach Modell. LAN am Repeater nutzt
          weiterhin dessen Funkstrecke.
        </p>
      </section>
      <section>
        <h2>Tarifauslastung</h2>
        {["Download", "Upload"].map((k, i) => {
          const v = i ? s.up : s.down;
          return (
            <p key={k}>
              {k} · {fmt(v)} von {fmt(+c[k])} Mbit/s · {fmt((100 * v) / +c[k])}{" "}
              %
            </p>
          );
        })}
        {+c.Bedarf > 0 && +c.Download > 0 && (
          <p>
            {+c.Bedarf > +c.Download
              ? "Mehr Download-Bandbreite könnte helfen."
              : s.down < +c.Bedarf
                ? "Zuerst die Tarifabweichung prüfen."
                : "Der gebuchte Download deckt den Bedarf."}{" "}
            Mehr Bandbreite garantiert keinen niedrigeren Ping.
          </p>
        )}
      </section>
      <section>
        <h2>Externe Prüfungen</h2>
        <p>
          Nur auf Klick. ipify und ipwho.is erhalten die öffentliche IP. Keine
          lokale IP-Speicherung.
        </p>
        <button onClick={check}>IPv4, IPv6 & Anbieter prüfen</button>
        <p>{info}</p>
        <button onClick={resolve}>DNS vergleichen</button>
        <p>
          {dns} · DNS über HTTPS für example.com inklusive Transport. Kein
          Rückschluss auf Ingame-Ping.
        </p>
      </section>
    </>
  );
}
export function Tools({ s }: { s: Stats }) {
  const [mb, M] = useState(10000),
    [loss, L] = useState(5),
    [cap, C] = useState(6000);
  const duration = (size, v) => {
    const t = (8 * size) / v / (1 - loss / 100);
    return !isFinite(t) || t < 0
      ? "—"
      : Math.floor(t / 3600) +
          " h " +
          Math.floor((t / 60) % 60) +
          " min " +
          fmt(t % 60) +
          " s";
  };
  const bitrate = Math.min(s.obs, cap);
  return (
    <>
      <h1>Streaming & Downloads</h1>
      <section>
        <h2>Creator Studio</h2>
        <select value={cap} onChange={(e) => C(+e.target.value)}>
          {["Twitch", "YouTube", "TikTok LIVE", "Discord"].map((n, i) => (
            <option key={n} value={[6000, 40000, 4000, 8000][i]}>
              {n}
            </option>
          ))}
        </select>
        <h2>Upload-Budget · {fmt(bitrate)} kbit/s</h2>
        <p>
          OBS-Videoziel mit Reserve (kleinerer Wert aus 68 % des Uploads und 80
          % des 15. Perzentils, reduziert um die HTTP-Fehlerquote) ·
          konservativer Plattformrichtwert {cap} kbit/s. Konto, Codec und
          Auflösungsfreigabe prüfen. Discord steuert die Bitrate selbst.
        </p>
        <div className="wrap">
          {[
            "720p30",
            "720p60",
            "1080p30",
            "1080p60",
            "1440p60",
            "4K30",
            "4K60",
          ].map((n, i) => (
            <span key={n}>
              {n}{" "}
              {isFinite(bitrate)
                ? bitrate >= [2500, 4000, 4500, 6000, 12000, 20000, 32000][i]
                  ? "✓"
                  : "×"
                : "—"}
            </span>
          ))}
        </div>
        {[
          "GeForce NOW",
          "Xbox Cloud Gaming",
          "4K-Video",
          "Gaming + Stream",
        ].map((n, i) => (
          <p key={n}>
            {n} ·{" "}
            {!(i === 3 ? isFinite(s.pu) && isFinite(s.obs) : isFinite(s.down))
              ? "Test erforderlich"
              : [
                    s.down >= 25 && s.ping < 60 && s.jitter < 10,
                    s.down >= 20 && s.ping < 70 && s.jitter < 15,
                    s.down >= 25,
                    s.obs >= 6000 &&
                      s.pu - s.ping < 30 &&
                      s.scores.Gaming >= 70,
                  ][i]
                ? "Voraussichtlich geeignet"
                : "Eingeschränkt"}
          </p>
        ))}
      </section>
      <section>
        <h2>Download-Rechner</h2>
        <div className="wrap">
          <label>
            Dateigröße in MB
            <input
              type="number"
              min="0"
              value={mb}
              onChange={(e) => M(+e.target.value)}
            />
          </label>
          <label>
            Effizienzverlust in %
            <input
              type="number"
              value={loss}
              onChange={(e) => L(Math.min(99, Math.max(0, +e.target.value)))}
            />
          </label>
        </div>
        <h2>{duration(mb, s.down)}</h2>
        <p>Theoretisch bei {fmt(s.down)} Mbit/s · dezimale Größen</p>
        <div className="grid">
          <div>
            {[
              100, 1000, 5000, 10000, 25000, 50000, 100000, 150000, 250000,
              1000000,
            ].map((x) => (
              <p key={x}>
                {x === 100 ? "100 MB" : x === 1e6 ? "1 TB" : x / 1000 + " GB"} ·{" "}
                {duration(x, s.down)}
              </p>
            ))}
          </div>
          <div>
            {[16, 50, 100, 250, 500, 1000, 2000, 5000, 10000].map((x) => (
              <p key={x}>
                {x} Mbit/s · {duration(mb, x)}
              </p>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
export function Scores({ s, c }) {
  const [index, A] = useState(0),
    [q, Q] = useState("");
  const entries = Object.entries(s.scores) as [string, number][];
  const selected = level(entries[index][1]);
  const factors = [
    "Mittelwert der sechs Hauptwerte ohne Competitive.",
    "Ping, Jitter, Latenzspitzen, Lastanstieg und HTTP-Fehler.",
    "Upload, Schwankungen der Datenrate und HTTP-Fehler.",
    "100 Mbit/s im Download ergeben 100 Punkte.",
    "20 Mbit/s im Upload ergeben 100 Punkte.",
    "Jitter, Latenzspitzen und fehlgeschlagene Anfragen.",
    "Je niedriger der Ping ohne Last, desto höher der Wert.",
    "Gaming mit strengerer Gewichtung der Verzögerungen.",
  ];
  const pt = (i, r) =>
    [
      140 + r * Math.sin((i * Math.PI) / 4),
      140 - r * Math.cos((i * Math.PI) / 4),
    ].join(",");
  const polygon = (r) =>
    entries.map(([, v], i) => pt(i, r ?? (v || 0))).join(" ");
  const answer = /tarif|schnellerer/i.test(q)
    ? "Vergleiche den gleichzeitigen Bedarf im Bereich Heimnetz mit dem Tarif. Mehr Bandbreite senkt die Grundlatenz nicht zuverlässig."
    : /stream/i.test(q)
      ? "Upload-Budget " +
        fmt(s.obs) +
        " kbit/s. Prüfe den Ping unter Upload-Last (" +
        fmt(s.pu) +
        " ms)."
      : /router|repeater|pc|smartphone/i.test(q)
        ? "Vergleiche dasselbe Gerät direkt per LAN und am Repeater zum gleichen Server. Erst danach lässt sich ein Hardwarewechsel beurteilen."
        : "Routing, Entfernung und Warteschlangen können auch bei Glasfaser Verzögerungen verursachen. Prüfe zusätzlich die Spielanzeige.";
  return (
    <>
      <h1>Network Score</h1>
      <section className="split scorePanel">
        <div>
          <svg viewBox="0 0 280 280">
            {[25, 50, 75, 100].map((r) => (
              <polygon
                key={r}
                points={polygon(r)}
                stroke="#294065"
                fill="none"
              />
            ))}
            {entries.every(([, v]) => isFinite(v)) && (
              <polygon points={polygon(null)} stroke="cyan" fill="#00ffff25" />
            )}
            {entries.map(([k, v], i) => (
              <g key={k} onClick={() => A(i)}>
                <line
                  x1="140"
                  y1="140"
                  x2={pt(i, 100).split(",")[0]}
                  y2={pt(i, 100).split(",")[1]}
                  stroke="#345"
                />
                <text
                  transform={"translate(" + pt(i, 115) + ")"}
                  fill={index === i ? selected.color : "white"}
                  textAnchor="middle"
                  fontSize="10"
                >
                  {k.slice(0, 5)}
                </text>
              </g>
            ))}
          </svg>
          <center style={{ color: selected.color }}>
            {entries[index][0]} · {fmt(entries[index][1])} / 100 ·{" "}
            {selected.name}
          </center>
        </div>
        <div className="scoreCards">
          <div className="rings">
            {entries.map(([k, v], i) => {
              const rating = level(v);
              return (
                <button
                  key={k}
                  aria-pressed={i === index}
                  onClick={() => A(i)}
                  style={{ "--rating": rating.color } as React.CSSProperties}
                >
                  <b
                    style={
                      { "--progress": (v || 0) + "%" } as React.CSSProperties
                    }
                  >
                    <i>{fmt(v)}</i>
                  </b>
                  <span>
                    {k}
                    <small>{rating.name}</small>
                  </span>
                </button>
              );
            })}
          </div>
          <div
            className="explain"
            aria-live="polite"
            style={{ borderColor: selected.color }}
          >
            <strong style={{ color: selected.color }}>
              {entries[index][0]} · {selected.name}
            </strong>
            <div>
              {selected === missing
                ? selected.hint + " Starte den Standardtest."
                : factors[index]}
            </div>
          </div>
        </div>
      </section>
      <section className="legend">
        <h2>Was bedeuten die Farben?</h2>
        <p>
          Jeder Ring zeigt Punkte von 0 bis 100. Je voller der Ring, desto
          besser. Tippe auf einen Ring, um mehr zu erfahren.
        </p>
        <div>
          {levels.map((l, i) => (
            <div
              key={l.min}
              style={{ "--rating": l.color } as React.CSSProperties}
            >
              <b>
                {l.min}–{(levels[i + 1]?.min ?? 101) - 1}
              </b>
              <span>
                <strong>
                  {l.hue} · {l.name}
                </strong>
                <small>{l.hint}</small>
              </span>
            </div>
          ))}
        </div>
        <p>
          Grau · Für diese Kategorie fehlen Messdaten. Ein leerer grauer Ring
          zählt nicht als null Punkte.
        </p>
      </section>
      <section>
        <h2>Netzwerkassistent</h2>
        <input
          placeholder="Warum laggt Fortnite?"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        <p>
          Lokale Regeln ·{" "}
          {q &&
            (isFinite(s.ping)
              ? "Ping " +
                fmt(s.ping) +
                " ms, Jitter " +
                fmt(s.jitter) +
                " ms. " +
                answer
              : "Zuerst einen Test durchführen.")}
        </p>
        {advice(s, c).map(([name, level, cause, impact, fix, difficulty]) => (
          <article key={name}>
            <h3>
              {name} · {level}
            </h3>
            Mögliche Ursachen – {cause}
            <p>{impact}</p>
            {difficulty} · {fix}
          </article>
        ))}
        {!advice(s, c).length && (
          <p>
            {s.idle.length
              ? "Keine Warnschwelle der verfügbaren Messwerte überschritten."
              : "Starte einen Test für Empfehlungen."}
          </p>
        )}
      </section>
      <section>
        <details>
          <summary>Bewertungsmodell</summary>
          <p>
            Alle Werte auf 0–100 begrenzt und gerundet. P = Median ohne Last, J
            = mittlere absolute Folgeabweichung, D = P95 − P, F = Anteil
            fehlgeschlagener HTTP-Proben, B = maximale Medianerhöhung beider
            Lastrichtungen (sonst 0). Kein Paketverlustmesswert.
          </p>
          <p>
            Gaming = 100 − Spielfaktor × (0,58 × max(P−15,0) + 1,6J + 0,25D +
            0,24B + 400F). Standardfaktor 1, kompetitiv 1,28. Eigene Schätzung,
            keine Herstellerwertung.
          </p>
          <p>
            Stabilität = 100 − 2J − 0,4D − 300F. Latenz = 110 − P. Download und
            Upload linear bis 100 bzw. 20 Mbit/s. Streaming linear bis 12 Mbit/s
            minus 40 × Variationskoeffizient des Uploads und 300F. Gesamt =
            Mittel der sechs Hauptwerte ohne Competitive. Fehlende Durchsätze
            bleiben offen.
          </p>
        </details>
      </section>
    </>
  );
}
