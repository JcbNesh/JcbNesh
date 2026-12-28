// Draws assets/stats/codeforces.svg for README.md, the size and look of the LeetCode
// card beside it. Run daily by .github/workflows/codeforces-card.yml, or by hand:
//
//   node scripts/codeforces-card.mjs
//
// Reads Codeforces' public API. When that does not answer, the old card stays.
import { mkdirSync, writeFileSync } from "node:fs";

const HANDLE = "jcbnesh";
/** Your rating and rank in the corner. Off until you want it there. */
const SHOW_RATING = false;
const OUT = new URL("../assets/stats/codeforces.svg", import.meta.url);

async function api(method) {
  const res = await fetch(`https://codeforces.com/api/${method}`, {
    signal: AbortSignal.timeout(30_000),
  });
  const data = await res.json();
  if (data.status !== "OK") throw new Error(data.comment ?? `HTTP ${res.status}`);
  return data.result;
}

const subs = await api(`user.status?handle=${HANDLE}`);
await new Promise((r) => setTimeout(r, 2100)); // one call every two seconds
const [user] = await api(`user.info?handles=${HANDLE}`);

const solved = new Map(); // problem → its rating
for (const s of subs)
  if (s.verdict === "OK")
    solved.set(`${s.problem.contestId}${s.problem.index}`, s.problem.rating ?? 0);

const all = [
  { name: "800–900", from: 1, to: 999, color: "#5cb85c" },
  { name: "1000–1300", from: 1000, to: 1399, color: "#f0ad4e" },
  { name: "1400+", from: 1400, to: Infinity, color: "#d9534f" },
].map((b) => ({
  ...b,
  count: [...solved.values()].filter((r) => r >= b.from && r <= b.to).length,
}));
// Codeforces rates a problem some days after its round.
const unrated = [...solved.values()].filter((r) => r === 0).length;
const BANDS =
  all[2].count || !unrated
    ? all
    : [all[0], all[1], { name: "Not rated yet", count: unrated, color: "#8b949e" }];

// The last 52 weeks, one square a day, by UTC days as on LeetCode's card.
const DAY = 86_400;
const today = Math.floor(Date.now() / 1000 / DAY);
const perDay = new Map();
for (const s of subs) {
  const d = Math.floor(s.creationTimeSeconds / DAY);
  perDay.set(d, (perDay.get(d) ?? 0) + 1);
}
const first = today - 364;
const weekday = (d) => (d + 4) % 7; // 1 January 1970 was a Thursday
const shade = (n) => ["#18222c", "#1b4f7c", "#1f6fb2", "#1f8acb", "#6cbcf0"][n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4];
let squares = "";
for (let d = first; d <= today; d++) {
  const week = Math.floor((d - first + weekday(first)) / 7);
  squares += `<rect x="${(14 + week * 8.92).toFixed(1)}" y="${229 + weekday(d) * 9}" width="7" height="7" rx="1.5" fill="${shade(perDay.get(d) ?? 0)}"/>`;
}
const date = (d) => new Date(d * DAY * 1000).toISOString().slice(0, 10).replaceAll("-", ".");

const total = solved.size;
const ok = subs.filter((s) => s.verdict === "OK").length;
const accepted = subs.length ? ok / subs.length : 0;
const ring = 2 * Math.PI * 40;
const corner = SHOW_RATING && user.rating
  ? `${user.rank} · ${user.rating}`
  : `${Math.round(accepted * 100)}% accepted`;

const rows = BANDS.map((b, i) => {
  const y = 86 + i * 40;
  const w = total ? (300 * b.count) / total : 0;
  return `<text x="160" y="${y}" class="t s">${b.name}</text><text x="460" y="${y}" class="m s" text-anchor="end">${b.count}</text>
<rect x="160" y="${y + 8}" width="300" height="4" rx="2" fill="#404040"/>${w ? `<rect x="160" y="${y + 8}" width="${w.toFixed(1)}" height="4" rx="2" fill="${b.color}"/>` : ""}`;
}).join("\n");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="320" viewBox="0 0 500 320" role="img" aria-label="Codeforces: ${total} problems solved">
<style>text{font-family:Inter,'Segoe UI',Ubuntu,'Helvetica Neue',sans-serif}.t{fill:#f0f0f0}.m{fill:#dcdcdc}.s{font-size:15px;font-weight:600}</style>
<rect x=".5" y=".5" width="499" height="319" rx="4" fill="#101010" stroke="#404040"/>
<rect x="20" y="32" width="7" height="14" rx="2" fill="#ffc107"/><rect x="30" y="22" width="7" height="24" rx="2" fill="#1f8acb"/><rect x="40" y="27" width="7" height="19" rx="2" fill="#d9534f"/>
<text x="62" y="43" class="t" font-size="24" font-weight="700">${user.handle}</text>
<text x="480" y="42" class="m" font-size="16" font-weight="600" text-anchor="end">${corner}</text>
<circle cx="80" cy="126" r="40" fill="none" stroke="#404040" stroke-width="6"/>
<circle cx="80" cy="126" r="40" fill="none" stroke="#1f8acb" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(ring * accepted).toFixed(1)} ${ring.toFixed(1)}" transform="rotate(-90 80 126)"/>
<text x="80" y="131" class="t" font-size="28" font-weight="700" text-anchor="middle">${total}</text>
<text x="80" y="148" class="m" font-size="11" text-anchor="middle">solved</text>
${rows}
<line x1="10" y1="200" x2="490" y2="200" stroke="#404040"/>
<text x="14" y="219" class="t" font-size="12">Heatmap (Last 52 Weeks)</text>
${squares}
<text x="14" y="308" class="m" font-size="10">${date(first)}</text><text x="486" y="308" class="m" font-size="10" text-anchor="end">${date(today)}</text>
</svg>
`;
mkdirSync(new URL(".", OUT), { recursive: true });
writeFileSync(OUT, svg);
console.log(`${user.handle}: ${total} solved, ${Math.round(accepted * 100)}% accepted`);
