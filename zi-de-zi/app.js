// Zi de zi — screens and interactions. The rules live in logic.js, the figure in figure.js.
import {
  STORAGE_KEY, READY_SECONDS, REST_SECONDS, BREATHING_POINTS, MAX_RESERVES, WEEKDAYS, WEEKDAYS_SHORT, BADGES, PHOTOS, FILMS,
  toDateKey, fromDateKey, addDays, weekdayOf, countLabel, escapeHtml as h, trainingWeekdays, totalSessions, programLength,
  workoutMinutes, workoutSteps, exerciseSeconds, repetitionAt, sideChangeAt, normalizeProgram, validateProgram, isSafeLink, musicLink, mergePrograms, createState, deserializeState,
  startProgram, sessionsDone, settle, describeWeek, nextTraining, completeWorkout, setFeeling, completeBreathing,
  weeklyMinutes, recentDays, reminderFor, buildCalendar, shoppingList, buildDemoState,
} from "./logic.js";
import { MOVES, figureSvg, animateFigure } from "./figure.js";
import { dial, steps, ruler, ticks } from "./charts.js";

const view = document.getElementById("view");
const tabs = document.getElementById("tabs");
const sheet = document.getElementById("sheet");
const toastBox = document.getElementById("toast");
const demo = new URLSearchParams(location.search).get("demo"); // "" or "sarit": sample history, never saved

let content;
let state;
const ui = { player: null, result: null, draft: null, problems: [], mealDay: null, day: null, month: null, openDay: null };

const now = () => new Date();
const today = () => toDateKey(now());
const clock = () => now().toTimeString().slice(0, 5);
const minutesLabel = (n) => countLabel(n, "minut", "minute");
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const programs = () => mergePrograms(content.programs, state.customPrograms, state.removedPrograms);
const programById = (id) => programs().find((p) => p.id === id);
const activeProgram = () => (state.active ? programById(state.active.programId) : undefined);
const trainer = () => state.trainerName || content.trainerName;
const meals = () => state.meals ?? content.meals;
const rewards = () => state.rewards ?? content.rewards;
const daysLabel = (program) => trainingWeekdays(program).map((d) => WEEKDAYS_SHORT[d - 1]).join(", ");

function save() {
  if (demo !== null) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast("Telefonul nu mai are loc pentru salvare. Eliberează spațiu și încearcă din nou.");
  }
}
function update(next) {
  state = next;
  save();
}

// ---------- small pieces ----------

const ICONS = {
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2.500 1.500-4 2.500-5 .3 1.800 1 2.600 2 3C10 8.500 10.500 5.500 12 3Z"/>',
  points: '<circle cx="12" cy="12" r="8"/><path d="m8.500 12 2.500 2.500 4.500-5"/>',
  reserve: '<path d="M12 3.500 5 6v5.500c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6l-7-2.500Z"/><path d="M10 9.500v5M14 9.500v5"/>',
  today: '<rect x="4" y="5" width="16" height="15" rx="4"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  programs: '<rect x="4" y="4" width="16" height="6" rx="3"/><rect x="4" y="14" width="16" height="6" rx="3"/>',
  meals: '<path d="M4 11h16a8 8 0 0 1-5 7.500V20H9v-1.500A8 8 0 0 1 4 11Z"/><path d="M9 7c0-1.500 1.500-1.500 1.500-3M14 7c0-1.500 1.500-1.500 1.500-3"/>',
  progress: '<path d="M5 20v-6M12 20V9M19 20V4"/>',
  settings: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/>',
  back: '<path d="m14.500 5-7 7 7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  play: '<path d="M8 5.500v13l10.500-6.500L8 5.500Z"/>',
  again: '<path d="M8 5 4 9l4 4M4 9h10.5a5 5 0 0 1 0 10H8"/>',
  music: '<path d="M9 17.500V5.500l10-2v12"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>',
  sound: '<path d="M4 9.5v5h3.500L12 18.500v-13L7.500 9.500H4Z"/><path d="M15.500 9.500a3.500 3.500 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
  mute: '<path d="M4 9.5v5h3.500L12 18.500v-13L7.500 9.500H4Z"/><path d="m16 9.500 5 5M21 9.500l-5 5"/>',
  flag: '<path d="M6 21V4M6 5h11l-2.500 3.500L17 12H6"/>',
  up: '<path d="m6 14.500 6-6 6 6"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const button = (label, action, { kind = "", data = "", iconName } = {}) =>
  `<button type="button" class="button ${kind}" data-action="${action}" ${data}>${iconName ? icon(iconName) : ""}${label}</button>`;
const photo = (name) => `<img class="photo" src="photos/${name}.webp" alt="" />`;
const photoOf = (program) => (PHOTOS.includes(program.photo) ? program.photo : PHOTOS[0]);
const topbar = (title, back) => `<header class="topbar">
    <a class="icon-button" href="#${back}" aria-label="Înapoi">${icon("back")}</a><h1>${title}</h1></header>`;

function toast(message) {
  toastBox.textContent = message;
  toastBox.classList.add("is-visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => toastBox.classList.remove("is-visible"), 3200);
}

function openSheet(html) {
  sheet.innerHTML = `<div class="sheet__body">${html}</div>`;
  if (!sheet.open) sheet.showModal();
  animateFigure(sheet.querySelector(".figure"));
}
function confirmSheet({ title, body, yes, no = "Renunță", onYes, danger = false }) {
  openSheet(`<h2>${title}</h2><p>${body}</p>
    ${button(yes, "confirm", { kind: danger ? "button--danger" : "" })}${button(no, "close-sheet", { kind: "button--quiet" })}`);
  confirmSheet.onYes = onYes;
}

// ---------- first visit ----------

function welcomeView() {
  return `<section class="welcome">${photo("start")}
    <div class="welcome__body"><h1>Mișcare, zi de zi</h1>
    <p>Alegi un program de la ${h(trainer())}, iar aplicația îți spune ce ai de făcut în fiecare zi.</p>
    <form data-form="welcome">
      <label class="field"><span>Cum te cheamă?</span>
        <input name="name" autocomplete="given-name" maxlength="30" required /></label>
      <button class="button button--orange">Alege un program</button>
    </form>
    <a class="text-link" href="#studio">Sunt antrenor</a></div>
  </section>`;
}

// ---------- today ----------

const DAY_LABEL = {
  done: "terminat", planned: "planificat", today: "de făcut azi", rest: "odihnă", before: "înainte de start", missed: "sărit", saved: "sărit, serie salvată",
};

const weekStrip = (week, selected) => `<div class="strip" role="group" aria-label="Săptămâna ta">${week.map((d) =>
  `<button type="button" class="strip__day strip__day--${d.status}" data-action="show-day" data-date="${d.date}" aria-pressed="${d.date === selected}"
    aria-label="${WEEKDAYS[d.weekday - 1]}, ${DAY_LABEL[d.status]}"><span>${WEEKDAYS_SHORT[d.weekday - 1]}</span><b>${Number(d.date.slice(8))}</b><i></i></button>`).join("")}</div>`;

/** The big picture for the chosen day: what it is and the one thing to do. */
function dayHero(day, program) {
  const name = day.isToday ? `Azi, ${WEEKDAYS[day.weekday - 1]}` : capital(WEEKDAYS[day.weekday - 1]);
  const next = nextTraining(state, program, today());
  if (!day.workout) {
    const breathe = day.isToday && !state.breathing.includes(today());
    const line = day.isToday && next ? `Corpul se reface. Următorul antrenament: ${WEEKDAYS[weekdayOf(next) - 1]}.` : "Zi liberă. Seria ta rămâne.";
    return `<section class="hero hero--rest">${photo("odihna")}<div class="hero__text"><p>${name}</p><h2>Odihnă</h2><p>${line}</p>
      ${breathe ? button("Respiră un minut", "start-breathing", { kind: "button--white" }) : ""}</div></section>`;
  }
  const facts = `${minutesLabel(workoutMinutes(day.workout))}, ${countLabel(day.workout.exercises.length, "exercițiu", "exerciții")}`;
  const line = {
    done: day.isToday && next ? `Gata pe azi. Ne vedem ${WEEKDAYS[weekdayOf(next) - 1]}.` : "Terminat",
    missed: "Sărit. Îl poți recupera azi.", saved: "Sărit, dar seria a rămas. Îl poți recupera azi.", before: "Înainte de start",
  }[day.status] ?? facts;
  const main = day.status === "today" ? "Începe" : ["missed", "saved"].includes(day.status) ? "Recuperează" : "";
  return `<section class="hero">${photo(photoOf(program))}<div class="hero__text"><p>${name}</p><h2>${h(day.workout.title)}</h2><p>${line}</p>
    <div class="hero__actions">${main ? button(main, "start-workout", { data: `data-date="${day.date}"` }) : ""}
    ${button("Vezi exercițiile", "preview", { kind: "button--clear", data: `data-date="${day.date}"` })}</div></div></section>`;
}

const nextReward = () => rewards().filter((r) => r.points > state.points).sort((a, b) => a.points - b.points)[0];
const streakDial = () => dial(recentDays(state, today()), { value: state.streak, label: "Serie" });

function statPanels() {
  const reward = nextReward();
  return `<section class="grid">
    <button type="button" class="panel panel--tall" data-action="explain-streak"><h2>Ultimele 30 de zile</h2>${streakDial()}</button>
    <a class="panel panel--ruler" href="#progres"><h2>Puncte</h2><p class="number">${state.points}</p>
      <p class="panel__note">${reward ? `Încă ${reward.points - state.points} până la recompensă` : "Toate recompensele câștigate"}</p>${ruler(reward ? state.points / reward.points : 1)}</a>
    <button type="button" class="panel" data-action="explain-reserve"><h2>Rezerve</h2><p class="number">${state.reserves}</p>
      <span class="slots" aria-hidden="true">${Array.from({ length: MAX_RESERVES }, (_, i) => `<i class="${i < state.reserves ? "is-on" : ""}"></i>`).join("")}</span></button>
  </section>`;
}

function todayView() {
  const program = activeProgram();
  const head = `<header class="page-head"><h1>Bună, ${h(state.name)}</h1><button type="button" class="chip-streak" data-action="explain-streak" aria-label="Serie de ${state.streak}">${icon("flame")}<b>${state.streak}</b></button></header>`;
  if (!program) return `${head}<p class="lead">Alege un program și îți așezăm antrenamentele pe zile.</p>${programCards()}`;
  const done = sessionsDone(state);
  const total = totalSessions(program);
  if (state.active.finishedOn) {
    return `${head}<section class="hero">${photo(photoOf(program))}<div class="hero__text"><p>Program terminat</p><h2>${h(program.name)}</h2>
      <p>${countLabel(total, "antrenament", "antrenamente")} până la capăt. Seria te așteaptă.</p><a class="button" href="#programe">Alege următorul program</a></div></section>${statPanels()}`;
  }
  const week = describeWeek(state, program, today());
  const day = week.find((d) => d.date === ui.day) ?? week.find((d) => d.isToday);
  return `${head}${weekStrip(week, day.date)}${dayHero(day, program)}${statPanels()}
    <a class="panel panel--wide" href="#program/${encodeURIComponent(program.id)}"><h2>${h(program.name)}</h2><p class="panel__side">${done} din ${total}</p>${ticks(done, total)}</a>`;
}

const roundsLabel = (workout) => (workout.rounds > 1 ? `, ${workout.rounds} ture` : "");
const amount = (e) => (e.seconds ? `${e.seconds} s` : `${e.reps} repetări`);
/** Each row opens its demonstration. `date` is set when the list itself is in a sheet, so there is a way back. */
const exerciseList = (program, day, date = "") => `<ul class="exercises">${program.days[day].exercises.map((e, i) =>
  `<li><button type="button" data-action="show-exercise" data-program="${h(program.id)}" data-day="${day}" data-index="${i}" data-date="${date}">${MOVES[e.move] ? figureSvg(e.move) : '<span class="exercises__blank"></span>'}<span>${h(e.name)}</span><span class="exercises__amount">${amount(e)}</span>${icon("play")}</button></li>`).join("")}</ul>`;

const videoLink = (link) => `<a class="text-link" href="${h(link)}" target="_blank" rel="noopener noreferrer">Vezi video</a>`;

function openExercise({ program, day, index, date }) {
  const e = programById(program)?.days[day]?.exercises[index];
  if (!e) return;
  openSheet(`${MOVES[e.move] ? `<div class="demo">${figureSvg(e.move)}</div>` : ""}<p class="sheet__kicker">${amount(e)}</p><h2>${h(e.name)}</h2><p>${h(e.cue)}</p>
    ${e.video && isSafeLink(e.video) ? videoLink(e.video) : ""}
    ${date ? button("Înapoi la listă", "preview", { data: `data-date="${date}"` }) : button("Închide", "close-sheet")}`);
}

/** The trainer's own video wins over the film that comes with the program. */
function programVideo(program) {
  if (program.video && isSafeLink(program.video)) {
    const isFile = /\.(mp4|m4v|mov|webm)$/i.test(new URL(program.video).pathname);
    return { src: program.video, isFile };
  }
  return FILMS.includes(program.film) ? { src: `videos/${program.film}.mp4`, poster: `videos/${program.film}.webp`, isFile: true } : null;
}

function videoButton(program) {
  const video = programVideo(program);
  if (!video) return "";
  const label = `${icon("play")}Vezi videoul`;
  return video.isFile ? `<button type="button" class="hero__video" data-action="play-film" data-id="${h(program.id)}">${label}</button>`
    : `<a class="hero__video" href="${h(video.src)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function openFilm(id) {
  const program = programById(id);
  const { src, poster } = programVideo(program);
  openSheet(`<video class="film" src="${h(src)}" ${poster ? `poster="${poster}"` : ""} controls playsinline autoplay muted aria-label="Video: ${h(program.name)}"></video>
    <p class="film__error" role="alert" hidden>Videoul nu s-a încărcat. Verifică internetul și încearcă din nou.</p>${button("Închide", "close-sheet", { kind: "button--quiet", data: "autofocus" })}`);
  const video = sheet.querySelector("video");
  video.addEventListener("error", () => { video.hidden = true; video.nextElementSibling.hidden = false; });
}

function openPreview(date) {
  const program = activeProgram();
  const day = describeWeek(state, program, today()).find((d) => d.date === date);
  if (!day?.workout) return;
  const canStart = ["today", "missed", "saved"].includes(day.status);
  openSheet(`<p class="sheet__kicker">${capital(WEEKDAYS[day.weekday - 1])}, ${minutesLabel(workoutMinutes(day.workout))}${roundsLabel(day.workout)}</p><h2>${h(day.workout.title)}</h2>
    ${exerciseList(program, day.weekday, date)}
    ${canStart ? button(day.status === "today" ? "Începe" : "Recuperează acum", "start-workout", { data: `data-date="${date}" autofocus` }) : ""}
    ${button("Închide", "close-sheet", { kind: "button--quiet" })}`);
}

// ---------- programs ----------

function programCards() {
  return `<ul class="programs">${programs().map((p) => {
    const longest = Math.max(...trainingWeekdays(p).map((d) => workoutMinutes(p.days[d])));
    const isActive = state.active?.programId === p.id && !state.active.finishedOn;
    return `<li><a class="hero hero--card ${p.name.length > 24 ? "hero--long" : ""}" href="#program/${encodeURIComponent(p.id)}">${photo(photoOf(p))}${programVideo(p) ? `<span class="tag tag--video">${icon("play")}Video</span>` : ""}
      <span class="hero__text">${isActive ? '<em class="tag">Programul tău</em>' : ""}<strong>${h(p.name)}</strong>
      <span>${programLength(p)}. Până la ${minutesLabel(longest)} pe zi.</span></span></a></li>`;
  }).join("")}</ul>`;
}

function programsView() {
  return `<h1>Programe</h1><p class="lead">Pregătite de ${h(trainer())}.</p>${programCards()}
    <label class="button button--quiet file-button">Adaugă un program primit<input type="file" accept=".json,application/json" data-import /></label>`;
}

function programView(id) {
  const p = programById(id);
  if (!p) return `${topbar("Program", "programe")}<p>Programul nu mai există. Alege altul din listă.</p>`;
  const isActive = state.active?.programId === id && !state.active.finishedOn;
  return `<section class="hero hero--program">${photo(photoOf(p))}<a class="icon-button" href="#programe" aria-label="Înapoi">${icon("back")}</a>${videoButton(p)}
      <div class="hero__text"><h1>${h(p.name)}</h1><p>${h(p.summary)}</p></div></section>
    <dl class="facts"><div><dt>Nivel</dt><dd>${h(p.level)}</dd></div><div><dt>Durată</dt><dd>${programLength(p)}</dd></div>
      <div><dt>Pe săptămână</dt><dd>${countLabel(trainingWeekdays(p).length, "zi", "zile")}</dd></div></dl>
    <div class="folds">${trainingWeekdays(p).map((d) => `<details class="fold"><summary><span>${capital(WEEKDAYS[d - 1])}</span><strong>${h(p.days[d].title)}</strong><span>${workoutMinutes(p.days[d])} min</span></summary>${exerciseList(p, d)}</details>`).join("")}</div>
    <p class="hint">Oprește-te dacă te doare ceva. Dacă ai o problemă de sănătate, întreabă întâi medicul.</p>
    <div class="sticky-action">${isActive ? '<a class="button" href="#azi">Continuă programul</a>' : button("Începe programul", "choose-program", { data: `data-id="${h(id)}"` })}</div>`;
}

function chooseProgram(id) {
  const program = programById(id);
  const begin = () => {
    update(startProgram(state, program, today()));
    ui.afterPage = () => openReminderSheet(true);
    go("azi");
  };
  if (state.active && !state.active.finishedOn && activeProgram()) {
    confirmSheet({ title: "Schimbi programul?", body: `${h(activeProgram().name)} se oprește aici. Seria și punctele rămân.`, yes: "Schimbă programul", onYes: begin });
  } else begin();
}

// ---------- reminders ----------

function openReminderSheet(isStart = false) {
  openSheet(`<h2>${isStart ? "Când vrei să te antrenezi?" : "Ora de antrenament"}</h2>
    <p>Pune antrenamentele în calendarul telefonului și primești o alertă în fiecare zi de program.</p>
    <label class="field"><span>Ora</span><input type="time" id="reminder-time" value="${h(state.reminderTime)}" required /></label>
    ${button("Pune în calendar", "add-calendar")}${button(isStart ? "Mai târziu" : "Salvează doar ora", "save-time", { kind: "button--quiet" })}`);
}

function readTime() {
  const value = document.getElementById("reminder-time")?.value;
  if (/^\d\d:\d\d$/.test(value ?? "")) update({ ...state, reminderTime: value });
}

async function shareFile(name, type, data) {
  const file = new File([data], name, { type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

async function toggleNotifications() {
  if (state.notifications) return update({ ...state, notifications: false });
  if (!("Notification" in window)) return toast("Pune întâi aplicația pe ecranul principal, apoi încearcă din nou.");
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return toast("Notificările sunt blocate. Le poți permite din setările telefonului.");
  update({ ...state, notifications: true });
}

async function checkReminder() {
  if (!state.notifications || demo !== null || state.lastReminder === today()) return;
  const message = reminderFor(state, activeProgram(), today(), clock());
  if (!message || Notification.permission !== "granted") return;
  update({ ...state, lastReminder: today() });
  const worker = await navigator.serviceWorker?.getRegistration();
  const options = { body: message.body, icon: "icon-192.png", tag: "zi-de-zi" };
  if (worker) worker.showNotification(message.title, options);
  else new Notification(message.title, options);
}

function showNotice() {
  const { notice } = state;
  if (!notice || sheet.open) return;
  const isToday = nextTraining(state, activeProgram(), today()) === today();
  const act = isToday ? button("Începe antrenamentul de azi", "start-workout", { data: `data-date="${today()}"` }) : "";
  if (notice.type === "saved") {
    openSheet(`<div class="sheet__icon">${icon("reserve")}</div><h2>Seria ta de ${state.streak} e salvată</h2>
      <p>Ai sărit ${countLabel(notice.days, "antrenament", "antrenamente")}, dar ai avut o rezervă. ${state.reserves ? "" : "Primești alta la fiecare serie de 7."}</p>
      ${act}${button("Am înțeles", "dismiss-notice", { kind: isToday ? "button--quiet" : "" })}`);
  } else {
    openSheet(`<div class="sheet__icon sheet__icon--missed">${icon("flame")}</div><h2>${notice.lostStreak ? `Seria de ${notice.lostStreak} s-a oprit` : "Salteaua te așteaptă"}</h2>
      <p>Ai sărit ${countLabel(notice.days, "antrenament", "antrenamente")}. Se întâmplă. ${notice.lostStreak ? "Punctele și insignele rămân ale tale, iar o" : "O"} serie nouă începe cu un singur antrenament.</p>
      ${act}${button(isToday ? "Mai târziu" : "Am înțeles", "dismiss-notice", { kind: isToday ? "button--quiet" : "" })}`);
  }
}

// ---------- workout player ----------

// Runs by itself from start to finish: get ready, exercise, rest, next exercise. Nobody has to touch the phone.
let ticker;
let wakeLock;
let audio;

/** Phones allow sound only if it is first asked for inside a tap. */
function wakeSound() {
  try {
    // "ambient" lets the beeps play over Spotify instead of stopping it.
    if (navigator.audioSession) navigator.audioSession.type = "ambient";
    audio ??= new AudioContext();
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch { /* sound is a bonus */ }
}

function tone(frequency, { length = 0.14, delay = 0 } = {}) {
  if (!state.sound) return;
  wakeSound();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.5, start + 0.01);
  gain.gain.setValueAtTime(0.5, start + length);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length + 0.08);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length + 0.1);
}

const SOUNDS = {
  near: () => tone(740),
  go: () => { tone(1175, { length: 0.5 }); navigator.vibrate?.(200); },
  rest: () => { tone(494, { length: 0.5 }); navigator.vibrate?.(120); },
  sides: () => { tone(880); tone(880, { delay: 0.25 }); navigator.vibrate?.([80, 80, 80]); },
  finish: () => { tone(784, { length: 0.16 }); tone(988, { length: 0.16, delay: 0.2 }); tone(1319, { length: 0.6, delay: 0.4 }); navigator.vibrate?.(300); },
};

const keepAwake = () => navigator.wakeLock?.request("screen").then((lock) => { wakeLock = lock; }).catch(() => {});

function startPlayer(player) {
  sheet.close();
  wakeSound();
  ui.player = { index: 0, paused: false, startedAt: Date.now(), startedOn: today(), ...player };
  keepAwake();
  beginPhase("ready");
  go("antrenament");
}

function startWorkout(date) {
  update(settle(state, activeProgram(), today()));
  const workout = activeProgram()?.days[weekdayOf(date)];
  if (workout) startPlayer({ kind: "workout", date, title: workout.title, exercises: workoutSteps(workout) });
}

function beginPhase(phase) {
  const player = ui.player;
  player.phase = phase;
  player.paused = false;
  player.total = { ready: READY_SECONDS, rest: REST_SECONDS }[phase] ?? exerciseSeconds(player.exercises[player.index]);
  player.endAt = Date.now() + player.total * 1000;
  player.beeped = 4; // the last three seconds are counted out loud
  player.switched = false;
  clearInterval(ticker);
  ticker = setInterval(tick, 100);
}

/** The exercise on screen: the current one, or the one coming up. */
const shownExercise = () => ui.player.exercises[ui.player.index + (ui.player.phase === "rest" ? 1 : 0)];
const secondsLeft = () => (ui.player.paused ? ui.player.left : Math.max(0, (ui.player.endAt - Date.now()) / 1000));
const secondsIn = () => ui.player.total - secondsLeft();
const timeLabel = (s) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

function paceLabel() {
  const { phase, switched } = ui.player;
  const exercise = shownExercise();
  if (phase === "ready" && state.sound) return "Scoate telefonul de pe silențios";
  if (phase !== "work") return "";
  return [exercise.reps && `${repetitionAt(exercise, secondsIn())} din ${countLabel(exercise.reps, "repetare", "repetări")}`, switched && "cealaltă parte"].filter(Boolean).join(", ");
}

function tick() {
  const { player } = ui;
  if (!player) return clearInterval(ticker);
  if (player.paused) return;
  const left = secondsLeft();
  const second = Math.ceil(left);
  if (second > 0 && second < player.beeped) {
    player.beeped = second;
    SOUNDS.near();
  }
  const change = player.phase === "work" ? sideChangeAt(shownExercise()) : null;
  if (change && !player.switched && secondsIn() >= change) {
    player.switched = true;
    SOUNDS.sides();
    view.querySelector(".player__stage")?.classList.add("is-flipped");
  }
  const time = view.querySelector("[data-time]");
  if (time) {
    time.textContent = timeLabel(left);
    time.classList.toggle("is-near", second <= 3);
    view.querySelector("[data-pace]").textContent = paceLabel();
    view.querySelector("[data-ring]").style.setProperty("--done", String(1 - left / player.total));
  }
  if (left <= 0) advance();
}

function advance() {
  const player = ui.player;
  if (!player) return; // a second fast tap after the last exercise
  if (player.phase === "work") {
    if (player.index === player.exercises.length - 1) {
      SOUNDS.finish();
      return finishPlayer();
    }
    SOUNDS.rest();
    beginPhase("rest");
  } else {
    if (player.phase === "rest") player.index += 1;
    SOUNDS.go();
    beginPhase("work");
  }
  render();
}

function stopPlayer() {
  clearInterval(ticker);
  wakeLock?.release().catch(() => {});
  wakeLock = null;
  ui.player = null;
}

function finishPlayer() {
  const { kind, date, exercises, startedAt, startedOn } = ui.player;
  stopPlayer();
  if (kind === "breathing") {
    update(completeBreathing(state, today()));
    toast(`${BREATHING_POINTS} puncte. Odihnă plăcută.`);
    return go("azi");
  }
  // A phone left on the mat should not count as an hour of training.
  const planned = workoutMinutes({ exercises });
  const minutes = Math.max(1, Math.min(Math.round((Date.now() - startedAt) / 60000), planned * 2));
  const program = activeProgram();
  // The workout belongs to the day it began, even if it ends after midnight.
  const { state: next, result } = completeWorkout(state, program, { plannedDate: date, today: startedOn, minutes });
  update(settle(next, activeProgram(), today()));
  ui.result = result;
  go(result ? "gata" : "azi");
}

function playerView() {
  const { player } = ui;
  const { phase, index, exercises, paused, switched } = player;
  const exercise = shownExercise();
  const total = exercises.length;
  const doneSteps = index + (phase === "rest" ? 1 : 0);
  const title = { ready: "Pregătește-te. Începem cu", rest: "Pauză. Urmează" }[phase] ?? `Exercițiul ${index + 1} din ${total}`;
  const skip = { ready: "Începe acum", rest: "Sari peste pauză" }[phase] ?? "Sari peste";
  const music = player.kind === "workout" && `href="${h(musicLink(activeProgram()))}" target="_blank" rel="noopener noreferrer"`;
  return `<section class="player ${phase === "work" ? "" : "player--rest"}">
    <div class="player__stage ${switched ? "is-flipped" : ""}">
      <header><button type="button" class="icon-button" data-action="leave-workout" aria-label="Oprește antrenamentul">${icon("close")}</button>
        <div class="segments" role="img" aria-label="Exercițiul ${index + 1} din ${total}">${Array.from({ length: total }, (_, i) => `<i class="${i < doneSteps ? "is-on" : ""}"></i>`).join("")}</div>
        ${music ? `<a class="icon-button" ${music} aria-label="Muzică în Spotify">${icon("music")}</a>` : ""}
        <button type="button" class="icon-button" data-action="toggle-sound" aria-pressed="${state.sound}" aria-label="Sunet">${icon(state.sound ? "sound" : "mute")}</button></header>
      ${figureSvg(exercise.move) || `<p class="player__nofigure">${h(exercise.name)}</p>`}</div>
    <div class="player__body">
      <p>${title}</p>
      <h1>${h(exercise.name)}</h1>
      ${phase === "ready" && music ? `<a class="text-link" ${music}>Pornește muzica în Spotify</a>` : `<p class="player__cue">${h(exercise.cue)}</p>`}
      ${exercise.video && isSafeLink(exercise.video) ? videoLink(exercise.video) : ""}
      <div class="player__count"><p class="number number--huge" data-time>${timeLabel(secondsLeft())}</p>
        <p class="unit" data-pace>${paceLabel()}</p><div class="scale" data-ring style="--done:${1 - secondsLeft() / player.total}"></div></div>
      <div class="player__actions">${button(skip, "next-step", { kind: "button--grey" })}${button(paused ? "Continuă" : "Pauză", "toggle-pause")}</div></div>
  </section>`;
}

function togglePause() {
  const player = ui.player;
  if (player.paused) {
    player.endAt = Date.now() + player.left * 1000;
    player.paused = false;
  } else {
    player.left = secondsLeft();
    player.paused = true;
  }
  render();
}

function resultView() {
  const r = ui.result;
  const extra = [
    r.fullWeek && "Ai făcut toate antrenamentele din săptămână.",
    r.gotReserve && "Ai primit o rezervă: poți sări o zi fără să pierzi seria.",
    r.finished && "Ai terminat programul.",
  ].filter(Boolean);
  return `<section class="result">
    ${dial(recentDays(state, today()), { value: r.streak, label: "Serie" })}
    <h1>${r.streak === 1 ? "Seria a început" : "Seria continuă"}</h1>
    <p class="lead">Ai strâns ${countLabel(r.points, "punct", "puncte")} în ${minutesLabel(r.minutes)}${r.streakBonus ? `, din care ${r.streakBonus} pentru serie` : ""}.</p>
    ${extra.map((t) => `<p>${t}</p>`).join("")}
    ${r.newBadges.map((id) => `<p class="new-badge">${badgeArt(BADGES.find((b) => b.id === id))}<span>Insignă nouă<strong>${BADGES.find((b) => b.id === id).name}</strong></span></p>`).join("")}
    <fieldset class="feeling"><legend>Cum a fost?</legend>${["Ușor", "Potrivit", "Greu"].map((f) =>
      `<button type="button" class="chip" data-action="feeling" data-value="${f}" aria-pressed="${ui.feeling === f}">${f}</button>`).join("")}</fieldset>
    <a class="button" href="#azi">Gata pe azi</a></section>`;
}

// ---------- meals ----------

const dayPicker = (selected, action) => `<div class="strip strip--letters" role="group" aria-label="Alege ziua">${WEEKDAYS_SHORT.map((d, i) =>
  `<button type="button" class="strip__day" data-action="${action}" data-day="${i + 1}" aria-pressed="${selected === i + 1}" aria-label="${WEEKDAYS[i]}">${d}</button>`).join("")}</div>`;

function mealsView() {
  ui.mealDay ??= weekdayOf(today());
  const list = meals().days[ui.mealDay] ?? [];
  return `<section class="hero hero--meals">${photo("mese")}<div class="hero__text"><h1>Mese</h1><p>${h(meals().note)}</p></div></section>${dayPicker(ui.mealDay, "meal-day")}
    ${list.map((m) => `<details class="meal"><summary><span>${h(m.slot)}</span><strong>${h(m.title)}</strong><span class="meal__time"><b>${m.minutes}</b> min</span></summary>
      <ul>${m.ingredients.map((i) => `<li>${h(i)}</li>`).join("")}</ul></details>`).join("") || "<p>Nicio masă pentru ziua asta.</p>"}
    <a class="button" href="#cumparaturi">Lista de cumpărături</a>`;
}

function shoppingView() {
  const items = shoppingList(meals());
  return `${topbar("Lista de cumpărături", "mese")}<p class="lead">Tot ce ai nevoie pentru mesele din săptămână.</p>
    <ul class="checklist">${items.map((item) => `<li><label><input type="checkbox" data-shop="${h(item)}" ${state.shopping.includes(item) ? "checked" : ""} /><span>${h(item)}</span></label></li>`).join("")}</ul>
    ${button("Golește bifele", "clear-shopping", { kind: "button--quiet" })}`;
}

// ---------- progress ----------

const badgeArt = (badge) => `<span class="badge-art" aria-hidden="true">${ICONS[badge.mark] ? icon(badge.mark) : badge.mark}</span>`;

function monthCalendar() {
  ui.month ??= `${today().slice(0, 7)}-01`;
  const first = ui.month;
  const month = first.slice(0, 7);
  const title = capital(fromDateKey(first).toLocaleDateString("ro-RO", { month: "long", year: "numeric" }));
  const done = new Set(state.completions.map((c) => c.doneOn));
  const cells = Array.from({ length: weekdayOf(first) - 1 }, () => "<span></span>");
  for (let d = first; d.slice(0, 7) === month; d = addDays(d, 1)) {
    const status = done.has(d) ? "done" : state.savedDays.includes(d) ? "saved" : state.missedDays.includes(d) ? "missed" : "";
    const label = { done: "antrenament făcut", saved: "salvat de rezervă", missed: "sărit" }[status];
    cells.push(`<span class="cal__day ${status ? `cal__day--${status}` : ""} ${d === today() ? "is-today" : ""}">${Number(d.slice(8))}${label ? `<span class="sr-only">, ${label}</span>` : ""}</span>`);
  }
  return `<section class="panel cal"><header><button type="button" class="icon-button" data-action="month" data-step="-1" aria-label="Luna trecută">${icon("back")}</button><h2>${title}</h2>
    <button type="button" class="icon-button icon-button--flip" data-action="month" data-step="1" aria-label="Luna următoare" ${month >= today().slice(0, 7) ? "disabled" : ""}>${icon("back")}</button></header>
    <div class="cal__grid">${WEEKDAYS_SHORT.map((d) => `<b aria-hidden="true">${d}</b>`).join("")}${cells.join("")}</div>
    <ul class="legend"><li class="legend--done">Făcut</li><li class="legend--saved">Salvat</li><li class="legend--missed">Sărit</li></ul></section>`;
}

function progressView() {
  const { stats } = state;
  const weeks = weeklyMinutes(state, today());
  const labels = weeks.map((w, i) => (i === weeks.length - 1 ? "Acum" : `${Number(w.start.slice(8))}.${w.start.slice(5, 7)}`));
  const reward = nextReward();
  return `<section class="flood"><header class="page-head"><h1>Progres</h1><a class="icon-button" href="#setari" aria-label="Setări">${icon("settings")}</a></header>
      <p>Săptămâna asta</p><p class="number number--big">${weeks.at(-1).minutes} <small>${weeks.at(-1).minutes === 1 ? "minut" : "minute"}</small></p>${steps(weeks, labels)}</section>
    <section class="grid"><div class="panel panel--tall"><h2>Ultimele 30 de zile</h2>${streakDial()}</div>
      <div class="panel"><h2>Antrenamente</h2><p class="number">${stats.workouts}</p><p class="panel__note">${minutesLabel(stats.minutes)} în total</p></div>
      <div class="panel"><h2>Cea mai lungă serie</h2><p class="number">${stats.bestStreak}</p></div></section>
    ${monthCalendar()}
    <section class="panel"><h2>Recompense de la ${h(trainer())}</h2>
      <p class="number number--big">${state.points} <small>puncte</small></p>
      <ul class="rewards">${rewards().map((r) => { const open = state.points >= r.points; return `<li class="${open ? "is-open" : ""}"><strong>${h(r.title)}</strong>
        <span>${open ? `Câștigată. Arată ecranul acesta la ${h(trainer())}.` : r === reward ? `Încă ${countLabel(r.points - state.points, "punct", "puncte")}` : `La ${countLabel(r.points, "punct", "puncte")}`}</span>${open ? "" : `<div class="scale" style="--done:${state.points / r.points}"></div>`}</li>`; }).join("")}</ul></section>
    <section class="badges-section"><h2>Insigne</h2><ul class="badges">${BADGES.map((b) => { const on = state.badges.includes(b.id); return `<li class="${on ? "is-on" : ""}">${badgeArt(b)}<strong>${b.name}</strong><span>${on ? "Câștigată" : b.hint}</span></li>`; }).join("")}</ul></section>`;
}

function settingsView() {
  return `${topbar("Setări", "progres")}
    <label class="field"><span>Numele tău</span><input data-setting="name" maxlength="30" value="${h(state.name)}" /></label>
    <section class="rows">
      <button type="button" data-action="open-reminder"><span>Ora de antrenament</span><b>${h(state.reminderTime)}</b></button>
      <button type="button" role="switch" aria-checked="${state.notifications}" data-action="toggle-notifications"><span>Notificări când aplicația e deschisă</span><i class="switch"></i></button>
      <button type="button" role="switch" aria-checked="${state.sound}" data-action="toggle-sound"><span>Sunet la antrenament</span><i class="switch"></i></button>
      <a href="#studio"><span>Zona antrenorului</span></a></section>
    <p class="hint">Alertele din calendar vin și când aplicația e închisă. Notificările directe au nevoie de aplicația deschisă în fundal.</p>
    ${button("Șterge tot și ia-o de la capăt", "reset", { kind: "button--quiet button--danger-text" })}`;
}

// ---------- trainer ----------

function studioView() {
  return `${topbar("Zona antrenorului", state.name ? "setari" : "bun-venit")}
    <label class="field"><span>Numele afișat clienților</span><input data-setting="trainerName" maxlength="40" value="${h(trainer())}" /></label>
    <section><h2>Programe</h2><ul class="studio-list">${programs().map((p) => `<li><div><strong>${h(p.name)}</strong><span>${daysLabel(p)}. ${programLength(p)}.</span></div>
      <div class="studio-list__actions"><a class="button button--soft button--small" href="#editor/${encodeURIComponent(p.id)}">Editează</a>${button("Trimite", "send-program", { kind: "button--soft button--small", data: `data-id="${h(p.id)}"` })}</div></li>`).join("")}</ul>
      ${button("Program nou", "new-program")}</section>
    <section><h2>Mese</h2><a class="button button--soft" href="#editor-mese">Editează planul de mese</a></section>
    <section><h2>Recompense</h2><p>Se deblochează când clientul strânge punctele. Un antrenament aduce între 55 și 100.</p>
      <ul class="reward-edit">${rewards().map((r, i) => `<li><label class="field"><span>Recompensa ${i + 1}</span><input data-reward="${i}" data-field="title" maxlength="60" value="${h(r.title)}" /></label>
        <label class="field"><span>Puncte</span><input data-reward="${i}" data-field="points" type="number" inputmode="numeric" min="50" step="50" value="${r.points}" /></label></li>`).join("")}</ul></section>`;
}

const stepper = (path, value, step, label) => `<span class="stepper" role="group" aria-label="${label}">
  <button type="button" data-action="step" data-path="${path}" data-step="${-step}" aria-label="Mai puțin">−</button><b>${value}</b>
  <button type="button" data-action="step" data-path="${path}" data-step="${step}" aria-label="Mai mult">+</button></span>`;

function exerciseEditor(e, day, i) {
  const path = `days.${day}.exercises.${i}`;
  const unit = e.reps ? "reps" : "seconds";
  return `<li class="ex-edit"><div class="ex-edit__head">${figureSvg(e.move)}<input data-bind="${path}.name" value="${h(e.name)}" placeholder="Numele exercițiului" aria-label="Numele exercițiului" maxlength="60" />
      ${i > 0 ? `<button type="button" class="icon-button" data-action="move-exercise" data-day="${day}" data-index="${i}" aria-label="Mută mai sus">${icon("up")}</button>` : ""}
      <button type="button" class="icon-button" data-action="remove-exercise" data-day="${day}" data-index="${i}" aria-label="Șterge exercițiul">${icon("close")}</button></div>
    <div class="ex-edit__amount">${stepper(`${path}.${unit}`, e[unit], e.reps ? 1 : 5, "Cantitate")}
      <span class="toggle" role="group" aria-label="Unitate"><button type="button" data-action="unit" data-day="${day}" data-index="${i}" data-unit="reps" aria-pressed="${unit === "reps"}">repetări</button><button type="button" data-action="unit" data-day="${day}" data-index="${i}" data-unit="seconds" aria-pressed="${unit === "seconds"}">secunde</button></span></div>
    <details ${e.video ? "open" : ""}><summary>Indicație și video</summary>
      <label class="field"><span>Indicație</span><input data-bind="${path}.cue" value="${h(e.cue)}" maxlength="200" /></label>
      <label class="field"><span>Link video</span><input data-bind="${path}.video" type="url" inputmode="url" placeholder="https://" value="${h(e.video)}" /></label></details></li>`;
}

function editorView(id) {
  if (ui.draft?.id !== id) {
    const source = programById(id);
    ui.draft = source ? structuredClone(source) : { id, name: "", summary: "", level: "Începători", photo: PHOTOS[0], weeks: 4, days: {} };
    ui.openDay = trainingWeekdays(ui.draft)[0] ?? null;
    ui.problems = [];
  }
  const d = ui.draft;
  if (ui.problems.length) ui.problems = validateProgram(normalizeProgram(d));
  const day = ui.openDay;
  const workout = d.days[day];
  return `${topbar(programById(id) ? "Editează programul" : "Program nou", "studio")}
    <label class="field"><span>Nume</span><input data-bind="name" maxlength="60" value="${h(d.name)}" /></label>
    <label class="field"><span>Descriere scurtă</span><textarea data-bind="summary" rows="2" maxlength="200">${h(d.summary)}</textarea></label>
    <label class="field"><span>Nivel</span><select data-bind="level">${["Începători", "Mediu", "Avansați", "Toate nivelurile"].map((l) => `<option ${l === d.level ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <fieldset class="photo-pick"><legend>Copertă</legend>${PHOTOS.map((name, i) => `<button type="button" data-action="pick-photo" data-photo="${name}" aria-pressed="${photoOf(d) === name}" aria-label="Coperta ${i + 1}">${photo(name)}</button>`).join("")}</fieldset>
    <label class="field"><span>Link video al programului</span><input data-bind="video" type="url" inputmode="url" placeholder="https://" value="${h(d.video)}" /></label>
    ${d.film ? '<p class="hint">Cât timp e gol, clienții văd videoul animat al programului.</p>' : ""}
    <label class="field"><span>Playlist Spotify</span><input data-bind="music" type="url" inputmode="url" placeholder="https://open.spotify.com/playlist/" value="${h(d.music)}" /></label>
    <div class="field field--row"><span>Săptămâni</span>${stepper("weeks", d.weeks, 1, "Săptămâni")}</div>
    <h2>Zile</h2><p>Atinge o zi ca să îi pui un antrenament. Săptămâna se repetă până la finalul programului.</p>
    <div class="strip strip--letters strip--edit" role="group" aria-label="Zilele săptămânii">${WEEKDAYS_SHORT.map((label, i) => `<button type="button" class="strip__day ${d.days[i + 1] ? "has-workout" : ""}" data-action="edit-day" data-day="${i + 1}" aria-pressed="${day === i + 1}" aria-label="${WEEKDAYS[i]}${d.days[i + 1] ? ", are antrenament" : ""}">${label}</button>`).join("")}</div>
    ${workout ? `<section class="day-edit"><label class="field"><span>Antrenamentul de ${WEEKDAYS[day - 1]}</span><input data-bind="days.${day}.title" maxlength="60" placeholder="De exemplu: Spate mobil" value="${h(workout.title)}" /></label>
      <div class="field field--row"><span>De câte ori se repetă lista</span>${stepper(`days.${day}.rounds`, workout.rounds ?? 1, 1, "Ture")}</div>
      <ul>${workout.exercises.map((e, i) => exerciseEditor(e, day, i)).join("")}</ul>
      <label class="field"><span>Adaugă un exercițiu</span><select data-add="${day}"><option value="">Alege din listă</option><option value="nou">Exercițiu nou, scrii tu numele</option>${Object.entries(MOVES).map(([key, m]) => `<option value="${key}">${m.name}</option>`).join("")}</select></label>
      ${button("Fă din ea zi de odihnă", "remove-day", { kind: "button--quiet", data: `data-day="${day}"` })}</section>` : ""}
    <div id="problems" class="problems" role="alert" tabindex="-1">${ui.problems.map((text) => `<p>${h(text)}</p>`).join("")}</div>
    <div class="sticky-action">${button("Salvează programul", "save-program")}</div>
    ${programById(id) ? button("Șterge programul", "delete-program", { kind: "button--quiet button--danger-text", data: `data-id="${h(id)}"` }) : ""}`;
}

function mealEditorView() {
  ui.mealDay ??= weekdayOf(today());
  const list = meals().days[ui.mealDay] ?? [];
  return `${topbar("Planul de mese", "studio")}
    <label class="field"><span>Mesaj pentru clienți</span><textarea data-meal-note rows="2" maxlength="200">${h(meals().note)}</textarea></label>
    ${dayPicker(ui.mealDay, "meal-day")}
    ${list.map((m, i) => `<fieldset class="meal-edit"><legend>${h(m.slot)}</legend>
      <label class="field"><span>Ce mâncăm</span><input data-meal="${i}" data-field="title" maxlength="80" value="${h(m.title)}" /></label>
      <label class="field"><span>Ingrediente, separate prin virgulă</span><input data-meal="${i}" data-field="ingredients" maxlength="300" value="${h(m.ingredients.join(", "))}" /></label>
      <label class="field"><span>Minute de pregătire</span><input data-meal="${i}" data-field="minutes" type="number" inputmode="numeric" min="1" max="240" value="${m.minutes}" /></label></fieldset>`).join("")}
    <p class="hint">Modificările se salvează singure.</p>`;
}

// Opening a day to look at it should not leave an empty workout behind.
function dropEmptyDays() {
  for (const [day, { title, exercises }] of Object.entries(ui.draft.days)) {
    if (!title.trim() && exercises.length === 0) delete ui.draft.days[day];
  }
}

function saveDraft() {
  dropEmptyDays();
  const clean = normalizeProgram(ui.draft);
  ui.problems = validateProgram(clean);
  if (ui.problems.length) {
    render();
    return document.getElementById("problems").focus();
  }
  storeProgram(clean);
  ui.draft = null;
  toast("Program salvat.");
  go("studio");
}

function storeProgram(program) {
  update({
    ...state,
    customPrograms: [...state.customPrograms.filter((p) => p.id !== program.id), program],
    removedPrograms: state.removedPrograms.filter((id) => id !== program.id),
  });
}

async function importProgram(file) {
  let program;
  try {
    program = normalizeProgram(JSON.parse(await file.text()));
  } catch {
    return toast("Fișierul nu conține un program. Cere-l din nou de la antrenor.");
  }
  if (!program.id || validateProgram(program).length) return toast("Programul din fișier nu e complet. Cere-l din nou de la antrenor.");
  const add = () => {
    storeProgram(program);
    toast("Program adăugat.");
    go(`program/${encodeURIComponent(program.id)}`);
  };
  if (programById(program.id)) confirmSheet({ title: "Ai deja programul acesta", body: `Înlocuiești ${h(programById(program.id).name)} cu varianta primită?`, yes: "Înlocuiește", onYes: add });
  else add();
}

// ---------- routing ----------

const TABS = [["azi", "Azi", "today"], ["programe", "Programe", "programs"], ["mese", "Mese", "meals"], ["progres", "Progres", "progress"]];
const ROUTES = {
  "bun-venit": welcomeView, azi: todayView, programe: programsView, program: programView, mese: mealsView, cumparaturi: shoppingView,
  progres: progressView, setari: settingsView, studio: studioView, editor: editorView, "editor-mese": mealEditorView,
  antrenament: playerView, gata: resultView,
};
const TAB_OF = { program: "programe", cumparaturi: "mese", setari: "progres" };
const NO_TABS = ["bun-venit", "antrenament", "gata", "studio", "editor", "editor-mese"];
const TRAINER_ROUTES = ["studio", "editor", "editor-mese"];

function go(route) {
  if (location.hash === `#${route}`) renderPage();
  else location.hash = route;
}

function currentRoute() {
  const [name, id] = location.hash.slice(1).split("/");
  if (TRAINER_ROUTES.includes(name)) return [name, id && decodeURIComponent(id)];
  if (!state.name) return ["bun-venit"];
  if (name === "antrenament" && !ui.player) return ["azi"];
  if (name === "gata" && !ui.result) return ["azi"];
  if (!ROUTES[name] || name === "bun-venit") return ["azi"];
  return [name, id && decodeURIComponent(id)];
}

function render() {
  const [name, id] = currentRoute();
  const focused = document.activeElement?.closest?.("[data-action]");
  const focusKey = focused && view.contains(focused) ? { ...focused.dataset } : null;
  view.innerHTML = ROUTES[name](id);
  view.dataset.route = name;
  tabs.hidden = NO_TABS.includes(name);
  tabs.innerHTML = TABS.map(([route, label, iconName]) =>
    `<a href="#${route}" ${(TAB_OF[name] ?? name) === route ? 'aria-current="page"' : ""}>${icon(iconName)}<span>${label}</span></a>`).join("");
  const moving = view.querySelector(".player__stage .figure");
  // The workout clock moves the figure, so it stops with the pause and keeps pace with the count.
  animateFigure(moving, () => (ui.player ? secondsIn() : 0));
  if (focusKey) {
    [...view.querySelectorAll("[data-action]")].find((el) => Object.entries(focusKey).every(([k, v]) => el.dataset[k] === v))?.focus({ preventScroll: true });
  }
}

function renderPage() {
  const [name] = currentRoute();
  // Leaving the workout through the phone's back button stops it.
  if (ui.player && name !== "antrenament") stopPlayer();
  if (name !== "gata") ui.result = ui.feeling = null;
  if (name !== "editor") ui.draft = null;
  if (name !== "progres") ui.month = null;
  ui.day = null;
  render();
  window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
  const { afterPage } = ui;
  ui.afterPage = null;
  if (afterPage) afterPage();
  else if (name === "azi") showNotice();
}

// ---------- actions ----------

function setPath(target, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  keys.reduce((o, k) => o[k], target)[last] = value;
}
const getPath = (target, path) => path.split(".").reduce((o, k) => o?.[k], target);

const actions = {
  "close-sheet": () => sheet.close(),
  confirm: () => { sheet.close(); confirmSheet.onYes?.(); },
  "dismiss-notice": () => { update({ ...state, notice: null }); sheet.close(); },
  "explain-streak": () => openSheet(`<div class="sheet__icon">${icon("flame")}</div><h2>Seria ta: ${state.streak}</h2><p>Crește cu unu în fiecare zi în care faci un antrenament. Zilele de odihnă nu o ating. Se oprește doar când sari o zi de program și nu ai rezervă.</p>${button("Am înțeles", "close-sheet")}`),
  "explain-reserve": () => openSheet(`<div class="sheet__icon">${icon("reserve")}</div><h2>${countLabel(state.reserves, "rezervă", "rezerve")}</h2><p>Dacă sari o zi de program, o rezervă îți ține seria. Se folosește singură. Primești una la fiecare serie de 7 și poți păstra cel mult ${MAX_RESERVES}.</p>${button("Am înțeles", "close-sheet")}`),
  "show-day": (d) => { ui.day = d.date; render(); },
  "pick-photo": (d) => { ui.draft.photo = d.photo; render(); },
  preview: (d) => openPreview(d.date),
  "show-exercise": (d) => openExercise(d),
  "play-film": (d) => openFilm(d.id),
  "start-workout": (d) => startWorkout(d.date),
  "start-breathing": () => startPlayer({ kind: "breathing", title: "Respirație", exercises: [{ move: "respiratie", ...MOVES.respiratie, seconds: 60 }] }),
  "leave-workout": () => {
    ui.player.asking = !ui.player.paused; // carries on by itself if the person stays
    if (!ui.player.paused) togglePause();
    confirmSheet({ title: "Oprești antrenamentul?", body: "Exercițiile făcute acum nu se păstrează.", yes: "Oprește", no: "Continuă antrenamentul", onYes: () => { stopPlayer(); go("azi"); } });
  },
  "next-step": () => advance(),
  "toggle-pause": () => togglePause(),
  "toggle-sound": () => {
    update({ ...state, sound: !state.sound });
    SOUNDS.near();
    render();
  },
  feeling: (d) => { ui.feeling = d.value; update(setFeeling(state, d.value)); render(); },
  "choose-program": (d) => chooseProgram(d.id),
  "open-reminder": () => openReminderSheet(),
  "save-time": () => { readTime(); sheet.close(); render(); },
  "add-calendar": async () => {
    readTime();
    const stamp = now().toISOString().replace(/[-:]|\.\d+/g, "");
    const file = activeProgram() && buildCalendar(state, activeProgram(), today(), stamp);
    sheet.close();
    render();
    if (!file) return toast("Alege întâi un program.");
    await shareFile("zi-de-zi.ics", "text/calendar", file);
  },
  "toggle-notifications": async () => { await toggleNotifications(); render(); },
  "meal-day": (d) => { ui.mealDay = Number(d.day); render(); },
  "clear-shopping": () => { update({ ...state, shopping: [] }); render(); },
  month: (d) => {
    const date = fromDateKey(ui.month);
    date.setMonth(date.getMonth() + Number(d.step));
    ui.month = toDateKey(date);
    render();
  },
  reset: () => confirmSheet({ title: "Ștergi tot?", body: "Dispar seria, punctele, istoricul și programele create pe telefonul acesta. Nu se pot recupera.", yes: "Șterge tot", danger: true, onYes: () => { update(createState(today())); go("bun-venit"); } }),
  "new-program": () => go(`editor/program-${Date.now().toString(36)}`),
  "send-program": (d) => shareFile(`${d.id}.json`, "application/json", JSON.stringify(programById(d.id), null, 1)),
  "save-program": () => saveDraft(),
  "delete-program": (d) => {
    if (state.active?.programId === d.id && !state.active.finishedOn) return toast("Programul e în desfășurare. Schimbă întâi programul activ.");
    confirmSheet({ title: "Ștergi programul?", body: `${h(programById(d.id).name)} dispare din listă. Istoricul rămâne.`, yes: "Șterge programul", danger: true, onYes: () => {
      update({ ...state, customPrograms: state.customPrograms.filter((p) => p.id !== d.id), removedPrograms: [...state.removedPrograms, d.id] });
      go("studio");
    } });
  },
  "edit-day": (d) => { dropEmptyDays(); ui.openDay = Number(d.day); ui.draft.days[ui.openDay] ??= { title: "", rounds: 1, exercises: [] }; render(); },
  "remove-day": (d) => { delete ui.draft.days[d.day]; ui.openDay = null; render(); },
  "remove-exercise": (d) => { ui.draft.days[d.day].exercises.splice(Number(d.index), 1); render(); },
  "move-exercise": (d) => {
    const list = ui.draft.days[d.day].exercises;
    list.splice(Number(d.index) - 1, 0, ...list.splice(Number(d.index), 1));
    render();
  },
  unit: (d) => {
    const e = ui.draft.days[d.day].exercises[d.index];
    if (d.unit === "reps" && !e.reps) { delete e.seconds; e.reps = 10; }
    if (d.unit === "seconds" && !e.seconds) { delete e.reps; e.seconds = 40; }
    render();
  },
  step: (d) => {
    const step = Number(d.step);
    const [min, max] = d.path === "weeks" ? [1, 12] : d.path.endsWith("rounds") ? [1, 6] : d.path.endsWith("reps") ? [1, 100] : [5, 600];
    setPath(ui.draft, d.path, Math.min(max, Math.max(min, getPath(ui.draft, d.path) + step)));
    if (d.path === "weeks") delete ui.draft.sessions; // counted in whole weeks from now on
    render();
  },
};

document.addEventListener("click", (event) => {
  if (event.target === sheet) return sheet.close();
  const target = event.target.closest("[data-action]");
  if (ui.player) wakeSound();
  if (target) actions[target.dataset.action]?.(target.dataset);
});

// A notice counts as read however the sheet is closed.
sheet.addEventListener("close", () => {
  sheet.querySelector("video")?.pause();
  if (ui.player?.asking) { ui.player.asking = false; if (ui.player.paused) togglePause(); }
  if (state?.notice) update({ ...state, notice: null });
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.dataset.form !== "welcome") return;
  const name = new FormData(event.target).get("name").trim();
  if (!name) return;
  update({ ...state, name });
  go("programe");
});

document.addEventListener("input", ({ target }) => {
  const { bind, setting } = target.dataset;
  if (bind && ui.draft) setPath(ui.draft, bind, target.value);
  if (setting && target.value.trim()) update({ ...state, [setting]: target.value.trim() });
  if (target.dataset.mealNote !== undefined) update({ ...state, meals: { ...structuredClone(meals()), note: target.value } });
  if (target.dataset.reward) {
    const list = structuredClone(rewards());
    const value = target.dataset.field === "points" ? Math.round(Number(target.value)) : target.value.trim();
    if (value > 0 || (typeof value === "string" && value)) {
      list[target.dataset.reward][target.dataset.field] = value;
      update({ ...state, rewards: list });
    }
  }
  if (target.dataset.meal) {
    const next = structuredClone(meals());
    const meal = next.days[ui.mealDay][target.dataset.meal];
    const { field } = target.dataset;
    if (field === "title") meal.title = target.value;
    if (field === "ingredients") meal.ingredients = target.value.split(",").map((s) => s.trim()).filter(Boolean);
    if (field === "minutes" && Number(target.value) > 0) meal.minutes = Math.round(Number(target.value));
    update({ ...state, meals: next });
  }
});

document.addEventListener("change", ({ target }) => {
  if (target.dataset.shop !== undefined) {
    const others = state.shopping.filter((i) => i !== target.dataset.shop);
    update({ ...state, shopping: target.checked ? [...others, target.dataset.shop] : others });
  }
  if (target.dataset.import !== undefined && target.files[0]) {
    importProgram(target.files[0]);
    target.value = "";
  }
  if (target.dataset.add && target.value) {
    const move = MOVES[target.value];
    ui.draft.days[target.dataset.add].exercises.push(move ? { move: target.value, name: move.name, cue: move.cue, reps: 10 } : { name: "", cue: "", reps: 10 });
    render();
    if (!move) view.querySelector(".ex-edit:last-child input")?.focus();
    else view.querySelector("[data-add]")?.focus({ preventScroll: true });
  }
});

window.addEventListener("hashchange", () => { sheet.close(); renderPage(); });

// ---------- start ----------

let shownDay = today();
function wake() {
  if (!state || ui.player) return;
  update(settle(state, activeProgram(), today()));
  if (shownDay !== today() && !ui.player && !ui.draft) {
    shownDay = today();
    ui.mealDay = null;
    renderPage();
  }
  checkReminder();
}

/** A call or another app stops the clock; coming back starts it again. */
function holdWorkout() {
  const { player } = ui;
  if (!player) return;
  if (document.hidden && !player.paused) { togglePause(); player.away = true; }
  if (!document.hidden) {
    keepAwake();
    wakeSound();
    if (player.away) { player.away = false; if (player.paused) togglePause(); }
  }
}

async function boot() {
  try {
    const response = await fetch("data/content.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    content = await response.json();
  } catch (error) {
    view.innerHTML = '<p class="load-error">Programele nu s-au încărcat. Verifică internetul și deschide din nou aplicația.</p>';
    console.error("Zi de zi:", error);
    return;
  }
  if (demo !== null) state = buildDemoState(content.programs[0], today(), { skipLast: demo === "sarit" });
  else state = deserializeState(localStorage.getItem(STORAGE_KEY), today());
  update(settle(state, activeProgram(), today()));
  renderPage();
  checkReminder();
  setInterval(wake, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); holdWorkout(); });
  navigator.serviceWorker?.register("sw.js").catch(() => {});
}
boot();
