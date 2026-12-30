// The moving figure that shows each exercise.
// A pose places the hip, tilts the torso and says where hands and feet go;
// knees and elbows are worked out so limbs always keep their length.
// `tempo` is the seconds one repetition takes; `sides` marks moves done first on one side, then on the other.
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
    name: "Cercuri cu piciorul", cue: "Cerc mic, controlat. Bazinul nu se mișcă.", tempo: 4, sides: true,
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

  // abdomen
  abdomene: {
    name: "Abdomene", cue: "Ridică umerii din abdomen, nu trage de gât.", tempo: 4,
    a: { hip: [104, 110], torso: 180, curve: 0, head: 178, hand: [44, 102], foot: [134, 114], arm: -1, leg: 1 },
    b: { hip: [104, 110], torso: 154, curve: -7, head: 132, hand: [55, 76], foot: [134, 114], arm: -1, leg: 1 },
  },
  bicicleta: {
    name: "Bicicleta", cue: "Un genunchi vine la piept, celălalt picior se întinde lung.", tempo: 3,
    a: { hip: [100, 110], torso: 162, curve: -6, head: 138, hand: [47, 84], foot: [112, 80], foot2: [155, 92], arm: -1, leg: 1, leg2: 1 },
    b: { hip: [100, 110], torso: 162, curve: -6, head: 138, hand: [47, 84], foot: [155, 92], foot2: [112, 80], arm: -1, leg: 1, leg2: 1 },
  },
  foarfeca: {
    name: "Foarfeca", cue: "Picioare lungi, schimbă-le fără grabă. Lombarul rămâne lipit de saltea.", tempo: 3,
    a: { hip: [102, 110], torso: 168, curve: -5, head: 145, hand: 12, foot: 78, foot2: 14 },
    b: { hip: [102, 110], torso: 168, curve: -5, head: 145, hand: 12, foot: 14, foot2: 78 },
  },
  coborari: {
    name: "Coborâri de picioare", cue: "Coboară doar până unde spatele rămâne lipit de saltea.", tempo: 5,
    a: { hip: [104, 111], torso: 180, head: 178, hand: [96, 115], foot: 88, arm: 1 },
    b: { hip: [104, 111], torso: 180, head: 178, hand: [96, 115], foot: 14, arm: 1 },
  },
  alpinist: {
    name: "Alpinistul", cue: "Genunchiul vine la piept, bazinul rămâne jos și stabil.", tempo: 2,
    a: { hip: [104, 88], torso: 159, head: 165, hand: [61, 112], foot: [159, 111], foot2: [98, 108], arm: 1, leg: -1, leg2: -1 },
    b: { hip: [104, 88], torso: 159, head: 165, hand: [61, 112], foot: [98, 108], foot2: [159, 111], arm: 1, leg: -1, leg2: -1 },
  },

  // postură și mobilitate
  inot: {
    name: "Înotul", cue: "Lungește-te din vârful degetelor până la tălpi, privirea în jos.", tempo: 3,
    a: { hip: [104, 111], torso: 175, curve: -3, head: 168, hand: 158, hand2: 180, foot: 0, foot2: 15 },
    b: { hip: [104, 111], torso: 175, curve: -3, head: 168, hand: 180, hand2: 158, foot: 15, foot2: 0 },
  },
  caine: {
    name: "Câinele cu fața în jos", cue: "Împinge podeaua și trimite bazinul sus și în spate.", tempo: 6,
    a: { hip: [106, 71], torso: 208, head: 214, hand: [37, 114], foot: [138, 112], arm: 1, leg: -1 },
    b: { hip: [104, 62], torso: 218, head: 226, hand: [36, 114], foot: [138, 112], arm: 1, leg: -1 },
  },
  aplecare: {
    name: "Rulare din picioare", cue: "Coboară vertebră cu vertebră, lasă capul greu.", tempo: 8,
    a: { hip: [100, 55], torso: 88, curve: 0, head: 88, hand: -84, foot: [101, 114], leg: 1 },
    b: { hip: [93, 56], torso: -24, curve: 8, head: -62, hand: -95, foot: [101, 114], leg: 1 },
  },

  // fesieri
  pod_picior: {
    name: "Podul pe un picior", cue: "Împinge din călcâi, bazinul rămâne drept.", tempo: 4, sides: true,
    a: { hip: [98, 110], torso: 180, head: 178, hand: [90, 114], foot: [130, 114], foot2: 30, arm: 1, leg: 1 },
    b: { hip: [95, 88], torso: 206, head: 178, hand: [90, 114], foot: [130, 114], foot2: 30, arm: 1, leg: 1 },
  },
  lovituri: {
    name: "Lovituri în spate", cue: "Împinge talpa spre tavan fără să arcuiești spatele.", tempo: 3, sides: true,
    a: { hip: [116, 85], torso: 167, head: 172, hand: [71, 114], foot: [142, 113], foot2: [146, 114], arm: 1, leg: -1, leg2: -1 },
    b: { hip: [116, 85], torso: 167, head: 172, hand: [71, 114], foot: [148, 50], foot2: [146, 114], arm: 1, leg: -1, leg2: -1 },
  },
  indreptari: {
    name: "Îndreptări", cue: "Trimite șoldurile în spate, spatele rămâne lung.", tempo: 4,
    a: { hip: [100, 55], torso: 88, head: 88, hand: -84, foot: [101, 114], leg: 1 },
    b: { hip: [82, 61], torso: 12, head: 22, hand: -90, foot: [101, 114], leg: 1 },
  },

  // tot corpul
  brate_sus: {
    name: "Brațe sus", cue: "Ridică brațele la inspirație, coboară-le la expirație.", tempo: 6,
    a: { hip: [100, 56], torso: 90, head: 90, hand: -72, hand2: 252, foot: -86, foot2: -94 },
    b: { hip: [100, 56], torso: 90, head: 90, hand: 33, hand2: 147, foot: -86, foot2: -94 },
  },
  sarituri: {
    name: "Sărituri cu depărtare", cue: "Aterizează moale, pe vârfuri.", tempo: 1.4,
    a: { hip: [100, 54], torso: 90, head: 90, hand: -72, hand2: 252, foot: -86, foot2: -94 },
    b: { hip: [100, 61], torso: 90, head: 90, hand: 40, hand2: 140, foot: -62, foot2: -118 },
  },
  genunchi_sus: {
    name: "Genunchi la piept", cue: "Ritm vioi, spatele drept, genunchiul la nivelul șoldului.", tempo: 1.4,
    a: { hip: [98, 55], torso: 86, head: 86, hand: [94, 42], hand2: [126, 24], foot: [120, 80], foot2: [99, 114], arm: -1, arm2: -1, leg: 1, leg2: 1 },
    b: { hip: [98, 55], torso: 86, head: 86, hand: [126, 24], hand2: [94, 42], foot: [99, 114], foot2: [120, 80], arm: -1, arm2: -1, leg: 1, leg2: 1 },
  },

  // picioare
  fandare_laterala: {
    name: "Fandări laterale", cue: "Un genunchi se îndoaie, celălalt picior rămâne lung.", tempo: 4,
    a: { hip: [96, 65], torso: 90, head: 90, hand: [104, 44], hand2: [88, 44], foot: [130, 114], foot2: [62, 114], arm: 1, arm2: -1, leg: 1, leg2: -1 },
    b: { hip: [78, 85], torso: 90, head: 90, hand: [86, 64], hand2: [70, 64], foot: [130, 114], foot2: [62, 114], arm: 1, arm2: -1, leg: 1, leg2: -1 },
  },
  ridicari_laterale: {
    name: "Ridicări laterale", cue: "Ridică piciorul din șold, trunchiul rămâne drept.", tempo: 3, sides: true,
    a: { hip: [90, 54], torso: 92, head: 92, hand: [102, 40], hand2: [76, 40], foot: -84, foot2: -90, arm: 1, arm2: -1 },
    b: { hip: [90, 54], torso: 97, head: 95, hand: [102, 40], hand2: [76, 40], foot: -34, foot2: -90, arm: 1, arm2: -1 },
  },
  abductii: {
    name: "Ridicări culcat pe o parte", cue: "Culcat pe o parte, sprijinit pe antebraț. Ridică piciorul de sus lung și controlat, coboară lent.", tempo: 3, sides: true,
    a: { hip: [104, 110], torso: 157, head: 118, hand: [40, 114], hand2: [84, 113], foot: 5, foot2: 0, arm: 1, arm2: -1 },
    b: { hip: [104, 110], torso: 157, head: 118, hand: [40, 114], hand2: [84, 113], foot: 44, foot2: 0, arm: 1, arm2: -1 },
  },
  scaun: {
    name: "Scaunul", cue: "Stai ca pe un scaun invizibil, greutatea în călcâie.", tempo: 5,
    a: { hip: [82, 80], torso: 64, head: 72, hand: 40, foot: [101, 114], leg: 1 },
    b: { hip: [80, 85], torso: 60, head: 70, hand: 44, foot: [101, 114], leg: 1 },
  },

  // șpagat
  fandare_joasa: {
    name: "Fandare joasă", cue: "Lasă bazinul să coboare în față, cu fiecare expirație.", tempo: 7, sides: true,
    a: { hip: [90, 84], torso: 88, head: 88, hand: [112, 70], foot: [130, 114], foot2: [46, 113], arm: 1, leg: 1, leg2: 1 },
    b: { hip: [98, 93], torso: 92, head: 94, hand: [118, 80], foot: [130, 114], foot2: [46, 113], arm: 1, leg: 1, leg2: 1 },
  },
  jumatate_spagat: {
    name: "Jumătate de șpagat", cue: "Bazinul rămâne deasupra genunchiului, spatele lung peste picior.", tempo: 7, sides: true,
    a: { hip: [84, 84], torso: 78, curve: 0, head: 80, hand: [114, 72], foot: [137, 112], foot2: [56, 113], arm: 1, leg: 1, leg2: 1 },
    b: { hip: [82, 85], torso: 24, curve: 3, head: 18, hand: [130, 103], foot: [135, 112], foot2: [54, 113], arm: 1, leg: 1, leg2: 1 },
  },
  fluture: {
    name: "Fluturele", cue: "Tălpile lipite, genunchii coboară singuri spre podea.", tempo: 5,
    a: { hip: [100, 104], torso: 90, head: 90, hand: [108, 98], hand2: [92, 98], foot: [110, 113], foot2: [90, 113], arm: 1, arm2: -1, leg: 1, leg2: -1 },
    b: { hip: [100, 104], torso: 90, head: 90, hand: [106, 99], hand2: [94, 99], foot: [104, 114], foot2: [96, 114], arm: 1, arm2: -1, leg: 1, leg2: -1 },
  },
  pliere: {
    name: "Aplecare din șezut", cue: "Pornește din șold și lasă pieptul să meargă spre genunchi.", tempo: 7,
    a: { hip: [74, 111], torso: 84, curve: 0, head: 86, hand: [108, 88], foot: 0, arm: 1 },
    b: { hip: [74, 111], torso: 26, curve: 6, head: 8, hand: [138, 104], foot: 0, arm: 1 },
  },
  ischio: {
    name: "Picior întins, culcat", cue: "Adu piciorul spre tine fără să îndoi genunchiul.", tempo: 7, sides: true,
    a: { hip: [104, 111], torso: 180, head: 178, hand: 40, foot: 72, foot2: 0 },
    b: { hip: [104, 111], torso: 180, head: 178, hand: 48, foot: 112, foot2: 0 },
  },
  intindere_laterala: {
    name: "Întindere laterală", cue: "Picioarele larg deschise, întinde-te lung peste unul din ele.", tempo: 7, sides: true,
    a: { hip: [100, 110], torso: 90, curve: 0, head: 90, hand: -52, hand2: 104, foot: -1, foot2: 181 },
    b: { hip: [100, 110], torso: 52, curve: 5, head: 40, hand: -18, hand2: 22, foot: -1, foot2: 181 },
  },
  spagat: {
    name: "Șpagat", cue: "Coboară doar cât poți respira liniștit. Folosește perne sub bazin.", tempo: 8, sides: true,
    a: { hip: [100, 91], torso: 90, head: 90, hand: -58, hand2: 238, foot: -20, foot2: 200 },
    b: { hip: [100, 109], torso: 90, head: 90, hand: 58, hand2: 122, foot: -2, foot2: 182 },
  },

  // brațe și umeri
  triceps: {
    name: "Flotări inverse", cue: "Coatele merg drept în spate, umerii departe de urechi.", tempo: 3,
    a: { hip: [96, 97], torso: 150, head: 112, hand: [50, 114], foot: [142, 114], arm: -1, leg: 1 },
    b: { hip: [98, 104], torso: 162, head: 125, hand: [50, 114], foot: [142, 114], arm: -1, leg: 1 },
  },
  atingeri: {
    name: "Atingeri de umăr", cue: "Atinge umărul opus fără să legeni bazinul.", tempo: 3,
    a: { hip: [104, 91], torso: 159, head: 165, hand: [61, 114], hand2: [61, 114], foot: -21, arm: 1, arm2: 1 },
    b: { hip: [104, 91], torso: 159, head: 165, hand: [74, 82], hand2: [61, 114], foot: -21, arm: 1, arm2: 1 },
  },
  pike: {
    name: "Flotări pentru umeri", cue: "Bazinul sus, creștetul coboară spre podea.", tempo: 4,
    a: { hip: [104, 62], torso: 218, head: 226, hand: [36, 114], foot: [138, 112], arm: 1, leg: -1 },
    b: { hip: [101, 65], torso: 226, head: 196, hand: [36, 114], foot: [138, 112], arm: 1, leg: -1 },
  },
  antebrate: {
    name: "Scândura pe antebrațe", cue: "Coatele sub umeri, abdomenul strâns, respiră.", tempo: 5,
    a: { hip: [104, 99], torso: 167, head: 172, hand: [39, 114], foot: -13, arm: 1 },
    b: { hip: [104, 97], torso: 168, head: 172, hand: [39, 114], foot: -15, arm: 1 },
  },
  tractiuni: {
    name: "Tracțiuni culcat", cue: "Trage coatele spre coaste și strânge omoplații.", tempo: 4,
    a: { hip: [108, 111], torso: 170, curve: -3, head: 165, hand: [23, 100], foot: 0, arm: -1 },
    b: { hip: [108, 111], torso: 162, curve: -5, head: 150, hand: [46, 94], foot: 0, arm: -1 },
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
  if (move.steps) { // one foot lands before the other leaves the floor
    pose.foot = mix(move.a.foot, move.b.foot, Math.min(1, t * 2));
    pose.foot2 = mix(move.a.foot2, move.b.foot2, Math.max(0, t * 2 - 1));
  }
  return pose;
}

// ---------- gentler versions ----------

/** The same move, going only part of the way. */
const partly = (id, share) => ({ a: MOVES[id].a, b: { ...MOVES[id].b, ...poseAt(MOVES[id], share) } });
const KNEELING = { hip: [104, 97], torso: 152, head: 160, hand: [61, 114], foot: [156, 112], arm: 1, leg: -1 };
const LYING = { torso: 180, head: 178, hand: [96, 115], arm: 1 };

// Each is a true step down from the move it is named after, so nobody ends up doing a different workout.
const GENTLER = {
  teaser: { name: "Litera V cu un picior", cue: "Un picior rămâne îndoit, cu talpa pe saltea. Ridică trunchiul cât poți.",
    a: { hip: [100, 110], torso: 176, head: 176, hand: 172, foot: 6, foot2: [130, 114], leg2: 1 }, b: { hip: [100, 110], torso: 134, head: 112, hand: 24, foot: 42, foot2: [130, 114], leg2: 1 } },
  abdomene: { name: "Abdomene mici", cue: "Ridică doar capul și vârful umerilor, fără să tragi de gât.", ...partly("abdomene", 0.55) },
  bicicleta: { name: "Bicicleta cu capul jos", cue: "Capul și umerii rămân pe saltea. Genunchii vin pe rând la piept.",
    a: { ...MOVES.bicicleta.a, ...LYING }, b: { ...MOVES.bicicleta.b, ...LYING } },
  foarfeca: { name: "Foarfeca cu capul jos", cue: "Capul stă pe saltea. Ține picioarele mai sus, ca spatele să rămână lipit.",
    a: { hip: [104, 111], ...LYING, foot: 92, foot2: 45 }, b: { hip: [104, 111], ...LYING, foot: 45, foot2: 92 } },
  coborari: { name: "Coborâri cu genunchii îndoiți", cue: "Genunchii rămân îndoiți. Atinge salteaua cu vârfurile și revino.",
    a: { hip: [104, 110], ...LYING, foot: [134, 80], leg: 1 }, b: { hip: [104, 110], ...LYING, foot: [140, 112], leg: 1 } },
  suta: { name: "Suta cu capul jos", cue: "Capul stă pe saltea, genunchii sunt îndoiți. Pompează scurt din brațe.",
    a: { hip: [104, 110], torso: 180, head: 178, hand: 12, foot: [134, 80], leg: 1 }, b: { hip: [104, 110], torso: 180, head: 178, hand: -3, foot: [134, 80], leg: 1 } },
  alpinist: { name: "Alpinistul în pași", cue: "Adu pe rând genunchiul la piept, fără grabă.", tempo: 4, a: MOVES.alpinist.a, b: MOVES.alpinist.b },
  scandura: { name: "Scândura din genunchi", cue: "Genunchii stau pe saltea. Corp drept de la cap la genunchi.", a: KNEELING, b: { ...KNEELING, hip: [104, 95], torso: 154 } },
  flotari: { name: "Flotări din genunchi", cue: "Genunchii stau pe saltea, coatele aproape de corp.", a: KNEELING, b: { ...KNEELING, hip: [103, 104], torso: 171, head: 175, foot: [160, 112] } },
  antebrate: { name: "Antebrațe, din genunchi", cue: "Sprijin pe antebrațe și pe genunchi, abdomenul strâns.",
    a: { hip: [104, 101], torso: 165, head: 170, hand: [39, 114], foot: [159, 112], arm: 1, leg: -1 }, b: { hip: [104, 99], torso: 167, head: 170, hand: [39, 114], foot: [159, 112], arm: 1, leg: -1 } },
  atingeri: { name: "Atingeri de umăr din genunchi", cue: "Genunchii stau pe saltea. Atinge umărul opus fără să legeni bazinul.",
    a: { ...KNEELING, hand2: [61, 114], arm2: 1 }, b: { ...KNEELING, hand: [74, 86], hand2: [61, 114], arm2: 1 } },
  inot: { name: "Înotul doar cu brațele", cue: "Picioarele rămân pe saltea. Ridică brațele pe rând, privirea în jos.",
    a: { ...MOVES.inot.a, foot: 0, foot2: 0 }, b: { ...MOVES.inot.b, foot: 0, foot2: 0 } },
  lebada: { name: "Sfinxul", cue: "Antebrațele stau pe saltea. Crește din piept, umerii departe de urechi.",
    a: { hip: [106, 111], torso: 163, curve: -3, head: 150, hand: [42, 114], foot: 0, arm: 1 }, b: { hip: [106, 111], torso: 154, curve: -6, head: 122, hand: [42, 114], foot: 0, arm: 1 } },
  pike: { name: "Flotări mici pentru umeri", cue: "Bazinul sus. Coboară creștetul doar puțin.", ...partly("pike", 0.5) },
  triceps: { name: "Flotări inverse mici", cue: "Coboară doar câțiva centimetri, coatele merg drept în spate.", ...partly("triceps", 0.5) },
  genuflexiuni: { name: "Genuflexiuni pe jumătate", cue: "Coboară doar până la jumătate, călcâiele rămân jos.", ...partly("genuflexiuni", 0.5) },
  fandari: { name: "Fandări mici", cue: "Coboară doar până la jumătate. Te poți ține de un perete.", ...partly("fandari", 0.5) },
  fandare_laterala: { name: "Fandări laterale mici", cue: "Îndoaie genunchiul doar puțin, celălalt picior rămâne lung.", ...partly("fandare_laterala", 0.5) },
  scaun: { name: "Scaunul mai sus", cue: "Rămâi mai sus, cu greutatea în călcâie.",
    a: { hip: [89, 66], torso: 74, head: 80, hand: 30, foot: [101, 114], leg: 1 }, b: { hip: [88, 69], torso: 71, head: 78, hand: 34, foot: [101, 114], leg: 1 } },
  indreptari: { name: "Îndreptări mici", cue: "Trimite șoldurile puțin în spate, spatele rămâne lung.", ...partly("indreptari", 0.55) },
  sarituri: { name: "Pași laterali", cue: "Un pas în lateral, pe rând, fără sărituri.", tempo: 2.8,
    a: { hip: [100, 56], torso: 90, head: 90, hand: 30, hand2: 240, foot: -64, foot2: -93 }, b: { hip: [100, 56], torso: 90, head: 90, hand: -60, hand2: 150, foot: -87, foot2: -116 } },
  genunchi_sus: { name: "Mers pe loc", cue: "Ridică genunchii pe rând, într-un ritm în care poți vorbi.", tempo: 2.4, steps: true,
    a: { ...MOVES.genunchi_sus.a, foot: [116, 96] }, b: { ...MOVES.genunchi_sus.b, foot2: [116, 96] } },
  spagat: { name: "Șpagat cu sprijin", cue: "Rămâi sus, cu mâinile pe două perne groase. Coboară doar cât respiri liniștit.", ...partly("spagat", 0.35) },
  jumatate_spagat: { name: "Jumătate de șpagat, mai sus", cue: "Genunchiul din față poate rămâne puțin îndoit, spatele lung.", ...partly("jumatate_spagat", 0.5) },
  intindere_laterala: { name: "Întindere laterală mică", cue: "Întinde-te doar până simți o tragere ușoară.", ...partly("intindere_laterala", 0.5) },
};

/** Which gentler move stands in for which hard one. */
export const EASIER = { pod_picior: "pod" };
for (const [id, version] of Object.entries(GENTLER)) {
  const { tempo, sides } = MOVES[id];
  EASIER[id] = `${id}_usor`;
  MOVES[EASIER[id]] = { tempo, ...(sides && { sides }), ...version, gentle: true };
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
    <rect class="figure__mat" x="8" y="119" width="184" height="1.5"/>
    <path class="figure__far" d="${d.far}"/>
    <path class="figure__leg" d="${d.leg}"/>
    <path class="figure__torso" d="${d.torso}"/>
    <circle class="figure__head" cx="${d.head[0].toFixed(1)}" cy="${d.head[1].toFixed(1)}" r="10"/>
    <path class="figure__arm" d="${d.arm}"/>
  </svg>`;
}

/**
 * Moves the figure until it leaves the page. Holds still if the person prefers less motion.
 * `seconds` lets a workout drive it, so the figure and the repetition count stay together.
 */
export function animateFigure(svg, seconds) {
  const move = MOVES[svg?.dataset.move];
  if (!move || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const part = (name) => svg.querySelector(`.figure__${name}`);
  const parts = { far: part("far"), leg: part("leg"), torso: part("torso"), arm: part("arm") };
  const head = part("head");
  const begin = performance.now();
  const frame = (now) => {
    if (!svg.isConnected) return;
    const time = seconds?.() ?? (now - begin) / 1000;
    const cycle = (time / move.tempo) * Math.PI * 2;
    const d = drawing(move, (1 - Math.cos(cycle)) / 2);
    for (const [name, element] of Object.entries(parts)) element.setAttribute("d", d[name]);
    head.setAttribute("cx", d.head[0]);
    head.setAttribute("cy", d.head[1]);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
