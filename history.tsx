import React, { useState } from "react";
import { stats, fmt, Run, modes, serverName } from "./model";
const keys = ["down", "up", "ping", "jitter", "bloat", "p95"] as const;
const labels = ["Download", "Upload", "Ping", "Jitter", "Bufferbloat", "P95"];
const date = (r) => new Date(r.id).toLocaleString("de-DE");
export function History({
  runs,
  open,
  remove,
}: {
  runs: Run[];
  open: (r: Run) => void;
  remove: (r: Run) => void;
}) {
  const [days, D] = useState(0),
    [a, A] = useState(runs[1]?.id),
    [b, B] = useState(runs[0]?.id);
  const items = runs.filter(
    (r) => !days || Date.now() - r.id < days * 86400000,
  );
  const first = items.find((r) => r.id === a) || items[1],
    second = items.find((r) => r.id === b) || items[0];
  const describe = (r) =>
    [
      date(r),
      modes[r.mode],
      serverName(r.events.at(-1)?.server),
      r.config.Routermodell,
      r.config.Repeatermodell,
      r.config.Verbindung,
    ]
      .filter(Boolean)
      .join(" · ");
  const values = items.map((r) => stats(r.events));
  const report = (r: Run) => {
    const s = stats(r.events);
    return keys.map(
      (k, i) => labels[i] + " " + fmt(s[k]) + (i < 2 ? " Mbit/s" : " ms"),
    );
  };
  const comparison =
    first && second
      ? keys.map((k, i) => {
          const delta = stats(second.events)[k] - stats(first.events)[k];
          return (
            labels[i] +
            " " +
            (delta > 0 ? "+" : "") +
            fmt(delta) +
            (i < 2 ? " Mbit/s" : " ms") +
            " " +
            (!isFinite(delta) || !delta
              ? ""
              : delta * (i < 2 ? 1 : -1) > 0
                ? "besser"
                : "schlechter")
          );
        })
      : [];
  function download(format) {
    if (format === "PDF") {
      if ((window as any).NexusAndroid) (window as any).NexusAndroid.printReport(); else window.print();
      return;
    }
    let url;
    if (format === "PNG") {
      const canvas = document.createElement("canvas");
      canvas.width = 1500;
      canvas.height = 840;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#080e1a";
      ctx.fillRect(0, 0, 1500, 840);
      ctx.font = "25px sans-serif";
      ctx.fillStyle = "cyan";
      [
        "NEXUS SPEED",
        ...(first ? [describe(first), ...report(first)] : []),
        describe(second),
        ...report(second),
        "Änderung",
        ...comparison,
      ].forEach((l, i) => ctx.fillText(l, 42, 50 + i * 35, 1410));
      url = canvas.toDataURL();
    } else {
      const csv = [
        "Zeit;Modus;Server;" + keys.join(";"),
        ...items.map((r, i) =>
          [
            date(r),
            modes[r.mode],
            serverName(r.events.at(-1).server),
            ...keys.map((k) => fmt(values[i][k])),
          ].join(";"),
        ),
      ].join("\n");
      url = URL.createObjectURL(
        new Blob([format === "CSV" ? csv : JSON.stringify(items)]),
      );
    }
    if ((window as any).NexusAndroid) {
      const reader = new FileReader();
      reader.onload = () => (window as any).NexusAndroid.save(format, String(reader.result).split(",")[1]);
      fetch(url).then(r=>r.blob()).then(blob=>reader.readAsDataURL(blob)).finally(()=>URL.revokeObjectURL(url));
      return;
    }
    const link = document.createElement("a");
    link.download = "Nexus." + format.toLowerCase();
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <>
      <div className="bar">
        <h1>Testverlauf</h1>
        <select onChange={(e) => D(+e.target.value)}>
          {[0, 1, 7, 30].map((d) => (
            <option key={d} value={d}>
              {d ? d + " Tage" : "Alle Tests"}
            </option>
          ))}
        </select>
      </div>
      {!items.length ? (
        <section>Keine abgeschlossenen Tests in diesem Zeitraum.</section>
      ) : (
        <>
          <section>
            <div className="bar">
              <h2>Vorher / Nachher</h2>
              <div className="wrap">
                {["PNG", "PDF", "CSV", "JSON"].map((k) => (
                  <button key={k} onClick={() => download(k)}>
                    {k}
                  </button>
                ))}
              </div>
            </div>
            {[first, second].map(
              (r, i) =>
                r && (
                  <div key={i}>
                    <select
                      value={r.id}
                      onChange={(e) => (i ? B : A)(+e.target.value)}
                    >
                      {items.map((x) => (
                        <option key={x.id} value={x.id}>
                          {describe(x)}
                        </option>
                      ))}
                    </select>
                    <p>{report(r).join(" · ")}</p>
                  </div>
                ),
            )}
            <strong>
              {comparison.join(" · ") ||
                "Für einen Vergleich fehlt ein zweiter Test."}
            </strong>
            <p>
              Unterschiedliche Server und Modi können Ergebnisse beeinflussen.
            </p>
          </section>
          {items.map((r) => (
            <section key={r.id}>
              {describe(r)}
              <p>{report(r).join(" · ")}</p>
              <div className="wrap">
                <button onClick={() => open(r)}>Details</button>
                <button
                  onClick={() =>
                    confirm("Lokale Messung löschen?") && remove(r)
                  }
                >
                  Löschen
                </button>
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
