// Zi de zi — rules for programs, streaks, points and reminders.
// No DOM in here: everything is a pure function, tested in test/zi-de-zi.test.js.
// Dates are local "YYYY-MM-DD" strings; weekdays run 1 (luni) to 7 (duminică).

import { MOVES } from "./figure.js";

export const STORAGE_KEY = "zi-de-zi.v1";
export const READY_SECONDS = 10;
export const REST_SECONDS = 15;
export const SECONDS_PER_REP = 5;
export const WORKOUT_POINTS = 50;
export const BREATHING_POINTS = 10;
export const MAX_RESERVES = 2;
export const RESERVE_EVERY = 7;

export const PHOTOS = ["centru", "spate", "forta", "vara", "picioare", "spagat", "umeri"];
// Films made for the built-in programs; a trainer's own link takes their place.
export const FILMS = ["abdomen-definit", "postura-mobilitate", "grow-your-booty", "summer-body", "sexy-legs", "splits-30", "upper-body-strength"];
export const WEEKDAYS = ["luni", "marți", "miercuri", "joi", "vineri", "sâmbătă", "duminică"];
export const WEEKDAYS_SHORT = ["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"];
const ICS_DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

export const BADGES = [
  { id: "primul-pas", mark: "1", name: "Primul pas", hint: "Termină primul antrenament", stat: "workouts", goal: 1 },
  { id: "serie-3", mark: "3", name: "Prinzi ritmul", hint: "Serie de 3", stat: "bestStreak", goal: 3 },
  { id: "saptamana", mark: "today", name: "Săptămână întreagă", hint: "Toate antrenamentele dintr-o săptămână", stat: "fullWeeks", goal: 1 },
  { id: "serie-7", mark: "7", name: "Obicei nou", hint: "Serie de 7", stat: "bestStreak", goal: 7 },
  { id: "revenire", mark: "again", name: "Înapoi pe saltea", hint: "Revino după o zi sărită", stat: "comebacks", goal: 1 },
  { id: "minute-120", mark: "120", name: "Două ore de mișcare", hint: "120 de minute în total", stat: "minutes", goal: 120 },
  { id: "serie-14", mark: "14", name: "De neoprit", hint: "Serie de 14", stat: "bestStreak", goal: 14 },
  { id: "program", mark: "flag", name: "Program terminat", hint: "Du un program până la capăt", stat: "programs", goal: 1 },
  { id: "serie-30", mark: "30", name: "Parte din tine", hint: "Serie de 30", stat: "bestStreak", goal: 30 },
];

// ---------- dates ----------

export function toDateKey(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Noon keeps day arithmetic clear of daylight-saving changes.
export function fromDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function addDays(key, amount) {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

export function weekdayOf(key) {
  return fromDateKey(key).getDay() || 7;
}

export function weekDates(key) {
  const monday = addDays(key, 1 - weekdayOf(key));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

// ---------- words ----------

/** Romanian counting: 1 zi, 5 zile, 20 de zile, 101 zile. */
export function countLabel(n, one, many) {
  if (n === 1) return `1 ${one}`;
  const rest = n % 100;
  return n !== 0 && (rest === 0 || rest >= 20) ? `${n} de ${many}` : `${n} ${many}`;
}

export function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

// ---------- programs ----------

export function trainingWeekdays(program) {
  return Object.keys(program.days).map(Number).sort((a, b) => a - b);
}

/** `sessions` ends a program mid-week, for plans counted in days, such as 30. */
export function totalSessions(program) {
  const all = program.weeks * trainingWeekdays(program).length;
  return program.sessions ? Math.min(program.sessions, all) : all;
}

export function programLength(program) {
  const daily = trainingWeekdays(program).length === 7;
  return daily && program.sessions ? countLabel(totalSessions(program), "zi", "zile") : countLabel(program.weeks, "săptămână", "săptămâni");
}

/** Every step of a workout in order: the exercise list, repeated for each round. */
export function workoutSteps(workout) {
  return Array.from({ length: workout.rounds ?? 1 }, () => workout.exercises).flat();
}

const repSeconds = (exercise) => MOVES[exercise.move]?.tempo ?? SECONDS_PER_REP;

/** How long an exercise runs. Repetitions follow the pace of the moving figure. */
export function exerciseSeconds(exercise) {
  return exercise.seconds ?? Math.round(exercise.reps * repSeconds(exercise));
}

/** Which repetition the person is on after `elapsed` seconds. */
export function repetitionAt(exercise, elapsed) {
  return Math.min(exercise.reps, Math.floor(elapsed / repSeconds(exercise)) + 1);
}

/** When to change sides, or null for moves that work both sides at once. */
export function sideChangeAt(exercise) {
  if (!MOVES[exercise.move]?.sides) return null;
  return exercise.seconds ? exercise.seconds / 2 : Math.ceil(exercise.reps / 2) * repSeconds(exercise);
}

export function workoutMinutes(workout) {
  const steps = workoutSteps(workout);
  const work = steps.reduce((sum, e) => sum + exerciseSeconds(e), 0);
  const rest = REST_SECONDS * Math.max(0, steps.length - 1);
  return Math.max(1, Math.round((work + rest) / 60));
}

const clampInt = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
};
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Keep only known fields, so a received file can never carry surprises. */
export function normalizeProgram(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const days = {};
  for (let day = 1; day <= 7; day += 1) {
    const workout = source.days?.[day];
    if (!workout || typeof workout !== "object") continue;
    const list = Array.isArray(workout.exercises) ? workout.exercises : [];
    days[day] = {
      title: text(workout.title, 60),
      rounds: clampInt(workout.rounds, 1, 6, 1),
      exercises: list.slice(0, 40).map((e) => {
        const clean = { name: text(e?.name, 60), cue: text(e?.cue, 200) };
        if (text(e?.move, 30)) clean.move = text(e.move, 30);
        if (e?.reps) clean.reps = clampInt(e.reps, 1, 100, 10);
        else clean.seconds = clampInt(e?.seconds, 5, 600, 40);
        const video = text(e?.video, 500);
        if (video) clean.video = video;
        return clean;
      }),
    };
  }
  const film = FILMS.includes(source.film) ? { film: source.film } : {};
  const music = text(source.music, 500) ? { music: text(source.music, 500) } : {};
  const video = text(source.video, 500) ? { video: text(source.video, 500) } : {};
  const sessions = source.sessions ? { sessions: clampInt(source.sessions, 1, 84, 30) } : {};
  return {
    id: text(source.id, 60),
    name: text(source.name, 60),
    summary: text(source.summary, 200),
    level: text(source.level, 30) || "Începători",
    photo: PHOTOS.includes(source.photo) ? source.photo : PHOTOS[0],
    ...film,
    ...video,
    ...music,
    weeks: clampInt(source.weeks, 1, 12, 4),
    ...sessions,
    days,
  };
}

export function isSpotifyLink(value) {
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === "https:" && ["open.spotify.com", "spotify.link"].includes(hostname);
  } catch {
    return false;
  }
}

/** The trainer's playlist, or a Spotify search when there is none. */
export function musicLink(program) {
  return program?.music && isSpotifyLink(program.music) ? program.music : "https://open.spotify.com/search/pilates";
}

export function isSafeLink(link) {
  try {
    return new URL(link).protocol === "https:";
  } catch {
    return false;
  }
}

/** @returns {string[]} what still needs fixing, in words the trainer can act on */
export function validateProgram(program) {
  const problems = [];
  if (!program.name) problems.push("Dă un nume programului.");
  if (program.video && !isSafeLink(program.video)) problems.push("Linkul video al programului trebuie să înceapă cu https://");
  if (program.music && !isSpotifyLink(program.music)) problems.push("Linkul pentru muzică trebuie să fie din Spotify. Copiază-l de la Distribuie, în Spotify.");
  const days = trainingWeekdays(program);
  if (days.length === 0) problems.push("Alege cel puțin o zi de antrenament.");
  for (const day of days) {
    const { title, exercises } = program.days[day];
    const label = WEEKDAYS[day - 1];
    if (!title) problems.push(`Dă un nume antrenamentului de ${label}.`);
    if (exercises.length === 0) problems.push(`Adaugă un exercițiu pentru ${label}.`);
    if (exercises.some((e) => !e.name)) problems.push(`Un exercițiu de ${label} nu are nume.`);
    if (exercises.some((e) => e.video && !isSafeLink(e.video)))
      problems.push(`Linkul video de ${label} trebuie să înceapă cu https://`);
  }
  return problems;
}

/** Built-in programs, with the trainer's edits and additions on top. */
export function mergePrograms(builtIn, custom, removedIds = []) {
  const edited = new Map(custom.map((p) => [p.id, p]));
  const known = new Set(builtIn.map((p) => p.id));
  return [
    ...builtIn.map((p) => edited.get(p.id) ?? p),
    ...custom.filter((p) => !known.has(p.id)),
  ].filter((p) => !removedIds.includes(p.id));
}

// ---------- state ----------

export function createState(today) {
  return {
    name: "",
    reminderTime: "18:00",
    notifications: false,
    sound: true,
    active: null, // { programId, run, startDate, finishedOn }
    completions: [], // { run, programId, plannedDate, doneOn, minutes, points, feeling }
    breathing: [],
    settledThrough: addDays(today, -1),
    streak: 0,
    reserves: 1,
    savedDays: [],
    missedDays: [],
    stats: { workouts: 0, minutes: 0, bestStreak: 0, fullWeeks: 0, comebacks: 0, programs: 0 },
    points: 0,
    badges: [],
    notice: null, // { type: "missed" | "saved", days, lostStreak }
    customPrograms: [],
    removedPrograms: [],
    trainerName: null,
    meals: null,
    rewards: null,
    shopping: [],
    lastReminder: null,
  };
}

export function deserializeState(json, today) {
  const fresh = createState(today);
  try {
    const saved = JSON.parse(json);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return fresh;
    const merged = { ...fresh, ...saved, stats: { ...fresh.stats, ...saved.stats } };
    for (const key of Object.keys(fresh)) {
      if (Array.isArray(fresh[key]) && !Array.isArray(merged[key])) merged[key] = fresh[key];
    }
    return merged;
  } catch {
    return fresh;
  }
}

export function startProgram(state, program, today) {
  const run = `${program.id}@${today}#${state.completions.length}`;
  return { ...state, active: { programId: program.id, run, startDate: today, finishedOn: null }, notice: null };
}

export function sessionsDone(state) {
  return state.active ? state.completions.filter((c) => c.run === state.active.run).length : 0;
}

const isRunning = (state, program) => Boolean(state.active && program && !state.active.finishedOn);
const isDoneFor = (state, date) =>
  state.completions.some((c) => c.run === state.active?.run && c.plannedDate === date);
const movedOn = (state, date) => state.completions.some((c) => c.doneOn === date);

/**
 * Close every day before today. A skipped training day uses a reserve if there
 * is one; otherwise the streak ends. Rest days never cost anything.
 */
export function settle(state, program, today) {
  const yesterday = addDays(today, -1);
  if (state.settledThrough >= yesterday) return state;
  const next = { ...state, savedDays: [...state.savedDays], missedDays: [...state.missedDays] };
  const saved = [];
  const missed = [];
  let lostStreak = 0;
  if (isRunning(state, program)) {
    for (let date = addDays(state.settledThrough, 1); date <= yesterday; date = addDays(date, 1)) {
      if (date < state.active.startDate || !program.days[weekdayOf(date)] || movedOn(state, date)) continue;
      if (next.streak > 0 && next.reserves > 0) {
        next.reserves -= 1;
        saved.push(date);
      } else {
        lostStreak = Math.max(lostStreak, next.streak);
        next.streak = 0;
        missed.push(date);
      }
    }
  }
  next.savedDays.push(...saved);
  next.missedDays.push(...missed);
  next.settledThrough = yesterday;
  if (missed.length > 0) next.notice = { type: "missed", days: missed.length, lostStreak };
  else if (saved.length > 0) next.notice = { type: "saved", days: saved.length, lostStreak: 0 };
  return next;
}

/** Monday to Sunday of the current week, each with what the path should show. */
export function describeWeek(state, program, today) {
  return weekDates(today).map((date) => {
    const weekday = weekdayOf(date);
    const workout = program.days[weekday] ?? null;
    let status = "rest";
    if (isDoneFor(state, date)) status = "done";
    else if (!workout) status = "rest";
    else if (!isRunning(state, program) || date < state.active.startDate) status = "before";
    else if (date === today) status = "today";
    else if (date > today) status = "planned";
    else status = state.savedDays.includes(date) ? "saved" : "missed";
    return { date, weekday, workout, status, isToday: date === today };
  });
}

export function nextTraining(state, program, today) {
  if (!isRunning(state, program)) return null;
  for (let i = 0; i < 8; i += 1) {
    const date = addDays(today, i);
    if (program.days[weekdayOf(date)] && !isDoneFor(state, date)) return date;
  }
  return null;
}

export function earnedBadges(stats) {
  return BADGES.filter((b) => stats[b.stat] >= b.goal).map((b) => b.id);
}

/** Record a finished workout. Doing the same planned day twice changes nothing. */
export function completeWorkout(state, program, { plannedDate, today, minutes }) {
  if (!isRunning(state, program) || isDoneFor(state, plannedDate)) return { state, result: null };

  const firstToday = !movedOn(state, today);
  const streak = firstToday ? state.streak + 1 : state.streak;
  const streakBonus = firstToday ? 5 * Math.min(streak, 10) : 0;
  const points = WORKOUT_POINTS + streakBonus;
  const gotReserve = firstToday && streak % RESERVE_EVERY === 0 && state.reserves < MAX_RESERVES;
  const isComeback = firstToday && state.streak === 0 && state.missedDays.length > 0;

  const completions = [
    ...state.completions,
    { run: state.active.run, programId: program.id, plannedDate, doneOn: today, minutes, points, feeling: null },
  ];
  const next = { ...state, completions, streak, points: state.points + points, notice: null };
  next.reserves += gotReserve ? 1 : 0;

  const week = weekDates(plannedDate).filter((d) => program.days[weekdayOf(d)]);
  const fullWeek = week.every((d) => isDoneFor(next, d));
  const finished = sessionsDone(next) >= totalSessions(program);
  if (finished) next.active = { ...state.active, finishedOn: today };

  const { stats } = state;
  next.stats = {
    workouts: stats.workouts + 1,
    minutes: stats.minutes + minutes,
    bestStreak: Math.max(stats.bestStreak, streak),
    fullWeeks: stats.fullWeeks + (fullWeek ? 1 : 0),
    comebacks: stats.comebacks + (isComeback ? 1 : 0),
    programs: stats.programs + (finished ? 1 : 0),
  };
  const newBadges = earnedBadges(next.stats).filter((id) => !state.badges.includes(id));
  next.badges = [...state.badges, ...newBadges];

  return { state: next, result: { points, streakBonus, streak, gotReserve, fullWeek, finished, newBadges, minutes } };
}

export function setFeeling(state, feeling) {
  const completions = state.completions.map((c, i) => (i === state.completions.length - 1 ? { ...c, feeling } : c));
  return { ...state, completions };
}

/** Optional breathing on a rest day: a few points, no effect on the streak. */
export function completeBreathing(state, today) {
  if (state.breathing.includes(today)) return state;
  return { ...state, breathing: [...state.breathing, today], points: state.points + BREATHING_POINTS };
}

/** Minutes moved in each of the last `weeks` calendar weeks, oldest first. */
export function weeklyMinutes(state, today, weeks = 6) {
  return Array.from({ length: weeks }, (_, i) => {
    const dates = weekDates(addDays(today, -7 * (weeks - 1 - i)));
    const minutes = state.completions
      .filter((c) => c.doneOn >= dates[0] && c.doneOn <= dates[6])
      .reduce((sum, c) => sum + c.minutes, 0);
    return { start: dates[0], minutes };
  });
}

/** The last `count` days up to today, for the streak dial. */
export function recentDays(state, today, count = 30) {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i - count + 1);
    const minutes = state.completions.filter((c) => c.doneOn === date).reduce((sum, c) => sum + c.minutes, 0);
    const status = movedOn(state, date) ? "done"
      : state.savedDays.includes(date) ? "saved"
      : state.missedDays.includes(date) ? "missed" : "rest";
    return { date, minutes, status };
  });
}

// ---------- reminders ----------

/** What to say right now, or null. `time` is "HH:MM". */
export function reminderFor(state, program, today, time) {
  if (!isRunning(state, program) || movedOn(state, today)) return null;
  const workout = program.days[weekdayOf(today)];
  if (!workout || today < state.active.startDate || time < state.reminderTime) return null;
  const minutes = countLabel(workoutMinutes(workout), "minut", "minute");
  if (state.missedDays.includes(addDays(today, -1)))
    return { title: "Ieri ai sărit. Azi reiei.", body: `${workout.title}, ${minutes}. O serie nouă începe cu un antrenament.` };
  if (state.streak > 0)
    return { title: `Seria ta de ${state.streak} te așteaptă`, body: `${workout.title}, ${minutes}. Ai timp până la miezul nopții.` };
  return { title: "E zi de antrenament", body: `${workout.title}, ${minutes}.` };
}

const icsEscape = (value) => value.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");

/** Calendar lines may hold 75 bytes; longer ones continue after a space. */
function icsFold(line) {
  const encoder = new TextEncoder();
  const parts = [];
  let current = "";
  for (const char of line) {
    if (encoder.encode(current + char).length > 73) {
      parts.push(current);
      current = "";
    }
    current += char;
  }
  return [...parts, current].join("\r\n ");
}

/** A calendar file that repeats on training days, with an alert at the chosen hour. */
export function buildCalendar(state, program, today, stamp) {
  const first = nextTraining(state, program, today);
  if (!first) return null;
  const minutes = Math.max(...trainingWeekdays(program).map((d) => workoutMinutes(program.days[d])));
  const start = `${first.replaceAll("-", "")}T${state.reminderTime.replace(":", "")}00`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Zi de zi//RO",
    "BEGIN:VEVENT",
    `UID:${encodeURIComponent(state.active.run)}@zi-de-zi`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DURATION:PT${minutes}M`,
    `RRULE:FREQ=WEEKLY;BYDAY=${trainingWeekdays(program).map((d) => ICS_DAYS[d - 1]).join(",")};COUNT=${totalSessions(program) - sessionsDone(state)}`,
    `SUMMARY:${icsEscape(`Antrenament: ${program.name}`)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsEscape(`E timpul pentru ${program.name}`)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].map(icsFold).join("\r\n");
}

// ---------- meals ----------

export function shoppingList(meals) {
  const seen = new Map();
  for (const day of Object.values(meals.days)) {
    for (const meal of day) {
      for (const item of meal.ingredients) {
        const key = item.trim().toLocaleLowerCase("ro");
        if (key && !seen.has(key)) seen.set(key, item.trim());
      }
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "ro"));
}

// ---------- sample history, for showing the app to someone ----------

/** Lives a few weeks day by day through the real rules. `skipLast` leaves the last training day undone. */
export function buildDemoState(program, today, { skipLast = false } = {}) {
  const begin = addDays(today, -23);
  let state = { ...startProgram(createState(begin), program, begin), name: "Maria" };
  const training = [];
  for (let d = begin; d < today; d = addDays(d, 1)) if (program.days[weekdayOf(d)]) training.push(d);
  const skipped = new Set([training[3]]);
  if (skipLast) skipped.add(training.at(-1));
  for (const date of training) {
    state = settle(state, program, date);
    if (skipped.has(date)) continue;
    const minutes = workoutMinutes(program.days[weekdayOf(date)]);
    state = completeWorkout(state, program, { plannedDate: date, today: date, minutes }).state;
  }
  if (skipLast) state = { ...state, reserves: 0 };
  return { ...state, notice: null };
}
