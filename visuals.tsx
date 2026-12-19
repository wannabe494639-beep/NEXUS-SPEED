import React, { useEffect, useRef, useState } from "react";
import { Play, Square, Activity, ZoomIn, ZoomOut } from "lucide-react";
import { fmt, Point, Stats } from "./model";
export function Waves({ running }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    function draw() {
      const t = 0,
        w = canvas.clientWidth,
        h = canvas.clientHeight,
        r = Math.min(devicePixelRatio, 1.5);
      if (
        canvas.width !== Math.round(w * r) ||
        canvas.height !== Math.round(h * r)
      ) {
        canvas.width = w * r;
        canvas.height = h * r;
      }
      ctx.setTransform(r, 0, 0, r, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (let side = 0; side < 2; side++) {
        ctx.save();
        if (side) {
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
        }
        const len = w * 0.48,
          phase = t * 0.00045 + side * 2;
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, side ? "#9156ff" : "#0778ff");
        g.addColorStop(0.42, side ? "#7354ff" : "#05dfff");
        g.addColorStop(1, "#306aff00");
        ctx.strokeStyle = g;
        ctx.fillStyle = g;
        for (let j = 0; j <= 54; j++) {
          const a = j / 54;
          ctx.beginPath();
          for (let x = 0; x <= len; x += 4) {
            let u = x / len,
              y =
                h *
                (0.55 +
                  (1 - u) *
                    (0.15 * Math.sin(7 * u + 3 * a + phase * 0.32 + side) +
                      0.095 * Math.cos(11 * u - 2 * a + phase * 0.45) +
                      0.28 * (a - 0.5)));
            ctx.lineTo(x, y);
            if (j % 2 === 0 && x % 8 === 0) {
              ctx.globalAlpha = 0.6;
              ctx.fillRect(x, y, 1.35, 1.35);
            }
          }
          ctx.globalAlpha = 0.09 + 0.34 * Math.pow(Math.sin(a * 7 + phase), 10);
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }
        for (let i = 0; i < 165; i++) {
          const x = (i * 113 + t * 0.009) % len,
            y = (Math.sin(i * 81) * 0.4 + 0.54) * h;
          ctx.globalAlpha = 0.35 + 0.33 * Math.sin(i + phase * 3);
          ctx.fillRect(x, y, i % 7 ? 1 : 2, i % 7 ? 1 : 2);
        }
        ctx.restore();
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={ref} className={running ? "waves live" : "waves"} />;
}
const p = (f, r) => {
  const a = ((148 + 244 * f) * Math.PI) / 180;
  return [240 + r * Math.cos(a), 228 + r * Math.sin(a)];
};
const arc = (r) => "M" + p(0, r) + " A" + r + " " + r + " 0 1 1 " + p(1, r);
export function Dial({ value, running, start, label, unit }) {
  const number = useRef<HTMLDivElement>(null),
    needle = useRef<SVGGElement>(null),
    trail = useRef<SVGPathElement>(null);
  const position = useRef(0),
    target = useRef(0);
  const [max, setMax] = useState(1000);
  useEffect(() => {
    target.current = value;
    if (!value && !running) setMax(1000);
    else if (value > max) setMax(value > 5000 ? 10000 : 5000);
  }, [value, running, max]);
  const ticks = [0, 0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1].map(
    (n) => n * max,
  );
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let id = 0,
      last = performance.now(),
      slow = 0;
    function frame(t: number) {
      const dt = Math.max(0, t - last);
      last = t;
      const diff = target.current - position.current;
      const v = (position.current =
        reduce || Math.abs(diff) < 0.005
          ? target.current
          : position.current + diff * (1 - Math.exp(-dt / 92)));
      const k = ticks.findIndex((n) => n >= v);
      const f =
        k === 0
          ? 0
          : k < 0
            ? 1
            : (k - 1 + (v - ticks[k - 1]) / (ticks[k] - ticks[k - 1])) / 9;
      number.current.textContent = v.toFixed(v >= 100 ? 1 : 2);
      number.current.style.fontSize = v >= 1000 ? "14cqw" : "17cqw";
      needle.current.setAttribute(
        "transform",
        "rotate(" + (148 + 244 * f) + " 240 228)",
      );
      trail.current.setAttribute("stroke-dasharray", f + " 1");
      if (dt > 36 && ++slow > 4)
        document.querySelector(".hero")?.classList.add("lightweight");
      if (v !== target.current) id = requestAnimationFrame(frame);
    }
    frame(performance.now());
    return () => cancelAnimationFrame(id);
  }, [value, max]);
  return (
    <div className="dial">
      <svg viewBox="0 0 480 380">
        <defs>
          <linearGradient id="energy">
            <stop stopColor="#00f5ff" />
            <stop offset=".48" stopColor="#2477ff" />
            <stop offset="1" stopColor="#bc4fff" />
          </linearGradient>
        </defs>
        {[220, 210, 180, 144, 139].map((r, i) => (
          <path
            key={r}
            d={arc(r)}
            stroke="url(#energy)"
            opacity={[0.24, 1, 0.65, 0.25, 0.13][i]}
            strokeWidth={i === 1 ? 2 : 1}
            fill="none"
            strokeDasharray={i === 0 ? "2 5" : undefined}
          />
        ))}
        <path
          d={arc(195)}
          stroke="url(#energy)"
          strokeWidth="13"
          fill="none"
          opacity=".8"
          className="glow"
        />
        <path
          d={arc(195)}
          stroke="url(#energy)"
          strokeWidth="15"
          fill="none"
          strokeDasharray="5 2"
          pathLength="840"
        />
        {Array.from({ length: 91 }, (_, i) => (
          <line
            key={i}
            x1={p(i / 90, 177)[0]}
            y1={p(i / 90, 177)[1]}
            x2={p(i / 90, i % 10 ? 171 : 165)[0]}
            y2={p(i / 90, i % 10 ? 171 : 165)[1]}
            stroke={i % 10 ? "#6280a3" : "white"}
            strokeWidth={i % 10 ? 1 : 2}
          />
        ))}
        {ticks.map((n, i) => (
          <text
            key={i}
            x={p(i / 9, 151)[0]}
            y={p(i / 9, 151)[1] + 5}
            textAnchor="middle"
            fill="#c6d6ef"
            fontSize="13"
            fontWeight="550"
          >
            {n}
          </text>
        ))}
        <path
          d={arc(207)}
          pathLength="1"
          ref={trail}
          strokeDasharray="0 1"
          stroke="white"
          strokeWidth="3"
          fill="none"
        />
        <g ref={needle} transform="rotate(148 240 228)">
          <path
            d="M342 228 L439 222 458 228 439 234Z"
            fill="#a2fbff"
            style={{ filter: "drop-shadow(0 0 6px cyan)" }}
          />
          <path d="M352 228H454" stroke="white" strokeWidth="3" />
        </g>
      </svg>
      <div className="read">
        <div className="phase">{label}</div>
        <div className="number" ref={number}>
          0.00
        </div>
        <div className="unit">{unit}</div>
      </div>
      <button className="launch" onClick={start}>
        {running ? (
          <Square fill="currentColor" />
        ) : (
          <Play fill="currentColor" />
        )}
        {running ? "Stoppen" : "Test starten"}
      </button>
    </div>
  );
}
export function Chart({ s, events }: { s: Stats; events: Point[] }) {
  const [zoom, Z] = useState(1),
    [kind, K] = useState(0),
    [hover, H] = useState(-1),
    [offset, O] = useState(0);
  const list =
    kind === 0
      ? s.all
      : kind === 1
        ? s.all.map((e, i) => ({
            ...e,
            p:
              e.p != null && s.all[i - 1]?.p != null
                ? Math.abs(e.p - s.all[i - 1].p)
                : null,
          }))
        : events
            .filter(
              (e) => e.rate != null && e.phase === (kind === 2 ? "down" : "up"),
            )
            .map((e) => ({ ...e, p: e.rate }));
  const len = Math.ceil(list.length / zoom),
    end = Math.max(len, list.length - offset),
    a = list.slice(end - len, end);
  const max = Math.max(1, ...a.map((e) => e.p || 0)) * 1.12,
    x = (i) => (1000 * i) / Math.max(1, a.length - 1),
    y = (v) => 120 - (v / max) * 110;
  const item = a[hover],
    last = events.at(-1);
  return (
    <section className="chart">
      <div className="bar">
        <h2>
          <Activity /> Live Monitor
        </h2>
        <div className="wrap">
          <select
            value={kind}
            onChange={(e) => {
              K(+e.target.value);
              O(0);
            }}
          >
            {["Latenz", "Jitter", "Download", "Upload"].map((k, i) => (
              <option value={i} key={i}>
                {k}
              </option>
            ))}
          </select>
          <button
            disabled={zoom === 1}
            onClick={() => {
              O(0);
              Z(zoom / 2);
            }}
          >
            <ZoomOut />
          </button>
          <button disabled={len < 6} onClick={() => Z(zoom * 2)}>
            <ZoomIn />
          </button>
        </div>
      </div>
      <div className="graph">
        <svg
          viewBox="0 0 1000 130"
          preserveAspectRatio="none"
          onPointerLeave={() => H(-1)}
          onPointerMove={(e) =>
            H(
              Math.round(
                ((a.length - 1) *
                  (e.clientX - e.currentTarget.getBoundingClientRect().left)) /
                  e.currentTarget.clientWidth,
              ),
            )
          }
        >
          <polyline
            points={a.map((e, i) => [x(i), y(e.p)].join(",")).join(" ")}
            stroke="#18defe"
            strokeWidth="2"
            fill="none"
          />
          {a.map((e, i) =>
            e.p == null || i === hover || (kind === 0 && e.p > s.ping + 30) ? (
              <circle
                key={i}
                cx={x(i)}
                cy={y(e.p)}
                r="5"
                fill={i === hover ? "white" : "#ff5169"}
              />
            ) : null,
          )}
        </svg>
        <label>
          {item
            ? fmt(item.t / 1000) +
              " s · " +
              fmt(item.p) +
              (kind < 2 ? " ms" : " Mbit/s")
            : list.length
              ? "0 – " + fmt(max) + (kind < 2 ? " ms" : " Mbit/s")
              : "Warte auf Messdaten"}
        </label>
      </div>
      {zoom > 1 && (
        <input
          type="range"
          min="0"
          max={list.length - len}
          value={list.length - len - offset}
          onChange={(e) => O(list.length - len - Number(e.target.value))}
        />
      )}
      <p>
        {fmt(last?.t / 1000)} s　 {fmt(last?.bytes / 1e6)} MB　{" "}
        {s.spikes.length} Spitzen (+30 ms)　 {s.lost} fehlgeschlagene Proben
      </p>
    </section>
  );
}
