import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Gauge,
  Gamepad2,
  Router,
  ChartNoAxesCombined,
  History as Clock,
  Settings,
  ArrowDown,
  ArrowUp,
  Activity,
  AudioLines,
  ChevronDown,
  Layers,
  Globe2,
  Wrench,
  Check,
  X,
  Timer,
  Server,
} from "lucide-react";
import { set, values, del } from "idb-keyval";
import { stats, Run, modes, servers, fmt, serverName } from "./model";
import { Network, Scores, Tools } from "./tools";
import { Gaming } from "./gaming";
import { Chart, Dial, Waves } from "./visuals";
import { History } from "./history";
import "@fontsource-variable/inter";
import "@fontsource/orbitron/900.css";
import "./style.css";
const android = location.hostname === "appassets.androidplatform.net";
const candidates = android ? servers.slice(1) : servers;
const choices = ["", ...candidates];
const initialServer = choices.includes(localStorage.nexusServer)
  ? localStorage.nexusServer
  : android
    ? servers[1]
    : "";
const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const headings = [
  "Speedtest",
  "Gaming",
  "Analyse",
  "Heimnetz",
  "Tools",
  "Verlauf",
];
const phases = {
  idle: "Latenz",
  down: "Download",
  up: "Upload",
  server: "Verbinden",
};
function App() {
  const [page, P] = useState(0),
    [mode, M] = useState(1),
    [minutes, N] = useState(1),
    [server, S] = useState(initialServer),
    [config, C] = useState(JSON.parse(localStorage.config || "{}")),
    [run, R] = useState<Run>(),
    [runs, H] = useState<Run[]>([]),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [settings, T] = useState(false),
    [look, L] = useState(localStorage.nexusLook || "standard"),
    [motion, Q] = useState(localStorage.nexusMotion !== "off"),
    [compact, U] = useState(localStorage.nexusCompact === "on"),
    [saved, V] = useState(localStorage.nexusSave !== "off"),
    [results, F] = useState([]),
    [online, O] = useState(navigator.onLine);
  useEffect(() => {
    document.documentElement.dataset.look = look;
    document.documentElement.dataset.motion = motion ? "on" : "off";
    document.documentElement.dataset.density = compact ? "compact" : "normal";
    localStorage.nexusLook = look;
    localStorage.nexusMotion = motion ? "on" : "off";
    localStorage.nexusCompact = compact ? "on" : "off";
    localStorage.nexusSave = saved ? "on" : "off";
  }, [look, motion, compact, saved]);
  const worker = useRef<Worker>(null);
  useEffect(() => {
    values<Run>()
      .then((a) => H(a.sort((a, b) => b.id - a.id)))
      .catch(() => E("Lokaler Verlauf nicht verfügbar"));
    window.ononline = () => O(true);
    window.onoffline = () => O(false);
  }, []);
  const events = run?.events || [],
    s = stats(events),
    last = events.at(-1),
    phase = last?.phase || "server";
  function stop(message = "Test abgebrochen · nicht gespeichert") {
    worker.current?.terminate();
    B(false);
    E(message);
    R(undefined);
  }
  function start() {
    if (busy) {
      stop();
      return;
    }
    if (mode === 7 && !config.Verbindung) {
      P(3);
      E(
        "Für den Vergleich zuerst Verbindung wählen und zum Speedtest zurückkehren.",
      );
      return;
    }
    if (
      duration &&
      Math.max(+config.Download || 0, +config.Upload || 0) >= 1000 &&
      !confirm(
        "Hochgeschwindigkeitstest mit geschätzt " +
          fmt(mb / 1000) +
          " GB starten?",
      )
    )
      return;
    const w = (worker.current = new Worker("/worker.js")),
      r: Run = { mode, config, id: Date.now(), events: [] };
    B(true);
    E("");
    F([]);
    R({ ...r });
    w.onerror = () => stop("Messmodul nicht verfügbar.");
    w.onmessage = ({ data }) => {
      if (data.error) {
        stop(data.error);
        return;
      }
      if (data.results) F(data.results);
      r.events.push(data);
      if (data.done) {
        if (
          r.events.filter((e) => e.phase === "idle" && e.p != null).length < 2
        ) {
          stop("Zu wenige gültige Proben.");
          return;
        }
        if (
          r.events.some(
            (e) =>
              e.mean != null &&
              r.events.filter((x) => x.phase === e.phase && x.p != null)
                .length < 2,
          )
        )
          E("Lastlatenz unvollständig. Test mit anderem Server wiederholen.");
        r.done = true;
        B(false);
        w.terminate();
        H((prev) => [r, ...prev]);
        if (saved) set(r.id, r).catch(() =>
          E("Ergebnis konnte nicht gespeichert werden."),
        );
      }
      R({ ...r });
    };
    w.postMessage({ mode, minutes, servers: server ? [server] : candidates });
  }
  const changeServer = (url: string) => {
    localStorage.nexusServer = url;
    S(url);
    R(undefined);
    F([]);
    E("");
  };
  const changeMode = (n: number) => {
    M(n);
    if (!busy) {
      E("");
      R(undefined);
      F([]);
    }
  };
  const current = (key: string) => {
    if (!busy || phase !== key) return s[key];
    const samples = events
      .filter(
        (e) =>
          e.phase === key &&
          e.round === last?.round &&
          (e.rate != null || e.mean != null),
      )
      .slice(-3);
    return (
      samples.at(-1)?.mean ??
      samples.reduce((sum, e) => sum + e.rate * e.dt, 0) /
        samples.reduce((sum, e) => sum + e.dt, 0)
    );
  };
  const stages = [3, 6].includes(mode)
    ? ["idle"]
    : mode === 5
      ? ["idle", "up"]
      : ["idle", "down", "up"];
  const stage = stages.indexOf(phase);
  const progress = run?.done
    ? 100
    : stage < 0
      ? 0
      : Math.min(
          99,
          Math.floor(
            (100 * (last.round - 1 + (last.progress || 0))) /
              (mode === 2 ? 3 : 1),
          ),
        );
  const isPing = busy ? phase === "idle" : run && [3, 6].includes(run.mode);
  const value = busy
    ? isPing
      ? s.pings.at(-1)?.p
      : phase === "server"
        ? 0
        : current(phase)
    : isPing
      ? s.ping
      : run?.mode === 5
        ? s.up
        : s.down;
  const duration = [3, 7, 30, 0, 14, 30, 0, 7][mode],
    mb =
      (duration *
        ((mode === 5 ? 0 : +config.Download || 100) + (+config.Upload || 40))) /
      8;
  const fields = {
    "Ping Ø": s.avgPing,
    "Ping P95": s.p95,
    "Ping ↓": s.pd,
    "Ping ↑": s.pu,
    Bufferbloat: s.bloat,
    "Download Min.": s.d.min,
    "Download Max.": s.d.max,
    "Upload Min.": s.u.min,
    "Upload Max.": s.u.max,
  };
  return (
    <>
      <header>
        <div className="shell">
          <div className="logo">
            <svg width="41" height="32" viewBox="0 0 42 32">
              <path
                fill="#15e6ff"
                d="M0 30 10 2H18L8 30ZM14 2H23L30 19 36 2H42L32 30H24Z"
              />
            </svg>
            NEXUS<em>SPEED</em>
          </div>
          <nav>
            {headings.map((name, i) => {
              const Icon = [
                Gauge,
                Gamepad2,
                ChartNoAxesCombined,
                Router,
                Wrench,
                Clock,
              ][i];
              return (
                <button
                  key={i}
                  className={page === i ? "on" : ""}
                  onClick={() => {
                    P(i);
                    E("");
                  }}
                >
                  <Icon />
                  {name}
                </button>
              );
            })}
          </nav>
          <button
            className="gear"
            aria-label="Einstellungen"
            onClick={() => T(true)}
          >
            <Settings />
          </button>
        </div>
      </header>
      <main className="shell" key={page}>
        {error && <aside>{error}</aside>}
        {busy && page !== 0 && (
          <button onClick={() => P(0)}>Läuft · {phases[phase]}</button>
        )}
        {page === 0 ? (
          <>
            <div className="bar title">
              <h1>Speedtest</h1>
              <span className="status">
                <i style={{ background: online ? "" : "red" }} />
                {busy
                  ? phases[phase] + " · " + progress + " %"
                  : !online
                    ? "Offline"
                    : run?.done
                      ? "Test abgeschlossen"
                      : "System bereit"}
              </span>
            </div>
            <section
              className={`hero ${busy ? "testing " + phase : run?.done ? "finished" : ""}`}
            >
              {busy && (
                <div className="streams" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, i) => (
                    <i
                      key={i}
                      style={{
                        top: 40 + (i % 5) * 6 + "%",
                        animationDelay: -i * 0.37 + "s",
                      }}
                    />
                  ))}
                </div>
              )}
              {motion && <Waves running={busy} />}
              <div className="controls">
                {[0, 1].map((i) => (
                  <div className="control" key={i}>
                    {i ? <Globe2 /> : <Layers />}
                    <div>
                      <small>{i ? "Testserver" : "Testmodus"}</small>
                      <b>{i ? serverName(server) : modes[mode]}</b>
                    </div>
                    <ChevronDown />
                    <select
                      aria-label={i ? "Testserver" : "Testmodus"}
                      disabled={busy}
                      value={i ? server : mode}
                      onChange={(e) =>
                        i
                          ? changeServer(e.target.value)
                          : changeMode(+e.target.value)
                      }
                    >
                      {i
                        ? choices.map((k) => (
                            <option key={k} value={k}>
                              {serverName(k, true)}
                            </option>
                          ))
                        : modes.map((k, j) => (
                            <option key={k} value={j}>
                              {k}
                            </option>
                          ))}
                    </select>
                  </div>
                ))}
              </div>
              <Dial
                running={busy}
                value={Number.isFinite(value) ? value : 0}
                start={start}
                label={
                  busy
                    ? phases[phase] +
                      (mode === 2 ? " " + last?.round + "/3" : "")
                    : run?.done
                      ? isPing
                        ? "Median"
                        : run.mode === 5
                          ? "Upload"
                          : "Download"
                      : ""
                }
                unit={isPing ? "ms" : "Mbit/s"}
              />
              <div className="estimate">
                {busy ? (
                  <>
                    {fmt((last?.t || 0) / 1000)} s ·{" "}
                    {fmt((last?.bytes || 0) / 1e6)} MB ·{" "}
                    {serverName(last?.server)}
                  </>
                ) : run?.done && mode !== 6 ? (
                  <>
                    <Check />{" "}
                    {isPing
                      ? "Median ohne Last"
                      : run.mode === 5
                        ? "Mittlerer Upload"
                        : "Mittlerer Download"}
                  </>
                ) : mode === 6 ? (
                  <select
                    aria-label="Dauer"
                    value={minutes}
                    onChange={(e) => N(+e.target.value)}
                  >
                    {[1, 5, 15, 30, 60].map((n) => (
                      <option key={n} value={n}>
                        {n} min
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <Timer /> ca. {[8, 18, 75, 15, 33, 33, 0, 18][mode]} Sek.{" "}
                    <span>•</span>{" "}
                    {duration ? "ca. " + fmt(mb, 0) + " MB*" : "Nur Latenz"}
                  </>
                )}
              </div>
            </section>
            {(busy || run?.done) && (
              <section
                className={"journey " + (busy ? "" : "complete")}
                aria-label="Messfortschritt"
              >
                <div className="steps">
                  {stages.map((k, i) => (
                    <span
                      key={k}
                      className={
                        run?.done || stage > i
                          ? "passed"
                          : stage === i
                            ? "now"
                            : ""
                      }
                    >
                      {run?.done || stage > i ? "✓ " : ""}
                      {k === "idle" ? "Ping" : phases[k]}
                    </span>
                  ))}
                  <b>{progress} %</b>
                </div>
                <div
                  className="rail"
                  role="progressbar"
                  aria-valuenow={progress}
                >
                  <i style={{ transform: "scaleX(" + progress / 100 + ")" }} />
                </div>
                {run?.done && (
                  <div className="summary">
                    {" "}
                    {fmt(last.t / 1000)} s · {fmt(last.bytes / 1e6)} MB ·{" "}
                    {serverName(last.server)}{" "}
                    <button onClick={() => P(2)}>Auswertung →</button>
                  </div>
                )}
              </section>
            )}
            <div className="metrics">
              {["Download", "Upload", "Ping", "Jitter"].map((name, i) => {
                const Icon = [ArrowDown, ArrowUp, Activity, AudioLines][i],
                  color = ["#21ddff", "#ab78ff", "#32edbb", "#ffad54"][i],
                  v = [
                    current("down"),
                    current("up"),
                    busy && phase === "idle" ? s.pings.at(-1)?.p : s.ping,
                    s.jitter,
                  ][i],
                  data = [
                    s.d.samples,
                    s.u.samples,
                    s.pings.map((e) => e.p),
                    s.jit,
                  ][i].slice(-60);
                return (
                  <section
                    key={name}
                    className={
                      busy && ["down", "up", "idle", "idle"][i] === phase
                        ? "measuring"
                        : ""
                    }
                    style={{ "--accent": color } as React.CSSProperties}
                  >
                    <div className="metricName">
                      <i>
                        <Icon />
                      </i>
                      {name}
                    </div>
                    <div className="metricValue">
                      {fmt(v)} <small>{i < 2 ? "Mbit/s" : "ms"}</small>
                    </div>
                    <svg viewBox="0 0 110 38" preserveAspectRatio="none">
                      <polyline
                        points={
                          data.length > 1
                            ? data
                                .map((n, j) =>
                                  [
                                    (j * 110) / (data.length - 1),
                                    36 - (32 * n) / Math.max(1, ...data),
                                  ].join(","),
                                )
                                .join(" ")
                            : "0,32 110,32"
                        }
                        stroke={color}
                        fill="none"
                        strokeWidth="2"
                        opacity={data.length ? 1 : 0.4}
                        strokeDasharray={data.length ? "" : "4 4"}
                      />
                    </svg>
                  </section>
                );
              })}
            </div>
            {local && (last?.server || server) === "/measure" && (
              <aside>
                Lokaler Host · Diese Messung prüft die Loopback-Verbindung. Für
                die Internetleistung Cloudflare wählen.
              </aside>
            )}
            <Chart s={s} events={events} />
            <section>
              <h2>
                <Server /> Messdetails
              </h2>
              <p>
                {run
                  ? modes[run.mode] +
                    " · " +
                    new Date(run.id).toLocaleString("de-DE") +
                    " · " +
                    serverName(last?.server)
                  : "Keine Messung ausgewählt"}
              </p>
              <div className="grid">
                {Object.entries(fields).map(([k, v], i) => (
                  <span key={k}>
                    {k}　{fmt(v)} {i < 5 ? "ms" : "Mbit/s"}
                  </span>
                ))}
              </div>
              <p>
                Letzter Ping · {fmt(s.pings.at(-1)?.p)} ms　 Stabilität ·{" "}
                {fmt(s.scores.Stabilität)} / 100
              </p>
              {events
                .filter((e) => e.measured != null)
                .map((e, i) => (
                  <p key={i}>
                    {phases[e.phase]} · {fmt(e.measured / 1e6, 2)} MB in{" "}
                    {fmt(e.dt / 1000, 2)} s ·{" "}
                    {e.steady
                      ? "Messfenster unter Last"
                      : "Gesamte Übertragung"}
                  </p>
                ))}
              {run?.mode === 2 &&
                [1, 2, 3].map((i) => (
                  <p key={i}>
                    Durchgang {i} ·{" "}
                    {["down", "up"]
                      .map((k) =>
                        fmt(
                          events.find(
                            (e) => e.phase === k && e.round === i && e.mean,
                          )?.mean,
                        ),
                      )
                      .join(" / ")}{" "}
                    Mbit/s
                  </p>
                ))}
              <p>
                Die Automatik vergleicht die HTTP-Latenz aller verfügbaren
                Server. Cloudflare, Clouvider und FS IT-Systeme erhalten dabei
                die öffentliche IP. Bei manueller Wahl wird nur der ausgewählte
                Messserver geprüft.
              </p>
              <p>
                {results
                  .map(
                    (r) =>
                      serverName(r.url, true) +
                      " · " +
                      (r.p == null ? "nicht erreichbar" : fmt(r.p) + " ms"),
                  )
                  .join(" · ")}
              </p>
              <p>
                * Verbrauch bei {config.Download || 100}/{config.Upload || 40}{" "}
                Mbit/s. Schnellere Anschlüsse können wesentlich mehr Daten
                übertragen, bis zu ca.{" "}
                {fmt(duration * (mode === 5 ? 1.25 : 2.5))} GB bei 10 Gbit/s je
                Richtung, zuzüglich Nachlauf.{" "}
                {android
                  ? "Android nutzt den gewählten Internetserver. Bei mobilen Daten auf das Datenvolumen achten."
                  : "Die Automatik bevorzugt auf localhost einen externen Messserver."}
              </p>
              <p>
                HTTP-Laufzeiten inklusive Browser und Server. Paketverlust ist
                nicht direkt messbar. Min./Max. aus bestätigten Datenblöcken.
                Tab im Vordergrund lassen.
              </p>
            </section>
          </>
        ) : page === 1 ? (
          <Gaming s={s} />
        ) : page === 2 ? (
          <Scores s={s} c={run?.config || config} />
        ) : page === 3 ? (
          <Network
            s={s}
            c={config}
            set={(v) => {
              localStorage.config = JSON.stringify(v);
              C(v);
            }}
          />
        ) : page === 4 ? (
          <Tools s={s} />
        ) : (
          <History
            runs={runs}
            open={(r) => {
              if (!busy) {
                R(r);
                M(r.mode);
                S(r.events.at(-1)?.server || "");
                F([]);
                P(0);
                window.scrollTo(0, 0);
              } else E("Erst laufende Messung beenden.");
            }}
            remove={(r) => {
              del(r.id);
              H(runs.filter((x) => x !== r));
              if (!busy && run?.id === r.id) R(undefined);
            }}
          />
        )}
      </main>
      {settings && (
        <div className="overlay" onClick={() => T(false)}>
          <section role="dialog" onClick={(e) => e.stopPropagation()}>
            <div className="bar">
              <h2>Einstellungen</h2>
              <button onClick={() => T(false)}>
                <X />
              </button>
            </div>
            <h3>Darstellung</h3>
            <label>Design<select value={look} onChange={(e) => L(e.target.value)}>
              <option value="standard">Nexus Standard</option>
              <option value="violet">Violett</option>
              <option value="ember">Glut</option>
              <option value="mint">Mint</option>
            </select></label>
            <label className="settingCheck"><input type="checkbox" checked={motion} onChange={(e) => Q(e.target.checked)} /> Hintergrundanimationen</label>
            <label className="settingCheck"><input type="checkbox" checked={compact} onChange={(e) => U(e.target.checked)} /> Kompakte Abstände</label>
            <h3>Messung und Daten</h3>
            <label className="settingCheck"><input type="checkbox" checked={saved} onChange={(e) => V(e.target.checked)} /> Abgeschlossene Tests lokal speichern</label>
            <p>Bei ausgeschalteter Speicherung bleiben bestehende Ergebnisse erhalten.</p>
            <p>Standard für diesen Test</p>
            <select
              disabled={busy}
              value={mode}
              onChange={(e) => changeMode(+e.target.value)}
            >
              {modes.map((n, i) => (
                <option value={i} key={n}>
                  {n}
                </option>
              ))}
            </select>
            <p>
              Die Automatik vergleicht Cloudflare und vier LibreSpeed-Server
              {android ? "" : " sowie Nexus Host"}. Jeder kontaktierte Betreiber
              sieht die öffentliche IP. Bei manueller Wahl wird nur ein
              Messserver kontaktiert.
            </p>
            <select
              disabled={busy}
              value={server}
              onChange={(e) => changeServer(e.target.value)}
            >
              {choices.map((k) => (
                <option key={k} value={k}>
                  {serverName(k, true)}
                </option>
              ))}
            </select>
            <p>Verlauf und Netzwerkprofil bleiben in diesem Browser.</p>
            <button
              onClick={() => {
                P(3);
                T(false);
              }}
            >
              Netzwerkprofil bearbeiten
            </button>
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
if (!android && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
