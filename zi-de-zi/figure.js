// The moving figure that shows each exercise.
// A pose places the hip, tilts the torso and says where hands and feet go;
// knees and elbows are worked out so limbs always keep their length.
// Angles are in degrees: 0 points right, 90 points up. The floor is at y = 118.

const TORSO = 46;
const ARM = [21, 20];
const LEG = [30, 30];
const NECK = 18;

export const MOVES = {
  respiratie: {
    name: "Respirație", cue: "Inspiră pe nas patru timpi, expiră pe gură șase.", tempo: 9,
    a: { hip: [100, 104], torso: 90, head: 90, hand: [126, 99], hand2: [74, 99], foot: [104, 114], foot2: [96, 114], arm: -1, arm2: 1, leg: 1, leg2: -1 },
    b: { hip: [100, 102], torso: 90, head: 90, hand: [127, 97], hand2: [73, 97], foot: [104, 114], foot2: [96, 114], arm: -1, arm2: 1, leg: 1, leg2: -1 },
  },
  pod: {
    name: "Podul", cue: "Ridică bazinul vertebră cu vertebră, coboară la fel de încet.", tempo: 5,
    a: { hip: [98, 110], torso: 180, head: 178, hand: [90, 114], foot: [130, 114], arm: 1, leg: 1 },
    b: { hip: [95, 88], torso: 206, head: 178, hand: [90, 114], foot: [130, 114], arm: 1, leg: 1 },
  },
  suta: {
    name: "Suta", cue: "Pompează brațele scurt, abdomenul rămâne activ.", tempo: 1,
    a: { hip: [96, 110], torso: 170, curve: -5, head: 145, hand: 9, foot: 35 },
    b: { hip: [96, 110], torso: 170, curve: -5, head: 145, hand: -5, foot: 35 },
  },
  rulare: {
    name: "Rulare în față", cue: "Desprinde spatele de saltea puțin câte puțin.", tempo: 7,
    a: { hip: [104, 111], torso: 180, curve: 0, head: 180, hand: 176, foot: 0 },
    b: { hip: [104, 111], torso: 58, curve: 11, head: 15, hand: -28, foot: 0 },
  },
  pisica: {
    name: "Pisica și vaca", cue: "Rotunjește spatele la expirație, deschide pieptul la inspirație.", tempo: 6,
    a: { hip: [122, 85], torso: 167, curve: 13, head: 222, hand: [77, 114], foot: [152, 114], arm: 1, leg: -1 },
    b: { hip: [122, 85], torso: 167, curve: -9, head: 140, hand: [77, 114], foot: [152, 114], arm: 1, leg: -1 },
  },
  echilibru: {
    name: "Echilibru în patru puncte", cue: "Întinde brațul și piciorul opus, bazinul rămâne drept.", tempo: 6,
    a: { hip: [116, 85], torso: 167, head: 175, hand: [71, 114], hand2: [69, 113], foot: [146, 114], foot2: [146, 114], arm: 1, arm2: 1, leg: -1, leg2: -1 },
    b: { hip: [116, 85], torso: 167, head: 170, hand: [71, 114], hand2: [32, 66], foot: [174, 74], foot2: [146, 114], arm: 1, arm2: 1, leg: -1, leg2: -1 },
  },
  scandura: {
    name: "Scândura", cue: "Corp drept de la cap la călcâie, privirea în podea.", tempo: 5,
    a: { hip: [104, 91], torso: 159, head: 165, hand: [61, 114], foot: -21, arm: 1 },
    b: { hip: [104, 89], torso: 160, head: 165, hand: [61, 114], foot: -23, arm: 1 },
  },
  flotari: {
    name: "Flotări", cue: "Coatele aproape de corp. Poți sprijini genunchii pe saltea.", tempo: 4,
    a: { hip: [104, 91], torso: 159, head: 165, hand: [61, 114], foot: -21, arm: 1 },
    b: { hip: [100, 104], torso: 173, head: 176, hand: [61, 114], foot: -8, arm: 1 },
  },
  lebada: {
    name: "Lebăda", cue: "Crește din piept, umerii departe de urechi.", tempo: 6,
    a: { hip: [106, 111], torso: 178, head: 178, hand: [64, 114], foot: 0, arm: 1 },
    b: { hip: [106, 111], torso: 146, curve: -8, head: 115, hand: [64, 114], foot: 0, arm: 1 },
  },
  gandac: {
    name: "Gândacul", cue: "Coboară brațul și piciorul opus fără să arcuiești spatele.", tempo: 6,
    a: { hip: [104, 110], torso: 180, head: 178, hand: 90, hand2: 90, foot: [134, 80], foot2: [134, 80], leg: 1, leg2: 1 },
    b: { hip: [104, 110], torso: 180, head: 178, hand: 90, hand2: 166, foot: [161, 97], foot2: [134, 80], leg: 1, leg2: 1 },
  },
  cercuri: {
    name: "Cercuri cu piciorul", cue: "Cerc mic, controlat. Bazinul nu se mișcă.", tempo: 4,
    a: { hip: [104, 111], torso: 180, head: 178, hand: [96, 115], foot: 62, foot2: 0, arm: 1 },
    b: { hip: [104, 111], torso: 180, head: 178, hand: [96, 115], foot: 104, foot2: 0, arm: 1 },
  },
  teaser: {
    name: "Litera V", cue: "Ridică trunchiul și picioarele odată, apoi coboară lent.", tempo: 7,
    a: { hip: [100, 110], torso: 176, head: 176, hand: 172, foot: 6 },
    b: { hip: [100, 110], torso: 126, head: 105, hand: 28, foot: 42 },
  },
  copil: {
    name: "Poziția copilului", cue: "Lasă greutatea pe călcâie și respiră în spate.", tempo: 7,
    a: { hip: [128, 92], torso: 194, curve: 8, head: 192, hand: 184, foot: [144, 113], leg: -1 },
    b: { hip: [128, 91], torso: 194, curve: 12, head: 192, hand: 184, foot: [144, 113], leg: -1 },
  },
  genuflexiuni: {
    name: "Genuflexiuni", cue: "Împinge șoldurile în spate, călcâiele rămân jos.", tempo: 4,
    a: { hip: [100, 56], torso: 88, head: 88, hand: -84, foot: [101, 114], leg: 1 },
    b: { hip: [80, 86], torso: 58, head: 72, hand: 4, foot: [101, 114], leg: 1 },
  },
  fandari: {
    name: "Fandări", cue: "Coboară drept în jos, genunchiul din față deasupra gleznei.", tempo: 4,
    a: { hip: [96, 60], torso: 90, head: 88, hand: -84, foot: [118, 114], foot2: [70, 113], leg: 1, leg2: 1 },
    b: { hip: [96, 84], torso: 88, head: 88, hand: -84, foot: [122, 114], foot2: [60, 113], leg: 1, leg2: 1 },
  },
};

const reach = ([x, y], degrees, length) => {
  const r = (degrees * Math.PI) / 180;
  return [x + Math.cos(r) * length, y - Math.sin(r) * length];
};

/** Where the elbow or knee sits between two fixed ends. */
function joint(from, to, [upper, lower], bend) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const distance = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(upper - lower) + 0.01), upper + lower - 0.01);
  const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const aside = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * bend;
  const ux = dx / (Math.hypot(dx, dy) || 1);
  const uy = dy / (Math.hypot(dx, dy) || 1);
  return [from[0] + ux * along + uy * aside, from[1] + uy * along - ux * aside];
}

function limb(root, target, lengths, bend) {
  if (typeof target === "number") {
    return [reach(root, target, lengths[0]), reach(root, target, lengths[0] + lengths[1])];
  }
  return [joint(root, target, lengths, bend), target];
}

const mix = (a, b, t) => {
  if (Array.isArray(a)) return a.map((v, i) => v + (b[i] - v) * t);
  return a + (b - a) * t;
};

export function poseAt(move, t) {
  const pose = {};
  for (const key of Object.keys(move.b)) pose[key] = mix(move.a[key] ?? 0, move.b[key], t);
  return pose;
}

export function skeleton(pose) {
  const shoulder = reach(pose.hip, pose.torso, TORSO);
  const middle = [(pose.hip[0] + shoulder[0]) / 2, (pose.hip[1] + shoulder[1]) / 2];
  // A positive curve rounds the back, whichever way the body faces.
  const side = pose.torso > 90 ? 1 : -1;
  const spine = reach(middle, pose.torso - 90 * side, (pose.curve ?? 0) * 2);
  return {
    hip: pose.hip,
    shoulder,
    spine,
    head: reach(shoulder, pose.head, NECK),
    arm: limb(shoulder, pose.hand, ARM, pose.arm ?? 1),
    leg: limb(pose.hip, pose.foot, LEG, pose.leg ?? 1),
    arm2: pose.hand2 === undefined ? null : limb(shoulder, pose.hand2, ARM, pose.arm2 ?? 1),
    leg2: pose.foot2 === undefined ? null : limb(pose.hip, pose.foot2, LEG, pose.leg2 ?? 1),
  };
}

const p = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

function drawing(move, t) {
  const s = skeleton(poseAt(move, t));
  const line = (root, points) => `M${p(root)} L${points.map(p).join(" L")}`;
  return {
    far: [s.leg2 && line(s.hip, s.leg2), s.arm2 && line(s.shoulder, s.arm2)].filter(Boolean).join(" ") || "M0 0",
    leg: line(s.hip, s.leg),
    torso: `M${p(s.hip)} Q${p(s.spine)} ${p(s.shoulder)}`,
    arm: line(s.shoulder, s.arm),
    head: s.head,
  };
}

export function figureSvg(moveId, { t = 1 } = {}) {
  const move = MOVES[moveId];
  if (!move) return "";
  const d = drawing(move, t);
  return `<svg class="figure" data-move="${moveId}" viewBox="0 -22 200 150" aria-hidden="true">
    <rect class="figure__mat" x="8" y="119" width="184" height="5" rx="2.5"/>
    <path class="figure__far" d="${d.far}"/>
    <path class="figure__leg" d="${d.leg}"/>
    <path class="figure__torso" d="${d.torso}"/>
    <circle class="figure__head" cx="${d.head[0].toFixed(1)}" cy="${d.head[1].toFixed(1)}" r="10"/>
    <path class="figure__arm" d="${d.arm}"/>
  </svg>`;
}

/** Moves the figure until it leaves the page. Holds still if the person prefers less motion. */
export function animateFigure(svg) {
  const move = MOVES[svg?.dataset.move];
  if (!move || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const part = (name) => svg.querySelector(`.figure__${name}`);
  const parts = { far: part("far"), leg: part("leg"), torso: part("torso"), arm: part("arm") };
  const head = part("head");
  const begin = performance.now();
  const frame = (now) => {
    if (!svg.isConnected) return;
    const cycle = ((now - begin) / 1000 / move.tempo) * Math.PI * 2;
    const d = drawing(move, (1 - Math.cos(cycle)) / 2);
    for (const [name, element] of Object.entries(parts)) element.setAttribute("d", d[name]);
    head.setAttribute("cx", d.head[0]);
    head.setAttribute("cy", d.head[1]);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
