// Small charts drawn from the client's own history. Each returns markup, no libraries.

const point = (angle, radius) => [Math.sin(angle) * radius, -Math.cos(angle) * radius];
const at = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/**
 * One ray per day, oldest first, clockwise from the top. Dots show minutes
 * moved, a black tick marks a skipped day, a thin line is a day with nothing planned.
 */
export function dial(days, { label, value }) {
  const most = Math.max(10, ...days.map((d) => d.minutes));
  const rays = days.map((day, i) => {
    const angle = (i / days.length) * Math.PI * 2;
    if (day.status === "done") {
      const dots = 2 + Math.round((day.minutes / most) * 4);
      return Array.from({ length: dots }, (_, n) => {
        const [x, y] = point(angle, 50 + n * 8.5);
        return `<circle class="dial__dot" style="--n:${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.5"/>`;
      }).join("");
    }
    const style = day.status === "missed" ? "dial__missed" : day.status === "saved" ? "dial__saved" : "dial__rest";
    return `<path class="${style}" d="M${at(point(angle, 50))} L${at(point(angle, day.status === "rest" ? 92 : 66))}"/>`;
  }).join("");
  return `<div class="dial"><svg viewBox="-100 -100 200 200" aria-hidden="true">${rays}</svg>
    <p><b>${value}</b><span>${label}</span></p></div>`;
}

/** Weekly minutes as one stepped line. */
export function steps(weeks, labels) {
  const width = 340;
  const slot = width / weeks.length;
  const most = Math.max(1, ...weeks.map((w) => w.minutes));
  const y = (minutes) => 96 - (minutes / most) * 68;
  const line = weeks.map((w, i) => `${i ? "V" : "M0 "}${y(w.minutes).toFixed(1)} H${((i + 1) * slot).toFixed(1)}`).join(" ");
  const last = weeks.at(-1);
  return `<svg class="steps" viewBox="0 0 ${width} 122" role="img" aria-label="Minute pe săptămână: ${weeks.map((w) => w.minutes).join(", ")}">
    <path d="${line}"/>
    <circle cx="${width - 4}" cy="${y(last.minutes).toFixed(1)}" r="4"/>
    ${weeks.map((w, i) => `<text class="steps__value" x="${i * slot + 4}" y="${(y(w.minutes) - 8).toFixed(1)}">${w.minutes}</text>
      <text x="${i * slot + 4}" y="118">${labels[i]}</text>`).join("")}</svg>`;
}

/** A ruler that fills up. */
export const ruler = (share) => `<div class="ruler" style="--share:${Math.min(1, Math.max(0, share)).toFixed(3)}" aria-hidden="true"><i></i></div>`;

/** One tick for every session in a program. */
export const ticks = (done, total) =>
  `<div class="ticks" role="img" aria-label="${done} din ${total}">${Array.from({ length: total }, (_, i) => `<i class="${i < done ? "is-on" : ""}"></i>`).join("")}</div>`;
