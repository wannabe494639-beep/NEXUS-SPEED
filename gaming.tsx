import React, { useState } from "react";
import { feature } from "topojson-client";
import land from "world-atlas/land-110m.json";
import { fmt, grade, quant, Stats } from "./model";
import { Gamepad2, Globe2 } from "lucide-react";
const games =
  `Fortnite|1.16|EU, NA, Asien|Matchmaking-Region und Ping im HUD prüfen
Minecraft|0.68|Serverabhängig|Server mit geringer Tick-Verzögerung wählen
Minecraft Hypixel|0.83|Netzwerkabhängig|Ping im Mehrspieler-Menü vergleichen
Minecraft BedWars|1.03|Serverabhängig|Trefferverzögerung im Duell prüfen
Minecraft SkyWars|1.09|Serverabhängig|Blockplatzierung bei Last testen
GTA Online|0.7|Sitzungsabhängig|Andere Sitzung zum Vergleich nutzen|271590
Counter-Strike 2|1.32|EU, NA, Asien|Maximalen Matchmaking-Ping begrenzen|730
Valorant|1.3|EU, NA, APAC|Rechenzentrum in der Lobby vergleichen
Call of Duty: Warzone|1.18|Matchmaking|Texturstreaming bei Lastspitzen reduzieren|1938090
Apex Legends|1.17|EU, NA, Asien|Datacenter im Startmenü prüfen|1172470
Rocket League|1.2|Europa, US-East, US-West|Region vor der Suche festlegen|252950
Rainbow Six Siege|1.26|EU, NA, APAC|Rechenzentrum im Menü prüfen|359550
Overwatch 2|1.15|Europa, Amerika, Asien|Netzwerkgraph im Match einblenden|2357570
Roblox|0.72|Erlebnisabhängig|Performance-Statistik je Erlebnis prüfen
League of Legends|0.98|EUW, EUNE, NA|Accountregion vor einem Wechsel prüfen
EA Sports FC|1.07|Matchmaking|Verbindungsanzeige vor Anstoß beachten
PUBG|1.12|EU, NA, Asien|Netzwerkstatistik aktivieren|578080
Battlefield|1.02|Serverabhängig|Serverliste nach Ping sortieren|1517290
Rust|0.9|Serverabhängig|Serverlast und Ping gemeinsam prüfen|252490
Escape from Tarkov|1.14|Launcher-Auswahl|Regionen im Launcher vergleichen
Marvel Rivals|1.13|EU, NA, Asien|Region in der Lobby testen|2767030`
    .split("\n")
    .map((l) => l.split("|"));
const regions: [string, string, number, number][] = [
  ["Frankfurt", "eu-central-1", 8, 50],
  ["Paris", "eu-west-3", 2, 49],
  ["London", "eu-west-2", -1, 52],
  ["Stockholm", "eu-north-1", 18, 59],
  ["Nord-Virginia", "us-east-1", -78, 39],
  ["Oregon", "us-west-2", -121, 44],
  ["Tokio", "ap-northeast-1", 140, 36],
  ["Singapur", "ap-southeast-1", 104, 1],
  ["Sydney", "ap-southeast-2", 151, -34],
  ["São Paulo", "sa-east-1", -47, -23],
  ["Kapstadt", "af-south-1", 18, -34],
];
const valorant: [string, number, number][] = [
  ["Frankfurt", 8, 50],
  ["Paris", 2, 49],
  ["London", -1, 52],
  ["Stockholm", 18, 59],
  ["Warschau", 21, 52],
  ["Madrid", -4, 40],
  ["Istanbul", 29, 41],
  ["Tokio", 140, 36],
  ["Sydney", 151, -34],
  ["Singapur", 104, 1],
];
const path = feature(land, land.objects.land.geometries[0])
  .geometry.coordinates.map((poly) =>
    poly
      .map(
        (ring) =>
          "M" +
          ring
            .map(([x, y]) =>
              [+(360 + 2 * x).toFixed(1), +(168 - 2 * y).toFixed(1)].join(","),
            )
            .join("L") +
          "Z",
      )
      .join(""),
  )
  .join("");
export function Gaming({ s }: { s: Stats }) {
  const [gameMap, G] = useState(false),
    [art, Art] = useState(!!localStorage.art);
  const [tab, T] = useState(0),
    [filter, F] = useState(""),
    [selected, S] = useState(localStorage.region || "Frankfurt"),
    [times, R] = useState<Record<string, number>>({}),
    [busy, B] = useState(false);
  async function test() {
    B(true);
    R({});
    for (const [city, id] of regions) {
      let samples = [];
      for (let i = 0; i < 4; i++) {
        try {
          const t = performance.now();
          const r = await fetch(
            "https://dynamodb." + id + ".amazonaws.com/?t=" + t,
            {
              mode: "no-cors",
              credentials: "omit",
              cache: "no-store",
              redirect: "error",
              signal: AbortSignal.timeout(2000),
            },
          );
          if (i && r.type === "opaque") samples.push(performance.now() - t);
        } catch {
          break;
        }
      }
      R((o) => ({ ...o, [city]: samples.length === 3 ? quant(samples) : NaN }));
    }
    B(false);
  }
  return (
    <>
      <div className="bar">
        <h1>Gaming Center</h1>
        <button onClick={() => T(1 - tab)}>
          {tab ? <Gamepad2 /> : <Globe2 />}
          {tab ? "Spiele" : "Server Explorer"}
        </button>
      </div>
      {tab ? (
        <section>
          <h2>Server Explorer</h2>
          <p>
            AWS-Regionen · HTTP-Antwortzeit inklusive möglicher Fehlerantworten.
            Keine Spiele-Server. Positionen und Lichtlinien sind schematisch.
            Der Vergleich kontaktiert AWS.
          </p>
          <div className="wrap">
            <button
              className={!gameMap ? "active" : ""}
              onClick={() => G(false)}
            >
              AWS-Referenzen
            </button>
            <button className={gameMap ? "active" : ""} onClick={() => G(true)}>
              VALORANT
            </button>
          </div>
          {gameMap && (
            <p>
              Auswahl bekannter VALORANT-Regionen laut{" "}
              <a
                href="https://support-valorant.riotgames.com/hc/en-us/articles/360055678634-Server-Select"
                rel="noreferrer"
                target="_blank"
              >
                Riot Server Select
              </a>
              . Die aktuelle Verfügbarkeit hängt vom Konto ab. Keine direkte
              Messung.
            </p>
          )}
          <svg viewBox="0 0 720 322">
            <path d={path} fill="#18375a" />
            {gameMap
              ? valorant.map(([name, x, y]) => (
                  <circle
                    key={name}
                    cx={360 + x * 2}
                    cy={168 - y * 2}
                    r={name === selected ? 6 : 3}
                    fill="#ff7891"
                  >
                    <title>{name}</title>
                  </circle>
                ))
              : regions.map(([name, , x, y]) => (
                  <g
                    key={name}
                    onClick={() => {
                      S(name);
                      localStorage.region = name;
                    }}
                  >
                    <title>{name}</title>
                    {Number.isFinite(times[name]) && (
                      <path
                        d={`M360 310 Q360 50 ${360 + x * 2} ${168 - y * 2}`}
                        stroke="#27e2ff"
                        strokeDasharray="3 7"
                        className="flow"
                        fill="none"
                      />
                    )}
                    <circle
                      className="node"
                      cx={360 + x * 2}
                      cy={168 - y * 2}
                      r={name === selected ? 6 : 3}
                      fill={name === selected ? "#bf72ff" : "cyan"}
                    />
                  </g>
                ))}
          </svg>
          <div className="wrap">
            {(gameMap
              ? valorant.map((v) => v[0])
              : regions.map((v) => v[0])
            ).map((name) => (
              <button
                key={name}
                className={selected === name ? "active" : ""}
                onClick={() => {
                  S(name);
                  localStorage.region = name;
                }}
              >
                {name}
                {!gameMap && " · " + fmt(times[name]) + " ms"}
              </button>
            ))}
          </div>
          <p>
            Favorit – {selected} · Schnellste erreichbare Referenz –{" "}
            {Object.keys(times)
              .filter((n) => isFinite(times[n]))
              .sort((a, b) => times[a] - times[b])[0] || "—"}
          </p>
          <button
            disabled={busy}
            onClick={() => {
              G(false);
              test();
            }}
          >
            {busy ? "Vergleich läuft …" : "Regionen vergleichen"}
          </button>
        </section>
      ) : (
        <>
          <p>
            Schätzung aus dem aktiven Test zum Messserver, keine
            Spielserver-Latenz. Regionen sind Orientierungshilfen. Ohne Lasttest
            bleibt die Bewertung vorläufig. Externe Titelbilder von Steam lassen
            sich optional laden.
          </p>
          <div className="bar">
            <input
              placeholder="Spiel suchen"
              value={filter}
              onChange={(e) => F(e.target.value)}
            />
            <label>
              <input
                type="checkbox"
                checked={art}
                onChange={(e) => {
                  localStorage.art = e.target.checked ? "1" : "";
                  Art(e.target.checked);
                }}
              />{" "}
              Steam-Bilder
            </label>
          </div>
          <div className="grid">
            {games
              .filter(([name]) =>
                name.toLowerCase().includes(filter.trim().toLowerCase()),
              )
              .map(([name, f, area, tip, id], i) => {
                const n = s.game(+f),
                  risk = (v: number) =>
                    !isFinite(v)
                      ? "—"
                      : v > 2
                        ? "Hoch"
                        : v > 1
                          ? "Mittel"
                          : "Gering";
                return (
                  <section key={name}>
                    <div
                      className="art"
                      style={{
                        backgroundImage:
                          (id && art
                            ? "linear-gradient(90deg,#090f23,transparent),url(https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" +
                              id +
                              "/header.jpg),"
                            : "") +
                          "repeating-linear-gradient(120deg,transparent 0 21px,#ffffff15 22px 23px),linear-gradient(110deg,#09132d,hsl(" +
                          (185 + i * 15) +
                          " 70% 40%))",
                      }}
                    >
                      {name
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 3)}
                    </div>
                    <h2>{name}</h2>
                    <strong>
                      {fmt(n)} / 100 ·{" "}
                      {isFinite(n) ? grade(n) : "Test erforderlich"}
                    </strong>
                    <p>
                      Referenz {fmt(s.ping)} ms · ×{f}
                      <br />
                      {area}
                    </p>
                    <details>
                      <summary>Gaming-Analyse</summary>
                      <p>
                        Lag-Spikes · {risk((s.p95 - s.ping) / 15)}
                        <br />
                        Rubberbanding · {risk(s.jitter / 7 + s.fail * 20)}
                        <br />
                        Abbruchrisiko ·{" "}
                        {s.lost ? "Erhöhtes Warnsignal" : "Unbekannt"}
                        <br />
                        Ranked ·{" "}
                        {isFinite(n)
                          ? n >= 85
                            ? "Geeignet"
                            : "Eingeschränkt"
                          : "—"}
                        <br />
                        Mit Stream ·{" "}
                        {isFinite(s.obs) && isFinite(s.pu)
                          ? s.obs >= 6000 && s.pu - s.ping < 30
                            ? "Geeignet"
                            : "Eingeschränkt"
                          : "—"}
                      </p>
                      {tip}. {s.jitter > 8 ? "Ethernet testen." : ""}
                      {s.bloat > 25 ? " Parallele Transfers begrenzen." : ""}
                    </details>
                  </section>
                );
              })}
          </div>
        </>
      )}
    </>
  );
}
