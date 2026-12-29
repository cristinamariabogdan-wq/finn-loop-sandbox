// Zi de zi — screens and interactions. The rules live in logic.js, the figure in figure.js.
import {
  STORAGE_KEY, REST_SECONDS, BREATHING_POINTS, MAX_RESERVES, WEEKDAYS, WEEKDAYS_SHORT, BADGES,
  toDateKey, fromDateKey, addDays, weekdayOf, countLabel, escapeHtml as h, trainingWeekdays, totalSessions,
  workoutMinutes, workoutSteps, normalizeProgram, validateProgram, isSafeLink, mergePrograms, createState, deserializeState,
  startProgram, sessionsDone, settle, describeWeek, nextTraining, completeWorkout, setFeeling, completeBreathing,
  weeklyMinutes, reminderFor, buildCalendar, shoppingList, buildDemoState,
} from "./logic.js";
import { MOVES, figureSvg, animateFigure } from "./figure.js";

const view = document.getElementById("view");
const tabs = document.getElementById("tabs");
const sheet = document.getElementById("sheet");
const toastBox = document.getElementById("toast");
const demo = new URLSearchParams(location.search).get("demo"); // "" or "sarit": sample history, never saved

let content;
let state;
const ui = { player: null, result: null, draft: null, problems: [], mealDay: null, month: null, openDay: null };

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
  up: '<path d="m6 14.500 6-6 6 6"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const button = (label, action, { kind = "", data = "", iconName } = {}) =>
  `<button type="button" class="button ${kind}" data-action="${action}" ${data}>${iconName ? icon(iconName) : ""}${label}</button>`;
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
  return `<section class="welcome">
    <div class="welcome__figure">${figureSvg("teaser")}</div>
    <h1>Mișcare, zi de zi</h1>
    <p>Alegi un program de la ${h(trainer())}, iar aplicația îți spune ce ai de făcut în fiecare zi.</p>
    <form data-form="welcome">
      <label class="field"><span>Cum te cheamă?</span>
        <input name="name" autocomplete="given-name" maxlength="30" required /></label>
      <button class="button">Alege un program</button>
    </form>
    <a class="text-link" href="#studio">Sunt antrenor</a>
  </section>`;
}

// ---------- today ----------

const STATUS_TEXT = {
  done: "Terminat", planned: "", rest: "Odihnă", before: "Înainte de start",
  missed: "Sărit. Atinge ca să recuperezi", saved: "Sărit, seria a rămas. Atinge ca să recuperezi",
};

function statsBar() {
  return `<ul class="stats">
    <li><button type="button" data-action="explain-streak" class="stat stat--streak ${state.streak ? "" : "is-empty"}">${icon("flame")}<b>${state.streak}</b><span>Serie</span></button></li>
    <li><button type="button" data-action="explain-reserve" class="stat">${icon("reserve")}<b>${state.reserves}</b><span>${state.reserves === 1 ? "Rezervă" : "Rezerve"}</span></button></li>
    <li><a href="#progres" class="stat">${icon("points")}<b>${state.points}</b><span>Puncte</span></a></li>
  </ul>`;
}

const CURVE = [-10, 4, 13, 14, 5, -7, -13]; // the spine's natural S, in pixels
const TILT = [-9, -7, -2, 3, 8, 8, 2];

function vertebra(day, index) {
  const mark = day.status === "done" ? icon("check") : day.status === "today" ? icon("play") : "";
  return `<span class="vertebra vertebra--${day.status}" style="--x:${CURVE[index]}px;--tilt:${TILT[index]}deg">
    <svg class="vertebra__bone" viewBox="0 0 80 46" preserveAspectRatio="none" aria-hidden="true"><path d="M13 2Q40 8 67 2Q79 2 77 13Q72 23 77 33Q79 44 67 44Q40 38 13 44Q1 44 3 33Q8 23 3 13Q1 2 13 2Z"/></svg>${mark}</span>`;
}

function spineRow(day, index) {
  const name = capital(WEEKDAYS[day.weekday - 1]);
  const title = day.workout ? h(day.workout.title) : "Odihnă";
  const length = day.workout ? minutesLabel(workoutMinutes(day.workout)) : "";
  const tappable = ["done", "planned", "missed", "saved"].includes(day.status);
  if (day.status === "today") {
    return `<li class="day day--today" aria-current="date">${vertebra(day, index)}
      <div class="day__card"><p class="day__name">Azi, ${WEEKDAYS[day.weekday - 1]}</p>
        <h2>${title}</h2><p>${length}, ${countLabel(day.workout.exercises.length, "exercițiu", "exerciții")}</p>
        ${button("Începe", "start-workout", { data: `data-date="${day.date}"` })}
        ${button("Vezi exercițiile", "preview", { kind: "button--quiet", data: `data-date="${day.date}"` })}</div></li>`;
  }
  const note = STATUS_TEXT[day.status] || length;
  const inner = `${vertebra(day, index)}<span class="day__text"><span class="day__name">${day.isToday ? "Azi, " + WEEKDAYS[day.weekday - 1] : name}</span>
    ${day.workout ? `<strong>${title}</strong>` : ""}<span class="day__note">${note}</span></span>`;
  const extra = day.isToday && day.status === "rest" && !state.breathing.includes(today())
    ? `<div class="day__extra">${button("Respiră un minut", "start-breathing", { kind: "button--soft" })}</div>` : "";
  return `<li class="day day--${day.status} ${day.isToday ? "is-current" : ""}">${
    tappable ? `<button type="button" class="day__row" data-action="preview" data-date="${day.date}">${inner}</button>` : `<div class="day__row">${inner}</div>`}${extra}</li>`;
}

function todayView() {
  const program = activeProgram();
  if (!program) {
    return `${statsBar()}<h1 class="greeting">Bună, ${h(state.name)}</h1>
      <p class="lead">Alege un program și îți așezăm antrenamentele pe zile.</p>${programCards()}`;
  }
  const done = sessionsDone(state);
  const total = totalSessions(program);
  if (state.active.finishedOn) {
    return `${statsBar()}<section class="finished"><div>${figureSvg("teaser")}</div>
      <h1>Ai terminat ${h(program.name)}</h1><p>${countLabel(total, "antrenament", "antrenamente")} duse până la capăt. Seria te așteaptă până începi următorul program.</p>
      <a class="button" href="#programe">Alege următorul program</a></section>`;
  }
  const next = nextTraining(state, program, today());
  const isRest = !program.days[weekdayOf(today())];
  const line = next === today() ? "Azi ai antrenament."
    : isRest ? `Azi te odihnești. Următorul antrenament: ${WEEKDAYS[weekdayOf(next) - 1]}.`
    : `Gata pe azi. Ne vedem ${WEEKDAYS[weekdayOf(next) - 1]}.`;
  return `${statsBar()}<h1 class="greeting">Bună, ${h(state.name)}</h1><p class="lead">${line}</p>
    <a class="program-strip" href="#program/${encodeURIComponent(program.id)}"><strong>${h(program.name)}</strong><span>${done} din ${total}</span>
      <progress max="${total}" value="${done}" aria-label="Progres în program"></progress></a>
    <ol class="spine" aria-label="Săptămâna ta">${describeWeek(state, program, today()).map(spineRow).join("")}</ol>`;
}

const roundsLabel = (workout) => (workout.rounds > 1 ? `, ${workout.rounds} ture` : "");
const amount = (e) => (e.seconds ? `${e.seconds} s` : `${e.reps} repetări`);
const exerciseList = (workout) => `<ul class="exercises">${workout.exercises.map((e) =>
  `<li>${MOVES[e.move] ? figureSvg(e.move) : '<span class="exercises__blank"></span>'}<span>${h(e.name)}</span><span class="exercises__amount">${amount(e)}</span></li>`).join("")}</ul>`;

function openPreview(date) {
  const program = activeProgram();
  const day = describeWeek(state, program, today()).find((d) => d.date === date);
  if (!day?.workout) return;
  const canStart = ["today", "missed", "saved"].includes(day.status);
  openSheet(`<p class="sheet__kicker">${capital(WEEKDAYS[day.weekday - 1])}, ${minutesLabel(workoutMinutes(day.workout))}${roundsLabel(day.workout)}</p><h2>${h(day.workout.title)}</h2>
    ${exerciseList(day.workout)}
    ${canStart ? button(day.status === "today" ? "Începe" : "Recuperează acum", "start-workout", { data: `data-date="${date}"` }) : ""}
    ${button("Închide", "close-sheet", { kind: "button--quiet" })}`);
}

// ---------- programs ----------

function programCards() {
  return `<ul class="programs">${programs().map((p) => {
    const lengths = trainingWeekdays(p).map((d) => workoutMinutes(p.days[d]));
    const move = p.days[trainingWeekdays(p)[0]].exercises.find((e) => MOVES[e.move])?.move ?? "respiratie";
    return `<li><a class="program" href="#program/${encodeURIComponent(p.id)}"><span class="program__art">${figureSvg(p.id === "forta-acasa" ? "genuflexiuni" : move)}</span>
      <span class="program__text">${state.active?.programId === p.id && !state.active.finishedOn ? '<em class="tag">Programul tău</em>' : ""}<strong>${h(p.name)}</strong>
      <span>${h(p.summary)}</span><span class="program__facts">${daysLabel(p)}. Până la ${minutesLabel(Math.max(...lengths))}.</span></span></a></li>`;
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
  return `${topbar(h(p.name), "programe")}<p class="lead">${h(p.summary)}</p>
    <dl class="facts"><div><dt>Nivel</dt><dd>${h(p.level)}</dd></div><div><dt>Durată</dt><dd>${countLabel(p.weeks, "săptămână", "săptămâni")}</dd></div>
      <div><dt>Pe săptămână</dt><dd>${countLabel(trainingWeekdays(p).length, "zi", "zile")}</dd></div></dl>
    <h2>Săptămâna ta</h2>
    ${trainingWeekdays(p).map((d) => `<details class="fold"><summary><span>${capital(WEEKDAYS[d - 1])}</span><strong>${h(p.days[d].title)}</strong><span>${workoutMinutes(p.days[d])} min</span></summary>${exerciseList(p.days[d])}</details>`).join("")}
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
      <p>Ai sărit ${countLabel(notice.days, "antrenament", "antrenamente")}. Se întâmplă. ${notice.lostStreak ? "Punctele și insignele rămân ale tale, iar" : "O"} serie nouă începe cu un singur antrenament.</p>
      ${act}${button(isToday ? "Mai târziu" : "Am înțeles", "dismiss-notice", { kind: isToday ? "button--quiet" : "" })}`);
  }
}

// ---------- workout player ----------

let ticker;
let wakeLock;
let audio;

function tone(frequency = 660) {
  try {
    audio ??= new AudioContext();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.12, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.5);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.5);
  } catch { /* sound is a bonus */ }
  navigator.vibrate?.(120);
}

function startPlayer(player) {
  sheet.close();
  ui.player = { index: 0, phase: "work", paused: false, startedAt: Date.now(), startedOn: today(), ...player };
  navigator.wakeLock?.request("screen").then((lock) => { wakeLock = lock; }).catch(() => {});
  beginPhase("work");
  go("antrenament");
}

function startWorkout(date) {
  update(settle(state, activeProgram(), today()));
  const workout = activeProgram()?.days[weekdayOf(date)];
  if (workout) startPlayer({ kind: "workout", date, title: workout.title, exercises: workoutSteps(workout) });
}

function beginPhase(phase) {
  const player = ui.player;
  const exercise = player.exercises[player.index];
  player.phase = phase;
  player.paused = false;
  player.total = phase === "rest" ? REST_SECONDS : exercise.seconds ?? 0;
  player.endAt = player.total ? Date.now() + player.total * 1000 : null;
  clearInterval(ticker);
  if (player.endAt) ticker = setInterval(tick, 200);
}

const secondsLeft = () => (ui.player.paused ? ui.player.left : Math.max(0, (ui.player.endAt - Date.now()) / 1000));
const timeLabel = (s) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

function tick() {
  if (!ui.player) return clearInterval(ticker);
  if (ui.player.paused) return;
  const left = secondsLeft();
  const label = view.querySelector("[data-time]");
  if (label) label.textContent = timeLabel(left);
  view.querySelector("[data-ring]")?.style.setProperty("--done", String(1 - left / ui.player.total));
  if (left <= 0) {
    tone(ui.player.phase === "rest" ? 880 : 660);
    advance();
  }
}

function advance() {
  const player = ui.player;
  const isLast = player.index === player.exercises.length - 1;
  if (player.phase === "work" && isLast) return finishPlayer();
  if (player.phase === "work") beginPhase("rest");
  else {
    player.index += 1;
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
  const player = ui.player;
  const isRest = player.phase === "rest";
  const exercise = player.exercises[player.index + (isRest ? 1 : 0)];
  const steps = player.exercises.length;
  const timed = isRest || exercise.seconds;
  return `<section class="player ${isRest ? "player--rest" : ""}">
    <header class="player__top"><button type="button" class="icon-button" data-action="leave-workout" aria-label="Oprește antrenamentul">${icon("close")}</button>
      <progress max="${steps}" value="${player.index + (isRest ? 1 : 0)}" aria-label="Exercițiul ${player.index + 1} din ${steps}"></progress></header>
    <p class="player__phase">${isRest ? "Pauză. Urmează" : `Exercițiul ${player.index + 1} din ${steps}`}</p>
    <h1>${h(exercise.name)}</h1>
    <div class="player__stage">${figureSvg(exercise.move) || '<p class="player__nofigure">Urmează indicația de mai jos.</p>'}</div>
    <p class="player__cue">${h(exercise.cue)}</p>
    ${exercise.video && isSafeLink(exercise.video) ? `<a class="text-link" href="${h(exercise.video)}" target="_blank" rel="noopener noreferrer">Vezi video</a>` : ""}
    <div class="player__count">${timed
      ? `<div class="ring" data-ring style="--done:${1 - secondsLeft() / player.total}"><span data-time>${timeLabel(secondsLeft())}</span></div>`
      : `<p class="reps"><b>${exercise.reps}</b> repetări</p>`}</div>
    <div class="player__actions">${isRest ? button("Sari peste pauză", "next-step")
      : exercise.seconds ? `${button(player.paused ? "Continuă" : "Pauză", "toggle-pause")}${button("Treci mai departe", "next-step", { kind: "button--quiet" })}`
      : button("Am terminat", "next-step", { iconName: "check" })}</div>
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
    <div class="result__spine" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i style="--i:${i};--x:${CURVE[i] * 1.6}px;--tilt:${TILT[i]}deg" class="${i < ((r.streak - 1) % 7) + 1 ? "is-on" : ""}"></i>`).join("")}</div>
    <h1>Serie de ${r.streak}</h1>
    <p class="lead">Ai strâns ${countLabel(r.points, "punct", "puncte")} în ${minutesLabel(r.minutes)}${r.streakBonus ? `, din care ${r.streakBonus} pentru serie` : ""}.</p>
    ${extra.map((t) => `<p>${t}</p>`).join("")}
    ${r.newBadges.map((id) => `<p class="new-badge">${badgeArt(true)}<span>Insignă nouă<strong>${BADGES.find((b) => b.id === id).name}</strong></span></p>`).join("")}
    <fieldset class="feeling"><legend>Cum a fost?</legend>${["Ușor", "Potrivit", "Greu"].map((f) =>
      `<button type="button" class="chip" data-action="feeling" data-value="${f}" aria-pressed="${ui.feeling === f}">${f}</button>`).join("")}</fieldset>
    <a class="button" href="#azi">Gata pe azi</a></section>`;
}

// ---------- meals ----------

const dayPicker = (selected, action) => `<div class="days" role="group" aria-label="Alege ziua">${WEEKDAYS_SHORT.map((d, i) =>
  `<button type="button" class="days__item" data-action="${action}" data-day="${i + 1}" aria-pressed="${selected === i + 1}" aria-label="${WEEKDAYS[i]}">${d}</button>`).join("")}</div>`;

function mealsView() {
  ui.mealDay ??= weekdayOf(today());
  const list = meals().days[ui.mealDay] ?? [];
  return `<h1>Mese</h1><p class="lead">${h(meals().note)}</p>${dayPicker(ui.mealDay, "meal-day")}
    <h2>${capital(WEEKDAYS[ui.mealDay - 1])}</h2>
    ${list.map((m) => `<details class="meal"><summary><span>${h(m.slot)}</span><strong>${h(m.title)}</strong><span>${m.minutes} min</span></summary>
      <ul>${m.ingredients.map((i) => `<li>${h(i)}</li>`).join("")}</ul></details>`).join("") || "<p>Nicio masă pentru ziua asta.</p>"}
    <a class="button button--soft" href="#cumparaturi">Lista de cumpărături</a>`;
}

function shoppingView() {
  const items = shoppingList(meals());
  return `${topbar("Lista de cumpărături", "mese")}<p class="lead">Tot ce ai nevoie pentru mesele din săptămână.</p>
    <ul class="checklist">${items.map((item) => `<li><label><input type="checkbox" data-shop="${h(item)}" ${state.shopping.includes(item) ? "checked" : ""} /><span>${h(item)}</span></label></li>`).join("")}</ul>
    ${button("Golește bifele", "clear-shopping", { kind: "button--quiet" })}`;
}

// ---------- progress ----------

const badgeArt = (on) => `<span class="badge-art ${on ? "is-on" : ""}" aria-hidden="true"><i></i><i></i><i></i></span>`;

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
  return `<section class="cal"><header><button type="button" class="icon-button" data-action="month" data-step="-1" aria-label="Luna trecută">${icon("back")}</button><h2>${title}</h2>
    <button type="button" class="icon-button icon-button--flip" data-action="month" data-step="1" aria-label="Luna următoare" ${month >= today().slice(0, 7) ? "disabled" : ""}>${icon("back")}</button></header>
    <div class="cal__grid">${WEEKDAYS_SHORT.map((d) => `<b aria-hidden="true">${d}</b>`).join("")}${cells.join("")}</div>
    <ul class="legend"><li class="legend--done">Făcut</li><li class="legend--saved">Salvat</li><li class="legend--missed">Sărit</li></ul></section>`;
}

function progressView() {
  const { stats } = state;
  const weeks = weeklyMinutes(state, today());
  const max = Math.max(1, ...weeks.map((w) => w.minutes));
  const nextReward = rewards().filter((r) => r.points > state.points).sort((a, b) => a.points - b.points)[0];
  return `<header class="page-head"><h1>Progres</h1><a class="icon-button" href="#setari" aria-label="Setări">${icon("settings")}</a></header>
    <dl class="facts"><div><dt>Antrenamente</dt><dd>${stats.workouts}</dd></div><div><dt>Minute</dt><dd>${stats.minutes}</dd></div><div><dt>Cea mai lungă serie</dt><dd>${stats.bestStreak}</dd></div></dl>
    ${monthCalendar()}
    <section><h2>Minute pe săptămână</h2><ol class="bars">${weeks.map((w, i) => `<li><b>${w.minutes}</b><i style="height:${Math.round((w.minutes / max) * 84) + 3}px"></i><span>${i === 5 ? "Acum" : `${Number(w.start.slice(8))}.${w.start.slice(5, 7)}`}</span></li>`).join("")}</ol></section>
    <section><h2>Recompense de la ${h(trainer())}</h2>
      ${nextReward ? `<p>Mai ai ${countLabel(nextReward.points - state.points, "punct", "puncte")} până la următoarea.</p>` : ""}
      <ul class="rewards">${rewards().map((r) => { const open = state.points >= r.points; return `<li class="${open ? "is-open" : ""}"><strong>${h(r.title)}</strong>
        <span>${open ? `Câștigată. Arată ecranul acesta la ${h(trainer())}.` : `${state.points} din ${r.points} puncte`}</span>${open ? "" : `<progress max="${r.points}" value="${state.points}" aria-label="Puncte strânse"></progress>`}</li>`; }).join("")}</ul></section>
    <section><h2>Insigne</h2><ul class="badges">${BADGES.map((b) => { const on = state.badges.includes(b.id); return `<li class="${on ? "is-on" : ""}">${badgeArt(on)}<strong>${b.name}</strong><span>${on ? "Câștigată" : b.hint}</span></li>`; }).join("")}</ul></section>`;
}

function settingsView() {
  return `${topbar("Setări", "progres")}
    <label class="field"><span>Numele tău</span><input data-setting="name" maxlength="30" value="${h(state.name)}" /></label>
    <section class="rows">
      <button type="button" data-action="open-reminder"><span>Ora de antrenament</span><b>${h(state.reminderTime)}</b></button>
      <button type="button" role="switch" aria-checked="${state.notifications}" data-action="toggle-notifications"><span>Notificări când aplicația e deschisă</span><i class="switch"></i></button>
      <a href="#studio"><span>Zona antrenorului</span></a></section>
    <p class="hint">Alertele din calendar vin și când aplicația e închisă. Notificările directe au nevoie de aplicația deschisă în fundal.</p>
    ${button("Șterge tot și ia-o de la capăt", "reset", { kind: "button--quiet button--danger-text" })}`;
}

// ---------- trainer ----------

function studioView() {
  return `${topbar("Zona antrenorului", state.name ? "setari" : "bun-venit")}
    <label class="field"><span>Numele afișat clienților</span><input data-setting="trainerName" maxlength="40" value="${h(trainer())}" /></label>
    <section><h2>Programe</h2><ul class="studio-list">${programs().map((p) => `<li><div><strong>${h(p.name)}</strong><span>${daysLabel(p)}. ${countLabel(p.weeks, "săptămână", "săptămâni")}.</span></div>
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
    ui.draft = source ? structuredClone(source) : { id, name: "", summary: "", level: "Începători", weeks: 4, days: {} };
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
    <div class="field field--row"><span>Săptămâni</span>${stepper("weeks", d.weeks, 1, "Săptămâni")}</div>
    <h2>Zile</h2><p>Atinge o zi ca să îi pui un antrenament. Săptămâna se repetă până la finalul programului.</p>
    <div class="days days--edit" role="group" aria-label="Zilele săptămânii">${WEEKDAYS_SHORT.map((label, i) => `<button type="button" class="days__item ${d.days[i + 1] ? "has-workout" : ""}" data-action="edit-day" data-day="${i + 1}" aria-pressed="${day === i + 1}" aria-label="${WEEKDAYS[i]}${d.days[i + 1] ? ", are antrenament" : ""}">${label}</button>`).join("")}</div>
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
  const moving = view.querySelector(".player__stage .figure, .welcome .figure, .finished .figure");
  if (!(name === "antrenament" && ui.player.paused)) animateFigure(moving);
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
  preview: (d) => openPreview(d.date),
  "start-workout": (d) => startWorkout(d.date),
  "start-breathing": () => startPlayer({ kind: "breathing", title: "Respirație", exercises: [{ move: "respiratie", ...MOVES.respiratie, seconds: 60 }] }),
  "leave-workout": () => {
    if (!ui.player.paused && ui.player.endAt) togglePause();
    confirmSheet({ title: "Oprești antrenamentul?", body: "Exercițiile făcute acum nu se păstrează.", yes: "Oprește", no: "Continuă antrenamentul", onYes: () => { stopPlayer(); go("azi"); } });
  },
  "next-step": () => advance(),
  "toggle-pause": () => togglePause(),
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
    render();
  },
};

document.addEventListener("click", (event) => {
  if (event.target === sheet) return sheet.close();
  const target = event.target.closest("[data-action]");
  if (target) actions[target.dataset.action]?.(target.dataset);
});

// A notice counts as read however the sheet is closed.
sheet.addEventListener("close", () => { if (state?.notice) update({ ...state, notice: null }); });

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
  if (demo !== null) state = buildDemoState(content.programs[1], today(), { skipLast: demo === "sarit" });
  else state = deserializeState(localStorage.getItem(STORAGE_KEY), today());
  update(settle(state, activeProgram(), today()));
  renderPage();
  checkReminder();
  setInterval(wake, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  navigator.serviceWorker?.register("sw.js").catch(() => {});
}
boot();
