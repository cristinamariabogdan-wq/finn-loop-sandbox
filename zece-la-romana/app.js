// Zece la română — interfața. Logica pură și testată este în logic.js.
import {
  CATEGORIES,
  EXAM_MINUTES,
  EXAM_SIZE,
  ESTIMATE_PER_AREA,
  LESSON_QUIZ_SIZE,
  SESSION_SIZE,
  STORAGE_KEY,
  buildDailySession,
  buildReport,
  buildReviewSession,
  buildSession,
  buildSummaryMessage,
  buildTopicSession,
  checkParts,
  computeExamResult,
  computePaperResult,
  createProgress,
  criteriaOf,
  currentStreak,
  dayKey,
  daysBetween,
  describeLessonProgress,
  deserializeProgress,
  estimateGrid,
  exportBackup,
  filterLessonsByGrade,
  filterQuestionsByGrade,
  formatCount,
  formatDay,
  formatGradeBadge,
  formatGradeLabel,
  formatTime,
  fullPaper,
  gridPaper,
  importBackup,
  isAnswered,
  isWritten,
  keepGraded,
  lacksWordCount,
  meetsNeeds,
  needsMarks,
  normalizeGradeFilter,
  paperItems,
  paperMark,
  pickDailyItem,
  prepareItem,
  preparePaper,
  readDailyItem,
  readGraded,
  readPaper,
  readWriting,
  recordEssay,
  recordExamRun,
  recordLessonScore,
  recordModelRun,
  recordPractice,
  recordSessionEnd,
  recordWritten,
  saveToHistory,
  scoreItem,
  scoreWritten,
  serializeProgress,
  shuffleOptions,
  splitPrompt,
  simulationPaper,
  topicStats,
  validateDailyBank,
  validateExamModelBank,
  validateLessonBank,
  validatePaperBank,
  validateQuestionBank,
  validateWritingBank,
  weakTopics,
  weekActivity,
  weeklyWriting,
  wordCheck,
  writtenToday,
} from "./logic.js";

const SESSION_KEY = "zece-la-romana.sesiune";
const PAPER_KEY = "zece-la-romana.lucrare";
const WRITING_KEY = "zece-la-romana.scriere";
const GRADED_KEY = "zece-la-romana.predate";
const DAILY_KEY = "zece-la-romana.item";
const THEME_KEY = "zece-la-romana.tema";
const LETTERS = "ABCD";

const view = document.getElementById("view");
const nav = document.getElementById("nav");
const printSheet = document.getElementById("print");

// ---------------------------------------------------------------------------
// Șabloane: html`` scapă tot ce nu este deja html``, deci datele nu pot injecta marcaj.

class Html {
  constructor(text) {
    this.text = text;
  }
  toString() {
    return this.text;
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function render(value) {
  if (value === null || value === undefined || value === false || value === true) return "";
  if (Array.isArray(value)) return value.map(render).join("");
  return value instanceof Html ? value.text : escapeHtml(value);
}

function html(strings, ...values) {
  return new Html(strings.reduce((out, part, i) => out + part + (i < values.length ? render(values[i]) : ""), ""));
}

const lines = (text) => String(text).split("\n").map((line, i) => (i === 0 ? html`${line}` : html`<br />${line}`));
const paragraphs = (text) => String(text).split(/\n\n+/).map((part) => html`<p>${lines(part)}</p>`);
const comma = (mark) => String(mark).replace(".", ",");

// Desenate ca de stiloul roșu al profesorului: cerc, bifă, tăietură.
const RING = html`<svg class="pen pen--ring" viewBox="0 0 48 48" aria-hidden="true"><path pathLength="1" d="M33 7C20 1 6 9 5 24c-1 13 10 20 21 18 12-2 18-12 15-23C38 9 27 4 16 9" /></svg>`;
const TICK = html`<svg class="pen pen--tick" viewBox="0 0 48 48" aria-hidden="true"><path pathLength="1" d="M8 27c4 3 7 8 9 13C22 26 30 14 43 6" /></svg>`;
const CROSS = html`<svg class="pen pen--cross" viewBox="0 0 48 48" aria-hidden="true"><path pathLength="1" d="M9 10c10 8 19 18 29 29M38 8C28 17 18 28 9 40" /></svg>`;

const row = (margin, body, extra = "") =>
  html`<div class="row ${extra}"><div class="row__margin">${margin}</div><div class="row__body">${body}</div></div>`;

/** Pe ecran lat, a doua parte trece pe pagina din dreapta a caietului. */
const spread = (left, right) => html`<div class="sheet sheet--spread"><div class="leaf">${left}</div><div class="leaf">${right}</div></div>`;

const page = (title, body, { back, lead, right } = {}) => {
  const left = html`
    ${back ? row("", html`<a class="back" href="${back.href}">Înapoi la ${back.label}</a>`, "row--back") : ""}
    ${row("", html`<h1 class="title" tabindex="-1">${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ""}`, "row--title")}
    ${body}`;
  return right ? spread(left, right) : html`<div class="sheet">${left}</div>`;
};

const gap = html`<span class="gap"><span class="sr">spațiu liber</span></span>`;
/** Spațiul de completat; după răspuns, în el se scrie forma corectă. */
const withGaps = (text, filled) => text.split("___").map((part, i) => html`${i === 0 ? "" : filled ? html`<span class="gap gap--filled">${filled}</span>` : gap}${part}`);

/** Propoziția de analizat stă pe rândul ei, scrisă de mână, cu cuvântul cerut subliniat. */
function promptBlock(prompt, filled = "") {
  const { sentences, question } = splitPrompt(prompt);
  return html`${sentences.length > 0
    ? html`<span class="written">${sentences.map((parts) => html`<span class="written__line">${parts.map((part) => (part.asked ? html`<u>${part.text}</u>` : withGaps(part.text, filled)))} </span>`)}</span>`
    : ""}<span class="ask">${withGaps(question, filled)}</span>`;
}

const rightOption = (question) => question.options[question.correctIndex];

// ---------------------------------------------------------------------------
// Stare și stocare

let bank = [];
let lessons = [];
let models = [];
let papers = [];
let tasks = [];
let dailyItems = [];
let questionById = new Map();

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readJson(key) {
  try {
    return JSON.parse(read(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
  } catch {
    // Navigare privată sau spațiu plin: progresul rămâne în memorie.
  }
}

let progress = deserializeProgress(read(STORAGE_KEY));
let session = null;
// Lucrarea în lucru. După predare trece în `graded`, unde își așteaptă punctele.
let paper = null;
let graded = [];
// Lucrarea al cărei barem este deschis.
let checked = null;
let writing = {};
// Itemul scris din antrenamentul zilei.
let daily = null;
let lessonQuiz = null;
// Ultima variantă a progresului văzută de fila aceasta.
let lastSeen = read(STORAGE_KEY);

function save(next) {
  progress = next;
  lastSeen = serializeProgress(progress);
  write(STORAGE_KEY, lastSeen);
}

const today = () => dayKey();
const saveSession = () => write(SESSION_KEY, session);
const savePaper = () => write(PAPER_KEY, paper);
const saveGraded = () => write(GRADED_KEY, graded);
const saveDaily = () => write(DAILY_KEY, daily);
const saveWriting = () => write(WRITING_KEY, writing);

// Tot ce exersează copilul trece pe aici, ca filtrul de clasă să nu poată fi
// uitat. Lucrările citesc `bank` direct: examenul acoperă toată materia.
const practiceBank = () => filterQuestionsByGrade(bank, progress.gradeFilter);
const practiceLessons = () => filterLessonsByGrade(lessons, progress.gradeFilter);
const lessonOf = (id) => lessons.find((lesson) => lesson.id === id);
// Titlurile lungi („Pronumele — de la personal la negativ”) se citesc greu în liste.
const shortTitle = (lesson) => lesson.title.split(" — ")[0];
const topicLabel = (id) => (lessonOf(id) ? shortTitle(lessonOf(id)) : id);
const areaOf = (id) => CATEGORIES.find((category) => category.id === id);
const go = (hash) => {
  if (location.hash === hash) route();
  else location.hash = hash;
};
// Înlocuiește adresa, ca butonul Înapoi al telefonului să nu se întoarcă la un
// ecran care trimite din nou aici.
const redirect = (hash) => {
  history.replaceState(null, "", hash);
  route();
};

// ---------------------------------------------------------------------------
// Navigare

const TABS = [
  ["#/", "Azi", "M4 6h16v14H4zM8 3v5M16 3v5M8.5 14l2.5 2.5 4.5-5"],
  ["#/exerseaza", "Exersează", "M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5"],
  ["#/lectii", "Lecții", "M12 6.5C10 4.8 7 4.5 3.5 5v13.5c3.500-.500 6.500-.200 8.500 1.500 2-1.700 5-2 8.500-1.500V5C17 4.500 14 4.800 12 6.500zM12 6.500V20"],
  ["#/examen", "Examen", "M6 3h8.500L19 7.500V21H6zM14 3v5h5M9.500 12.500h6M9.500 16.500h6"],
  ["#/progres", "Progres", "M4 20h16M6.500 20v-5M12 20V10M17.500 20V5"],
];

function renderNav(active, visible) {
  nav.hidden = !visible;
  document.body.classList.toggle("focus-mode", !visible);
  nav.innerHTML = render(
    TABS.map(([href, label, icon]) => html`<a href="${href}" ${href === active ? html`aria-current="page"` : ""}><svg class="nav__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}" /></svg>${label}</a>`)
  );
}

function mount(content, { tab = "", chrome = true, title = "", keepScroll = false } = {}) {
  renderNav(tab, chrome);
  view.innerHTML = render(content);
  document.title = title ? `${title} — Zece la română` : "Zece la română";
  renderedDay = today();
  if (!keepScroll && !quiet) {
    window.scrollTo({ top: 0 });
    // Cititorul de ecran și tastatura pornesc de la titlul noului ecran.
    const heading = view.querySelector("h1");
    if (heading && started) heading.focus({ preventScroll: true });
  }
}

/** Redesenează o parte din ecran fără să piardă focusul sau ce era desfăcut. */
function patch(selector, content) {
  const target = view.querySelector(selector);
  if (!target) return;
  const key = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
  const open = [...target.querySelectorAll("details")].map((el) => el.open);
  target.innerHTML = render(content);
  // Răspunsul model rămâne deschis cât timp copilul își dă punctele.
  const folds = target.querySelectorAll("details");
  if (folds.length === open.length) folds.forEach((el, i) => (el.open = open[i]));
  if (key) {
    const again = view.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (again) again.focus({ preventScroll: true });
  }
}

let started = false;
let quiet = false;
let renderedDay = "";

const routes = [
  [/^#\/$/, showToday],
  [/^#\/exerseaza$/, showPractice],
  [/^#\/sesiune$/, showSession],
  [/^#\/sesiune\/rezultat$/, showSummary],
  [/^#\/lectii$/, showLessons],
  [/^#\/lectii\/([\w-]+)$/, showLesson],
  [/^#\/scriere\/([\w-]+)$/, showWriting],
  [/^#\/examen$/, showExams],
  [/^#\/examen\/([\w-]+)$/, showPaperIntro],
  [/^#\/lucrare$/, showPaper],
  [/^#\/lucrare\/barem$/, () => showBarem()],
  [/^#\/lucrare\/barem\/([\w-]+)$/, showBarem],
  [/^#\/item$/, showDaily],
  [/^#\/progres$/, showProgress],
];

function route() {
  const hash = location.hash || "#/";
  stopClock();
  for (const [pattern, handler] of routes) {
    const match = hash.match(pattern);
    if (match) {
      try {
        handler(...match.slice(1));
      } catch (error) {
        showBroken(error);
      }
      started = true;
      return;
    }
  }
  redirect("#/");
}

/** Ceva salvat nu se mai poate afișa: copilul primește o ieșire, nu un ecran alb. */
function showBroken(error) {
  console.error("Zece la română:", error);
  view.innerHTML = render(html`<div class="sheet">${row("", html`<h1 class="title">Pagina aceasta nu s-a deschis</h1>
    <p>Ceva din ce era salvat pe dispozitiv s-a stricat. Restul caietului merge.</p>
    <p class="actions"><a class="button" href="#/">Mergi la Azi</a><button class="button button--quiet" type="button" data-act="backup">Salvează o copie</button><button class="button button--quiet button--danger" type="button" data-act="reset">Șterge progresul</button></p>
    <p class="note" id="settings-status" role="status">Dacă nici pagina Azi nu se deschide, salvează o copie, apoi șterge progresul.</p>`)}</div>`);
  renderNav("", true);
}

// ---------------------------------------------------------------------------
// Azi

function gradeSelect() {
  return html`<select id="grade" data-change="grade" aria-label="Materia">
    <option value="" ${progress.gradeFilter === null ? "selected" : ""}>toate clasele</option>
    ${[5, 6, 7, 8].map((level) => html`<option value="${level}" ${progress.gradeFilter === level ? "selected" : ""}>până în ${formatGradeLabel(level)}</option>`)}
  </select>`;
}

function describeDaily(plan) {
  const parts = [];
  if (plan.review > 0) parts.push(plan.review === 1 ? "una de reluat" : `${plan.review} de reluat`);
  if (plan.weak > 0) parts.push(plan.weak === 1 ? "una dintr-o temă mai slabă" : `${plan.weak} din temele mai slabe`);
  if (plan.fresh > 0) parts.push(plan.fresh === 1 ? "una nouă" : `${plan.fresh} noi`);
  return `${parts.slice(0, -1).join(", ")} și ${parts[parts.length - 1]}`;
}

function describeSeries(plan) {
  const mixed = [plan.review, plan.weak, plan.fresh].filter((count) => count > 0).length > 1;
  return `Mai poți face o serie de ${plan.questions.length} întrebări${mixed ? `: ${describeDaily(plan)}` : plan.fresh > 0 ? " noi" : ""}.`;
}

function weekRow() {
  const streak = currentStreak(progress, today());
  return html`
    <ol class="week">
      ${weekActivity(progress, today()).map(
        (day) => html`<li class="week__day ${day.isToday ? "week__day--today" : ""}">
          <span class="week__box">${day.answered > 0 ? TICK : ""}</span>
          <span class="week__name" aria-hidden="true">${day.name.slice(0, 2)}</span>
          <span class="sr">${day.name}: ${day.answered > 0 ? formatCount(day.answered, "un răspuns", "răspunsuri") : day.isFuture ? "urmează" : "fără antrenament"}</span>
        </li>`
      )}
    </ol>
    ${streak > 1 ? html`<p class="note">${formatCount(streak, "o zi", "zile")} la rând.</p>` : ""}`;
}

function weakRows(limit) {
  return weakTopics(practiceBank(), progress)
    .slice(0, limit)
    .map((entry) =>
      row(
        html`<span class="points points--bad">${entry.right}/${entry.answered}</span>`,
        html`<h3 class="item-title">${topicLabel(entry.topic)}</h3>
          <p class="links"><a href="#/lectii/${entry.topic}">Citește fișa</a><button class="link" type="button" data-act="topic" data-id="${entry.topic}">Exersează tema</button></p>`,
        "row--ruled"
      )
    );
}

function weeklyStep() {
  const task = progress.log.length >= SESSION_SIZE ? weeklyWriting(tasks, progress, today()) : null;
  if (!task) return "";
  const draft = writing[task.id] && !writing[task.id].done && isAnswered(task.item, writing[task.id]);
  return row(
    html`<span class="points">${task.item.points}p</span>`,
    html`<h2 class="heading">Scrierea săptămânii</h2>
      <p>${task.title}, ${task.itemLabel}. La examen, 76 de puncte din 100 vin din răspunsuri completate sau scrise de tine, nu din variante.</p>
      <p class="links"><a href="#/scriere/${task.id}">${draft ? "Continuă ciorna" : "Deschide exercițiul"}</a></p>`
  );
}

const missingAreas = (grid) => grid.missing.map((id) => areaOf(id).label).join(", ");

const gridRow = (grid) =>
  row(
    html`<span class="points points--red">${grid.points}/${grid.max}</span>`,
    html`<h2 class="heading">Cât ai lua acum la itemii cu variante</h2><p class="note">Cam ${grid.points} din ${grid.max} puncte, după ultimele răspunsuri din fiecare arie. Nota întreagă o afli dintr-o lucrare completă.</p>`
  );

/** O parte a antrenamentului: căsuța din margine se bifează când e gata. */
const step = (done, title, detail) =>
  row(html`<span class="box">${done ? TICK : ""}</span>`, html`<p class="item-title">${title}<span class="sr">${done ? ", gata" : ", de făcut"}</span></p>${detail ? html`<p class="note">${detail}</p>` : ""}`, "row--ruled row--step");

/** Antrenamentul are două părți: zece întrebări și un răspuns scris. */
function trainingToday(plan, doneToday) {
  const quiet = paper ? "button--quiet" : "";
  const top = (body) => row("", body, "row--first");
  if (session && !session.finished) {
    return top(html`<h2 class="title">Ai o serie începută</h2>
      <p>${session.title}, întrebarea ${session.index + 1} din ${session.questions.length}.</p>
      <p class="actions"><a class="button button--main ${quiet}" href="#/sesiune">Continuă seria</a><button class="button button--quiet" type="button" data-act="daily">Începe alta</button></p>`);
  }
  const wrote = writtenToday(progress, today());
  if (doneToday && wrote) {
    return top(html`<h2 class="title">Antrenamentul de azi e gata</h2>
      <p>${describeSeries(plan)}</p>
      <p class="actions"><button class="button button--quiet" type="button" data-act="daily">Încă o serie</button><button class="button button--quiet" type="button" data-act="daily-more">Încă un răspuns scris</button></p>`);
  }
  const mixed = [plan.review, plan.weak, plan.fresh].filter((count) => count > 0).length > 1;
  return html`
    ${top(html`<h2 class="title">Antrenamentul de azi</h2>${progress.log.length === 0 ? html`<p>Aplicația ține minte ce greșești și îți aduce întrebarea înapoi în zilele următoare, apoi tot mai rar, până o știi.</p>` : ""}`)}
    ${step(doneToday, `${doneToday ? SESSION_SIZE : plan.questions.length} întrebări`, doneToday ? "" : `cam 6 minute${mixed ? `: ${describeDaily(plan)}` : ""}`)}
    ${step(wrote, "Un răspuns scris", wrote ? "" : "un item ca la examen, cam 4 minute")}
    ${row("", doneToday
      ? html`<p class="actions"><a class="button button--main ${quiet}" href="#/item">Scrie răspunsul</a><button class="button button--quiet" type="button" data-act="daily">Încă o serie de grilă</button></p>`
      : html`<p class="actions"><button class="button button--main ${quiet}" type="button" data-act="daily">Începe antrenamentul</button></p>`)}`;
}

function showToday() {
  const day = today();
  const plan = buildDailySession(practiceBank(), progress, day);
  const doneToday = (progress.days[day] || [0])[0] >= SESSION_SIZE;
  const left = progress.examDate ? daysBetween(day, progress.examDate) : -1;
  const countsDown = left >= 0 && (progress.gradeFilter === null || progress.gradeFilter === 8);
  const grid = estimateGrid(bank, progress);
  const weak = weakRows(3);

  mount(
    spread(
      html`
      <header class="cover">
        <div class="label">
          <h1 class="label__title" tabindex="-1">Zece la română</h1>
          <p class="label__line"><span>Materia</span>${gradeSelect()}</p>
          ${countsDown ? html`<p class="label__line"><span>Proba de română</span><strong>${left === 0 ? "este azi" : `peste ${formatCount(left, "o zi", "zile")}`}</strong></p>` : ""}
        </div>
      </header>
        ${paper
          ? row("", html`<h2 class="heading">Lucrare neterminată</h2><p>„${paper.paper.title}”, au rămas ${formatTime(paper.remaining / 1000)} pe ceas.</p><p class="actions"><a class="button" href="#/lucrare">Continuă lucrarea</a></p>`)
          : ""}
        ${trainingToday(plan, doneToday)}`,
      html`
        ${row("", html`<h2 class="heading">Săptămâna aceasta</h2>${weekRow()}`)}
        ${weeklyStep()}
        ${grid.points !== null ? gridRow(grid) : ""}
        ${weak.length > 0 ? [row("", html`<h2 class="heading">Unde pierzi puncte acum</h2>`, "row--tight"), weak] : ""}`
    ),
    { tab: "#/" }
  );
}

// ---------------------------------------------------------------------------
// Exersează

const recentMarks = (stats) =>
  stats
    ? html`<span class="recent" role="img" aria-label="Ultimele răspunsuri: ${stats.right} corecte din ${stats.answered}">${stats.recent.slice(-10).map((right) => html`<i class="${right ? "ok" : "no"}"></i>`)}${Array.from({ length: Math.max(0, 10 - stats.recent.length) }, () => html`<i></i>`)}</span>`
    : "";

function showPractice() {
  const available = practiceBank();
  const byTopic = topicStats(available, progress);
  const wrong = available.filter((question) => progress.wrongIds.includes(question.id)).length;
  const open = new Set([...view.querySelectorAll("details[open]")].map((el) => el.dataset.area));

  const area = (category) => {
    const questions = available.filter((question) => question.category === category.id);
    if (questions.length === 0) {
      return row(
        html`<span class="points">0</span>`,
        html`<h3 class="item-title">${category.label}</h3><p class="note">Nimic din această arie până în ${formatGradeLabel(progress.gradeFilter)}.</p>`,
        "row--ruled"
      );
    }
    const topics = lessons.filter((lesson) => questions.some((question) => question.topic === lesson.id));
    const tried = topics.map((lesson) => byTopic[lesson.id]).filter(Boolean);
    const sum = (key) => tried.reduce((total, entry) => total + entry[key], 0);
    return row(
      tried.length > 0 ? html`<span class="points">${sum("right")}/${sum("answered")}<span class="sr"> corecte</span></span>` : "",
      html`<div class="split"><h3 class="item-title">${category.label}</h3>
          <button class="button button--small" type="button" data-act="area" data-id="${category.id}">10 întrebări<span class="sr"> din ${category.label}</span></button></div>
        <p class="note">${category.tagline}. ${formatCount(questions.length, "O întrebare", "întrebări")}.</p>
        <details class="fold" data-area="${category.id}" ${open.has(category.id) ? "open" : ""}><summary>Pe teme</summary>
          <ul class="topics">${topics.map(
            (lesson) => html`<li><button class="link" type="button" data-act="topic" data-id="${lesson.id}">${shortTitle(lesson)}</button>${recentMarks(byTopic[lesson.id])}</li>`
          )}</ul>
        </details>`,
      "row--ruled"
    );
  };

  mount(
    page(
      "Exersează",
      html`
        ${row("", html`<p class="field"><label for="grade">Materia</label>${gradeSelect()}</p>`, "row--tight")}
        ${wrong > 0
          ? row(html`<span class="points points--bad">${wrong}</span>`, html`<div class="split"><h2 class="heading">Reia greșelile</h2><button class="button button--small" type="button" data-act="review">Reia-le</button></div><p class="note">O întrebare iese din listă când îi dai răspunsul corect.</p>`)
          : ""}
        ${row("", html`<h2 class="heading">Grilă</h2>`, "row--tight")}
        ${CATEGORIES.map(area)}`,
      { right: html`
        ${row("", html`<h2 class="heading">Scriere cu barem</h2><p class="note">Scrii, apoi îți dai singur punctele după criteriile de la examen.</p>`, "row--tight row--gap")}
        ${tasks.map((task) => {
          const entry = writing[task.id];
          const started = entry && isAnswered(task.item, entry);
          const status = !started ? "" : entry.done ? `Ultimul punctaj: ${scoreWritten(task.item, entry, entry.marks).earned} din ${task.item.points}` : "Ciornă salvată";
          return row(
            html`<span class="points">${task.item.points}p</span>`,
            html`<h3 class="item-title"><a href="#/scriere/${task.id}">${task.title}</a></h3><p class="note">${task.itemLabel}${status ? html`. <strong>${status}</strong>` : ""}</p>`,
            "row--ruled"
          );
        })}` }
    ),
    { tab: "#/exerseaza", title: "Exersează" }
  );
}

// ---------------------------------------------------------------------------
// Sesiunea de antrenament

function startSession({ kind, title, ref = null, questions }) {
  if (questions.length === 0) return;
  session = {
    kind,
    title,
    ref,
    questions: questions.map((question) => shuffleOptions(question)),
    index: 0,
    score: 0,
    total: questions.length,
    picked: null,
    missed: [],
    finished: false,
  };
  saveSession();
  go("#/sesiune");
}

const startDaily = () =>
  startSession({ kind: "zilnic", title: "Antrenamentul de azi", questions: buildDailySession(practiceBank(), progress, today()).questions });
const startArea = (id) => startSession({ kind: "arie", ref: id, title: areaOf(id).label, questions: buildSession(practiceBank(), id) });
const startTopic = (id) => startSession({ kind: "tema", ref: id, title: topicLabel(id), questions: buildTopicSession(practiceBank(), id, progress) });
const startReview = () => startSession({ kind: "greseli", title: "Reia greșelile", questions: buildReviewSession(practiceBank(), progress.wrongIds) });

/** Variantele ca la examen: litera din margine se încercuiește. */
function optionList(question, { picked = null, reveal = false, act }) {
  return html`<ol class="options">${question.options.map((option, index) => {
    const isPicked = picked === index;
    const isRight = index === question.correctIndex;
    const state = reveal ? (isRight ? "option--right" : isPicked ? "option--wrong" : "option--off") : isPicked ? "option--picked" : "";
    return html`<li><button class="option ${state}" type="button" data-act="${act}" data-index="${index}" data-key="${question.id}-${index}" ${reveal ? "disabled" : ""} aria-pressed="${String(isPicked)}">
      <span class="option__letter">${LETTERS[index]}${isPicked || (reveal && isRight) ? RING : ""}</span>
      <span class="option__text">${option}${reveal && isRight ? html`<span class="sr"> (răspunsul corect)</span>` : ""}${reveal && isPicked && !isRight ? html`<span class="sr"> (ales de tine, greșit)</span>` : ""}</span>
    </button></li>`;
  })}</ol>`;
}

function showSession() {
  if (!session) return redirect("#/");
  if (session.finished) return redirect("#/sesiune/rezultat");
  drawSession();
}

function drawSession(keepScroll = false) {
  const question = session.questions[session.index];
  const answered = session.picked !== null;
  const right = answered && session.picked === question.correctIndex;
  const last = session.index + 1 === session.questions.length;
  const lesson = lessonOf(question.topic);
  mount(
    html`<div class="sheet sheet--focus">
      ${row("", html`<div class="bar"><span>${question.again ? "Încă o dată" : `Întrebarea ${session.index + 1} din ${session.total}`}</span><a href="#/">Închide</a></div>
        <progress class="track" max="${session.questions.length}" value="${session.index + (answered ? 1 : 0)}" aria-label="Progresul seriei"></progress>`, "row--tight")}
      ${row("", html`<h1 class="prompt" tabindex="-1">${promptBlock(question.prompt, answered ? rightOption(question) : "")}</h1>`, "row--tight")}
      ${optionList(question, { picked: session.picked, reveal: answered, act: "answer" })}
      <div>${answered
        ? row(right ? TICK : CROSS, html`<div class="verdict ${right ? "verdict--right" : "verdict--wrong"}" tabindex="-1">
            <p class="verdict__title">${right ? "Corect" : `Greșit. Răspunsul corect este ${LETTERS[question.correctIndex]}.`}</p>
            <p>${question.explanation}</p>
            ${!right && lesson ? html`<p class="links"><a href="#/lectii/${lesson.id}">Citește fișa: ${shortTitle(lesson)}</a></p>` : ""}
            <p class="actions"><button class="button" type="button" data-act="next" data-key="next">${last ? "Vezi rezultatul" : "Următoarea"}</button></p>
          </div>`)
        : ""}</div>
    </div>`,
    { chrome: false, title: session.title, keepScroll }
  );
  if (answered) {
    const next = view.querySelector('[data-act="next"]');
    // Focusul merge pe verdict, ca un cititor de ecran să-l citească; Enter trece mai departe.
    view.querySelector(".verdict").focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
}

function answerSession(index) {
  if (!session || session.picked !== null) return;
  const question = session.questions[session.index];
  const right = index === question.correctIndex;
  session.picked = index;
  // O reluare din aceeași serie nu contează la scor și nici nu mută data
  // următoarei întâlniri: răspunsul e încă proaspăt.
  if (!question.again) {
    save(recordPractice(progress, question.id, right, today()));
    if (right) session.score += 1;
    else {
      session.missed.push(question.id);
      if (session.kind !== "greseli") session.questions.push({ ...shuffleOptions(questionById.get(question.id)), again: true });
    }
  }
  saveSession();
  drawSession(true);
}

function nextQuestion() {
  if (!session || session.picked === null) return;
  session.index += 1;
  session.picked = null;
  if (session.index >= session.questions.length) {
    session.finished = true;
    if (session.kind === "arie") save(recordSessionEnd(progress, session.ref, session.score));
    saveSession();
    redirect("#/sesiune/rezultat");
    return;
  }
  saveSession();
  drawSession();
}

function showSummary() {
  if (!session || !session.finished) return redirect("#/");
  const missed = session.missed.map((id) => questionById.get(id)).filter(Boolean);
  const again = { zilnic: ["daily", "Încă o serie"], arie: ["area", "Încă o serie"], tema: ["topic", "Încă o serie"], greseli: ["review", "Reia ce a rămas"] }[session.kind];
  const writeNext = session.kind === "zilnic" && !writtenToday(progress, today());
  const canRepeat = session.kind !== "greseli" || progress.wrongIds.length > 0;
  mount(
    page(
      session.title,
      html`
        ${row("", html`<p class="score"><span class="mark mark--big"><span>${session.score}/${session.total}</span>${RING}</span></p>
          <p>${buildSummaryMessage(session.score, session.total)}</p>
          ${writeNext ? html`<p>A doua parte a antrenamentului: un răspuns scris, ca la examen, cam 4 minute.</p><p class="actions"><a class="button" href="#/item">Scrie răspunsul</a><a class="button button--quiet" href="#/">Mai târziu</a></p>` : html`<p class="actions">${canRepeat ? html`<button class="button" type="button" data-act="${again[0]}" data-id="${session.ref || ""}">${again[1]}</button>` : ""}<a class="button button--quiet" href="#/">Gata pe azi</a></p>`}`)}
        ${missed.length > 0
          ? [
              row("", html`<h2 class="heading">De ținut minte</h2><p class="note">Întrebările acestea revin în antrenamentele următoare.</p>`, "row--tight"),
              missed.map((question) =>
                row(CROSS, html`<p class="review__prompt">${question.prompt}</p><p class="review__right">${question.options[question.correctIndex]}</p><p>${question.explanation}</p>
                  ${lessonOf(question.topic) ? html`<p class="links"><a href="#/lectii/${question.topic}">Citește fișa: ${topicLabel(question.topic)}</a></p>` : ""}`, "row--ruled")
              ),
            ]
          : ""}`
    ),
    { title: "Rezultat" }
  );
}

// ---------------------------------------------------------------------------
// Lecții

function showLessons() {
  const visible = practiceLessons();
  const hidden = lessons.length - visible.length;
  const group = (category) => {
    const items = visible.filter((lesson) => lesson.theme === category.id);
    if (items.length === 0) return "";
    return [
      row("", html`<h2 class="heading">${category.label}</h2>`, "row--tight row--gap"),
      items.map((lesson) => {
        const best = progress.lessons[lesson.id];
        return row(
          best ? (best.bestScore === LESSON_QUIZ_SIZE ? TICK : html`<span class="points">${best.bestScore}/${LESSON_QUIZ_SIZE}</span>`) : "",
          html`<h3 class="item-title"><a href="#/lectii/${lesson.id}">${shortTitle(lesson)}</a></h3>
            <p class="note">${formatGradeBadge(lesson.grades)}, ${lesson.readingMinutes} minute de citit<span class="sr">. ${describeLessonProgress(progress, lesson.id)}</span></p>`,
          "row--ruled"
        );
      }),
    ];
  };
  mount(
    page(
      "Lecții",
      html`
        ${row("", html`<p class="field"><label for="grade">Materia</label>${gradeSelect()}</p>${hidden > 0 ? html`<p class="note">${hidden === 1 ? "O fișă este ascunsă" : `${formatCount(hidden, "", "fișe")} sunt ascunse`} de filtru.</p>` : ""}`, "row--tight")}
        ${CATEGORIES.slice(0, 2).map(group)}`,
      { right: CATEGORIES.slice(2).map(group), lead: "Fișe scurte: regula, tabelul, capcanele, trei întrebări." }
    ),
    { tab: "#/lectii", title: "Lecții" }
  );
}

const lessonTable = (table) => html`<div class="table ${table.headers.length > 2 ? "table--stack" : ""}" tabindex="0" role="region" aria-label="${table.caption}"><table role="table">
  <caption>${table.caption}</caption>
  <thead role="rowgroup"><tr role="row">${table.headers.map((header) => html`<th role="columnheader" scope="col">${header}</th>`)}</tr></thead>
  <tbody role="rowgroup">${table.rows.map((cells) => html`<tr role="row">${cells.map((cell, i) => html`<td role="cell" data-label="${table.headers[i]}">${cell}</td>`)}</tr>`)}</tbody>
</table></div>`;

/** „reflexiv: se, își, sine”: termenul din față se vede dintr-o privire. */
function withLead(text) {
  const match = text.match(/^([^:„”.?]{2,34}):( .+)$/s);
  return match ? html`<strong>${match[1]}</strong>:${match[2]}` : text;
}

function showLesson(id) {
  const lesson = lessonOf(id);
  if (!lesson) return redirect("#/lectii");
  if (!lessonQuiz || lessonQuiz.id !== id) {
    lessonQuiz = { id, questions: lesson.quiz.map((question) => shuffleOptions(question)), index: 0, score: 0, picked: null, done: false };
  }
  const order = practiceLessons();
  const next = order[order.findIndex((entry) => entry.id === id) + 1];
  const inSession = session && !session.finished;
  const canPractice = practiceBank().some((question) => question.topic === id);
  mount(
    page(
      shortTitle(lesson),
      html`
        ${inSession ? row("", html`<p class="actions"><a class="button" href="#/sesiune">Înapoi la întrebări</a></p>`, "row--tight") : ""}
        ${lesson.sections.map((section) =>
          row("", html`<h2 class="heading">${section.heading}</h2>
            ${(section.paragraphs || []).map((text) => html`<p>${text}</p>`)}
            ${section.bullets ? html`<ul class="bullets">${section.bullets.map((item) => html`<li>${withLead(item)}</li>`)}</ul>` : ""}
            ${section.table ? lessonTable(section.table) : ""}`)
        )}
        ${row(html`<span class="bang" aria-hidden="true">!</span>`, html`<h2 class="heading heading--red">Capcane</h2><ul class="bullets">${lesson.traps.map((trap) => html`<li>${trap}</li>`)}</ul>`, "row--traps")}
        <section id="lesson-quiz" aria-label="Verifică-te"></section>
        ${row("", html`<p class="actions">${canPractice ? html`<button class="button" type="button" data-act="topic" data-id="${id}">Exersează tema</button>` : ""}<button class="button button--quiet" type="button" data-act="print-lesson" data-id="${id}">Printează fișa</button></p>
          ${next ? html`<p class="links"><a href="#/lectii/${next.id}">Fișa următoare: ${shortTitle(next)}</a></p>` : ""}`)}`,
      { back: { href: "#/lectii", label: "lecții" }, lead: lesson.intro }
    ),
    { tab: "#/lectii", title: shortTitle(lesson) }
  );
  drawLessonQuiz();
}

function drawLessonQuiz() {
  const quiz = lessonQuiz;
  if (quiz.done) {
    patch("#lesson-quiz", row(html`<span class="points">${quiz.score}/${quiz.questions.length}</span>`, html`<h2 class="heading">Verifică-te</h2>
      <p>${quiz.score === quiz.questions.length ? "Toate corecte. Poți trece mai departe." : "Recitește capcanele, apoi mai încearcă o dată."}</p>
      <p class="actions"><button class="button button--quiet" type="button" data-act="lesson-again">Refă verificarea</button></p>`));
    return;
  }
  const question = quiz.questions[quiz.index];
  const answered = quiz.picked !== null;
  const right = quiz.picked === question.correctIndex;
  patch("#lesson-quiz", html`
    ${row("", html`<h2 class="heading">Verifică-te: întrebarea ${quiz.index + 1} din ${quiz.questions.length}</h2><p class="prompt prompt--small">${promptBlock(question.prompt, answered ? rightOption(question) : "")}</p>`, "row--tight")}
    ${optionList(question, { picked: quiz.picked, reveal: answered, act: "lesson-answer" })}
    <div>${answered ? row(right ? TICK : CROSS, html`<div class="verdict ${right ? "verdict--right" : "verdict--wrong"}" tabindex="-1"><p class="verdict__title">${right ? "Corect" : `Greșit. Răspunsul corect este ${LETTERS[question.correctIndex]}.`}</p><p>${question.explanation}</p>
      <p class="actions"><button class="button" type="button" data-act="lesson-next">${quiz.index + 1 === quiz.questions.length ? "Vezi rezultatul" : "Următoarea"}</button></p></div>`) : ""}</div>`);
  if (answered) view.querySelector("#lesson-quiz .verdict").focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------
// Texte și răspunsuri scrise

const textBlock = (text) => html`<article class="text ${text.verse ? "text--verse" : ""}">
  <h3 class="text__title">${text.title}</h3>
  ${text.paragraphs.map((paragraph) => html`<p>${lines(paragraph)}</p>`)}
  ${text.note ? html`<p class="text__note">${text.note}</p>` : ""}
</article>`;

function limitLabel(item) {
  if (item.maxWords) return `între ${item.minWords} și ${item.maxWords} de cuvinte`;
  if (item.minWords) return `minimum ${item.minWords} de cuvinte`;
  if (item.minSentences) return `minimum ${item.minSentences === 2 ? "două" : item.minSentences} enunțuri`;
  return "";
}

function wordLine(item, answer) {
  const { words, enough } = wordCheck(item, answer);
  const limit = limitLabel(item);
  return html`<span class="${item.minWords && enough ? "ok-text" : ""}">${formatCount(words, "un cuvânt", "cuvinte")}</span>${limit ? html`, cerut: ${limit}` : ""}`;
}

/** Foaia dictando. Se poate scrie și pe hârtie, ca la examen. */
function writingField(item, answer = {}) {
  return html`
    ${item.bullets ? html`<ul class="bullets">${item.bullets.map((bullet) => html`<li>${bullet}</li>`)}</ul>` : ""}
    <label class="check"><input type="checkbox" data-change="on-paper" data-id="${item.id}" ${answer.onPaper ? "checked" : ""} /> Scriu pe foaie, ca la examen</label>
    ${answer.onPaper
      ? item.minWords
        ? html`<p class="field"><label for="words-${item.id}">Câte cuvinte ai scris</label><input id="words-${item.id}" class="input input--short" type="number" min="0" max="999" inputmode="numeric" data-input="words" data-id="${item.id}" value="${answer.words || ""}" /></p>`
        : ""
      : html`<textarea class="ruled ${item.type === "essay" ? "ruled--long" : ""}" data-input="text" data-id="${item.id}" aria-label="Răspunsul tău" spellcheck="false" autocapitalize="sentences" placeholder="Scrie aici">${answer.text || ""}</textarea>
        <p class="note" data-count="${item.id}">${wordLine(item, answer)}</p>`}`;
}

/** Baremul: criteriile, fiecare cu punctele lui, bifate de copil sau de un adult. */
function baremField(item, answer, marks = [], scope) {
  const score = scoreWritten(item, answer, marks);
  if (score.blank) return html`<p class="note">Fără răspuns: 0 puncte.</p>`;
  const criteria = criteriaOf(item);
  const uncounted = lacksWordCount(item, answer);
  return html`<fieldset class="barem"><legend>Cât primești pentru fiecare criteriu?</legend>
    ${answer.onPaper && item.minWords ? html`<p class="field"><label for="count-${item.id}">Câte cuvinte ai pe foaie</label><input id="count-${item.id}" class="input input--short" type="number" min="0" max="999" inputmode="numeric" data-change="barem-words" data-scope="${scope}" data-id="${item.id}" data-key="count-${item.id}" value="${answer.words || ""}" /></p>` : ""}
    ${uncounted ? html`<p class="problem">Numără cuvintele de pe foaie și scrie câte sunt. Fără număr, punctele care depind de lungime rămân 0.</p>` : ""}
    ${criteria.map((criterion, index) => {
      if (criterion.auto === "words") {
        return html`<div class="barem__row"><span>${criterion.label} ${uncounted ? "" : html`<em class="note">(ai ${score.words})</em>`}</span><strong class="barem__auto">${score.points[index]}p</strong></div>`;
      }
      const locked = (criterion.needsWords && !score.enough) || !meetsNeeds(criterion, marks);
      const steps = criterion.partial ? Array.from({ length: criterion.points + 1 }, (_, step) => step) : [0, criterion.points];
      const value = Number.isInteger(marks[index]) ? marks[index] : null;
      return html`<div class="barem__row ${locked ? "barem__row--locked" : ""}" role="radiogroup" aria-label="${criterion.label}">
        <span>${criterion.label}</span>
        <span class="steps">${steps.map((step) => html`<label class="step"><input type="radio" name="${scope}-${item.id}-${index}" value="${step}" data-change="mark" data-scope="${scope}" data-id="${item.id}" data-criterion="${index}" data-key="${scope}-${item.id}-${index}-${step}" ${!locked && value === step ? "checked" : ""} ${locked ? "disabled" : ""} /><span>${step}p</span></label>`)}</span>
      </div>`;
    })}
    ${criteria.some((criterion) => criterion.needs) ? html`<p class="note">Punctul „Nicio greșeală” se dă doar dacă ambele cerințe dinaintea lui sunt îndeplinite.</p>` : ""}
    ${criteria.some((criterion) => criterion.needsWords) && !score.enough && !uncounted ? html`<p class="note">Cele 8 puncte pentru redactare se acordă doar de la 150 de cuvinte în sus.</p>` : ""}
  </fieldset>`;
}

function showWriting(id) {
  const task = tasks.find((entry) => entry.id === id);
  if (!task) return redirect("#/exerseaza");
  const model = models.find((entry) => entry.id === task.source.model);
  const entry = (writing[id] = writing[id] || { text: "", onPaper: false, words: 0, marks: [], done: false });
  mount(
    page(
      task.title,
      html`<div class="desk">
        <div class="desk__texts">${task.source.texts.map((index) => row("", textBlock({ ...model.texts[index], title: model.texts[index].title }), "row--tight"))}</div>
        <div class="desk__work">
          ${row(html`<span class="points">${task.item.points}p</span>`, html`<p class="prompt prompt--small">${task.item.prompt}</p>
            <details class="fold"><summary>Schelet de răspuns</summary><ol class="skeleton">${task.steps.map((step) => html`<li>${step}</li>`)}</ol><p class="links"><a href="#/lectii/${task.lesson}">Fișa: ${topicLabel(task.lesson)}</a></p></details>`)}
          <div id="writing"></div>
        </div>
      </div>`,
      { back: { href: "#/exerseaza", label: "exerciții" } }
    ),
    { tab: "#/exerseaza", title: task.title }
  );
  view.querySelector(".sheet").classList.add("sheet--wide");
  drawWriting(task, entry);
}

function drawWriting(task, entry) {
  if (!entry.done) {
    patch("#writing", row("", html`${writingField(task.item, entry)}
      <p class="actions"><button class="button" type="button" data-act="writing-done" data-id="${task.id}">Am terminat, arată baremul</button></p>
      <p class="problem" id="writing-problem" role="alert"></p>`));
    return;
  }
  const score = scoreWritten(task.item, entry, entry.marks);
  patch("#writing", html`
    ${row("", html`<h2 class="heading">Răspunsul tău</h2>${entry.onPaper ? html`<p class="note">Scris pe foaie.</p>` : html`<div class="own">${paragraphs(entry.text)}</div>`}`)}
    ${row(html`<span class="points points--red" aria-live="polite">${score.earned}/${task.item.points}</span>`, html`<h2 class="heading heading--red">Baremul</h2>${baremField(task.item, entry, entry.marks, "scriere")}`)}
    ${row("", html`<details class="fold"><summary>Un răspuns care ar lua punctaj maxim</summary><div class="own">${paragraphs(task.item.model)}</div></details>
      <p class="actions"><button class="button button--quiet" type="button" data-act="writing-edit" data-id="${task.id}">Corectează textul</button><button class="button button--quiet" type="button" data-act="writing-new" data-id="${task.id}">Ia-o de la capăt</button></p>`)}`);
}

// ---------------------------------------------------------------------------
// Răspunsul scris din antrenamentul zilei

function newDaily() {
  const entry = pickDailyItem(dailyItems, progress, today());
  daily = entry ? { id: entry.id, day: today(), item: prepareItem(entry.item), answer: null, marks: [], done: false } : null;
  saveDaily();
}

function showDaily() {
  // Un răspuns început ieri se termină azi; unul neatins sau corectat face loc altuia.
  if (!daily || (daily.day !== today() && (daily.done || daily.answer === null))) newDaily();
  if (!daily) return redirect("#/");
  const entry = dailyItems.find((candidate) => candidate.id === daily.id);
  mount(
    html`<div class="sheet sheet--focus">
      ${row("", html`<div class="bar"><h1 class="bar__title" tabindex="-1">Un răspuns scris</h1><a href="#/">Închide</a></div>`, "row--tight")}
      ${entry.text ? row("", textBlock(entry.text), "row--tight") : ""}
      <div id="daily"></div>
    </div>`,
    { chrome: false, title: "Un răspuns scris" }
  );
  drawDaily();
}

function drawDaily() {
  const { item, answer, marks, done, id } = daily;
  const entry = dailyItems.find((candidate) => candidate.id === id);
  if (!done) {
    patch("#daily", html`
      ${row(html`<span class="points">${item.points}p</span>`, html`<p class="text__label">${entry.label}</p><p class="prompt prompt--small">${item.prompt}</p>${limitLabel(item) && !item.minWords ? html`<p class="note">Cerut: ${limitLabel(item)}.</p>` : ""}`, "row--tight")}
      ${itemField(item, answer ?? undefined)}
      ${row("", html`<p class="actions"><button class="button" type="button" data-act="daily-check">${isWritten(item) ? "Am terminat, arată baremul" : "Verifică"}</button></p><p class="problem" id="daily-problem" role="alert"></p>`)}`);
    return;
  }
  const waiting = isWritten(item) && needsMarks(item, answer, marks);
  patch("#daily", html`
    ${gradedItem(item, answer, marks, null, "item")}
    ${row("", html`${waiting ? html`<p class="note">Compară cu răspunsul model, apoi dă-ți punctele.</p>` : ""}
      ${isWritten(item) ? html`<p class="links"><a href="#/lectii/${entry.topic}">Citește fișa: ${topicLabel(entry.topic)}</a></p>` : ""}
      <p class="actions"><a class="button ${waiting ? "button--quiet" : ""}" href="#/">Gata pe azi</a><button class="button button--quiet" type="button" data-act="daily-more">Încă un răspuns scris</button></p>`)}`);
}

function recordDaily() {
  saveDaily();
  save(recordWritten(progress, daily.id, scoreItem(daily.item, daily.answer, daily.marks), daily.item.points, today()));
}

// ---------------------------------------------------------------------------
// Examen: lista de lucrări

function catalogue() {
  return [
    ...papers.map((entry) => ({ ...fullPaper(entry), about: `${entry.subtitle}, 2 ore` })),
    ...models.map((entry) => ({ ...gridPaper(entry), about: `doar grilă, ${entry.minutes} de minute` })),
  ];
}

/** O lucrare cu baremul neterminat nu are încă notă, deci nici „cea mai bună notă”. */
function bestOf(id) {
  const runs = progress.history.filter((entry) => entry.id.startsWith(`${id}-`));
  const final = runs.filter((entry) => !entry.pending);
  if (runs.length > 0 && final.length === 0) return null;
  return final.length > 0 ? { bestPoints: Math.max(...final.map((entry) => entry.points)) } : progress.models[id];
}

function marksTable() {
  if (progress.history.length === 0) return "";
  return html`${row("", html`<h2 class="heading">Carnetul de note</h2>`, "row--tight row--gap")}
    ${progress.history.slice().reverse().slice(0, 12).map((entry) => {
      const mark = paperMark(entry.points, entry.max, entry.kind !== "simulare");
      const kept = graded.some((sheet) => sheet.runId === entry.id);
      const title = kept ? html`<a href="#/lucrare/barem/${entry.id}">${entry.title}</a>` : entry.title;
      const status = !entry.pending
        ? `${entry.points} din ${entry.max} de puncte`
        : kept
          ? "fără notă încă: dă-ți punctele la răspunsurile scrise"
          : "fără notă, baremul nu a fost terminat";
      return row(entry.pending ? "" : html`<span class="mark mark--small">${comma(mark)}</span>`, html`<h3 class="item-title">${title}</h3><p class="note">${formatDay(entry.day)}, ${status}</p>`, "row--ruled");
    })}`;
}

function showExams() {
  const list = catalogue();
  const toMark = graded.slice().reverse().find((sheet) => computePaperResult(sheet.paper, sheet.answers, sheet.marks).toGrade > 0);
  const card = (entry) => {
    const best = bestOf(entry.id);
    return row(
      best ? html`<span class="mark mark--best"><span>${comma(paperMark(best.bestPoints, 100, true))}</span>${RING}</span>` : "",
      html`<h3 class="item-title"><a href="#/examen/${entry.id}">${entry.title}</a></h3><p class="note">${entry.about}${best ? html`. Cea mai bună notă: ${comma(paperMark(best.bestPoints, 100, true))}` : ""}</p>`,
      "row--ruled"
    );
  };
  mount(
    page(
      "Examen",
      html`
        ${paper
          ? row("", html`<h2 class="heading">Lucrare neterminată</h2><p>„${paper.paper.title}”, au rămas ${formatTime(paper.remaining / 1000)} pe ceas.</p><p class="actions"><a class="button" href="#/lucrare">Continuă lucrarea</a></p>`)
          : ""}
        ${toMark ? row("", html`<h2 class="heading">Lucrare fără notă</h2><p>„${toMark.paper.title}” așteaptă punctele la răspunsurile scrise.</p><p class="actions"><a class="button ${paper ? "button--quiet" : ""}" href="#/lucrare/barem/${toMark.runId}">Deschide baremul</a></p>`) : ""}
        ${row("", html`<h2 class="heading">Lucrări complete</h2><p class="note">Pe structura modelului oficial pentru 2027: 17 itemi și compunerea, în 2 ore.</p>`, "row--tight")}
        ${list.filter((entry) => entry.kind === "completa").map(card)}
        ${row("", html`<h2 class="heading">Lucrări scurte</h2><p class="note">Numai grilă, corectate pe loc.</p>`, "row--tight row--gap")}
        ${list.filter((entry) => entry.kind === "grila").map(card)}
        ${row(
          progress.exam.runs > 0 ? html`<span class="points">${progress.exam.bestScore}/${EXAM_SIZE}</span>` : "",
          html`<h3 class="item-title"><a href="#/examen/simulare">Simulare rapidă</a></h3><p class="note">${EXAM_SIZE} de întrebări din toată materia, ${EXAM_MINUTES} de minute</p>`,
          "row--ruled"
        )}`,
      { right: html`
        ${marksTable()}
        ${row("", html`<h2 class="heading">Cum se dă nota</h2>
          <dl class="structure">
            <div><dt>Subiectul I, Partea I</dt><dd>38p</dd><dd class="note">Două texte: înțelegere, comparație, opinie</dd></div>
            <div><dt>Subiectul I, Partea a II-a</dt><dd>32p</dd><dd class="note">Limba română: gramatică, vocabular, forme corecte</dd></div>
            <div><dt>Subiectul al II-lea</dt><dd>20p</dd><dd class="note">Compunere de minimum 150 de cuvinte</dd></div>
            <div><dt>Din oficiu</dt><dd>10p</dd><dd class="note">Nota este totalul împărțit la 10</dd></div>
          </dl>`, "row--gap")}` }
    ),
    { tab: "#/examen", title: "Examen" }
  );
}

function findPaper(id) {
  if (id === "simulare") return simulationPaper(bank);
  return catalogue().find((entry) => entry.id === id);
}

function showPaperIntro(id) {
  const entry = findPaper(id);
  if (!entry) return redirect("#/examen");
  const items = paperItems(entry);
  const replaces = Boolean(paper);
  mount(
    page(
      entry.title,
      html`
        ${row("", html`<ul class="bullets">
          <li>${formatCount(items.length, "un item", "itemi")}, ${entry.minutes} de minute.</li>
          <li>Nu afli pe parcurs ce ai greșit. Baremul apare după ce predai.</li>
          ${entry.kind === "completa" ? html`<li>Partea de grilă se corectează singură. La răspunsurile scrise dai tu punctele, după barem, sau rogi un adult.</li><li>Răspunsurile lungi le poți scrie pe foaie, ca la examen.</li>` : ""}
          <li>Dacă închizi pagina, ceasul se oprește și reiei de unde ai rămas.</li>
        </ul>
        ${replaces ? html`<p class="problem">Ai deja o lucrare începută: „${paper.paper.title}”. Dacă o începi pe aceasta, cealaltă se șterge.</p>` : ""}
        <p class="actions"><button class="button" type="button" data-act="paper-start" data-id="${id}">Începe lucrarea</button>
          ${replaces ? html`<a class="button button--quiet" href="#/lucrare">Continuă-o pe cea începută</a>` : ""}
          ${entry.kind === "completa" ? html`<button class="button button--quiet" type="button" data-act="print-paper" data-id="${id}">Printează lucrarea</button>` : ""}</p>`)}`,
      { back: { href: "#/examen", label: "examen" } }
    ),
    { tab: "#/examen", title: entry.title }
  );
}

// ---------------------------------------------------------------------------
// Lucrarea

const TAB = Math.random().toString(36).slice(2);
let clock = null;
let lastTick = 0;

function stopClock() {
  if (clock !== null) {
    clearInterval(clock);
    clock = null;
    if (paper) savePaper();
  }
}

function startPaper(id) {
  const entry = findPaper(id);
  if (!entry) return;
  paper = {
    runId: `${id}-${Date.now()}`,
    paper: preparePaper(entry),
    answers: {},
    marks: {},
    index: 0,
    remaining: entry.minutes * 60000,
  };
  savePaper();
  go("#/lucrare");
}

function tick() {
  const now = Date.now();
  const elapsed = now - lastTick;
  lastTick = now;
  // Un salt mare înseamnă calculator adormit, nu timp lucrat: ceasul așteaptă.
  if (elapsed < 90000) paper.remaining -= elapsed;
  if (paper.remaining <= 0) {
    paper.remaining = 0;
    submitPaper();
    return;
  }
  const label = view.querySelector("#clock");
  if (label) {
    label.textContent = formatTime(Math.ceil(paper.remaining / 1000));
    label.classList.toggle("clock--low", paper.remaining < 300000);
  }
  if (Math.floor(paper.remaining / 1000) % 5 === 0) savePaper();
}

const SUBMIT_LABEL = html`Predă<span class="wide">&nbsp;lucrarea</span>`;

function showPaper() {
  if (!paper) return redirect("#/examen");
  const { texts, title } = paper.paper;
  // Ultima filă care deschide lucrarea o ține; cealaltă se oprește (vezi syncTabs).
  paper.owner = TAB;
  savePaper();
  mount(
    html`<div class="sheet ${texts.length > 0 ? "sheet--wide" : ""} sheet--focus">
      ${row("", html`<h1 class="sr" tabindex="-1">${title}</h1><div class="bar bar--exam"><span id="clock" class="clock" role="timer">${formatTime(Math.ceil(paper.remaining / 1000))}</span><a href="#/examen">Pauză</a><button class="button button--small" type="button" data-act="paper-submit">${SUBMIT_LABEL}</button></div>`, "row--tight row--sticky")}
      <div class="${texts.length > 0 ? "desk" : ""}">
        ${texts.length > 0
          ? html`<div class="desk__texts">${row("", html`<details class="fold fold--texts" open><summary>Citește textele</summary>${texts.map((text) => html`<p class="text__label">${text.label}</p>${textBlock(text)}`)}</details>`, "row--tight")}</div>`
          : ""}
        <div class="desk__work" id="item"></div>
      </div>
    </div>`,
    { chrome: false, title }
  );
  // Pe telefon, textele deschise ar împinge itemul sub ecran.
  if (window.innerWidth < 960) view.querySelector(".fold--texts")?.removeAttribute("open");
  drawItem();
  lastTick = Date.now();
  clock = setInterval(tick, 1000);
}

function itemNav(items) {
  return html`<ol class="items" aria-label="Itemii lucrării">${items.map((item, index) => {
    const done = isAnswered(item, paper.answers[item.id]);
    return html`<li><button type="button" class="items__one ${done ? "items__one--done" : ""}" data-act="paper-go" data-index="${index}" data-key="nav-${index}" ${index === paper.index ? html`aria-current="step"` : ""} aria-label="Itemul ${index + 1}, ${done ? "completat" : "necompletat"}">${index + 1}</button></li>`;
  })}</ol>`;
}

const template = (item, slot) => item.template.split("___").map((part, index) => html`${index > 0 ? slot(index - 1) : ""}${part}`);

function itemField(item, answer) {
  const given = Array.isArray(answer) ? answer : [];
  switch (item.type) {
    case "choice":
      return optionList(item, { picked: answer ?? null, act: "paper-choice" });
    case "gaps":
      return row("", html`<p class="fill">${template(item, (i) => html`<input class="input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" data-input="part" data-index="${i}" value="${given[i] || ""}" aria-label="Spațiul ${i + 1}" />`)}</p>`);
    case "truefalse":
      return item.statements.map((statement, i) =>
        html`${i === 0 || item.statements[i - 1].group !== statement.group ? row("", html`<p class="text__label">${statement.group}</p>`, "row--tight") : ""}
          ${row("", html`<div class="split split--always" role="radiogroup" aria-label="${statement.text}"><span>${statement.text}</span><span class="steps">${[true, false].map((value) => html`<label class="step"><input type="radio" name="${item.id}-${i}" data-change="part" data-index="${i}" data-kind="bool" value="${String(value)}" ${given[i] === value ? "checked" : ""} /><span>${value ? "Adevărat" : "Fals"}</span></label>`)}</span></div>`, "row--ruled")}`
      );
    case "match":
      return item.rows.map((entry, i) =>
        row("", html`<div class="split"><label for="${item.id}-${i}">„${entry.label}”</label><select id="${item.id}-${i}" data-change="part" data-index="${i}"><option value="">Alege</option>${item.choices.map((choice) => html`<option ${given[i] === choice ? "selected" : ""}>${choice}</option>`)}</select></div>`, "row--ruled")
      );
    case "forms":
      return row("", html`<p class="fill">${template(item, (i) => html`<span class="pair" role="radiogroup" aria-label="Forma ${i + 1}">${item.pairs[i].map((form, k) => html`<label class="step"><input type="radio" name="${item.id}-${i}" data-change="part" data-index="${i}" data-kind="number" value="${k}" ${given[i] === k ? "checked" : ""} /><span>${form}</span></label>`)}</span>`)}</p>`);
    default:
      return row("", writingField(item, answer));
  }
}

function drawItem() {
  const items = paperItems(paper.paper);
  const item = items[paper.index];
  // „Predă oricum” e valabil doar cât se vede avertismentul lui.
  const armed = view.querySelector('.bar [data-act="paper-submit"][data-sure]');
  if (armed) {
    delete armed.dataset.sure;
    armed.innerHTML = render(SUBMIT_LABEL);
  }
  patch("#item", html`
    ${row("", itemNav(items), "row--tight")}
    ${row(html`<span class="points">${paper.paper.bonus ? `${item.points}p` : `${paper.index + 1}`}</span>`, html`<p class="text__label">${item.section}, itemul ${paper.index + 1} din ${items.length}</p><p class="prompt prompt--small">${item.type === "choice" ? promptBlock(item.prompt) : item.prompt}</p>`, "row--tight")}
    ${itemField(item, paper.answers[item.id])}
    ${row("", html`<p class="actions"><button class="button button--quiet" type="button" data-act="paper-prev" data-key="prev" ${paper.index === 0 ? "disabled" : ""}>Înapoi</button><button class="button" type="button" data-act="${paper.index === items.length - 1 ? "paper-submit" : "paper-next"}" data-key="next">${paper.index === items.length - 1 ? "Predă lucrarea" : "Următorul item"}</button></p><p class="problem" id="submit-problem" role="alert"></p>`)}`);
}

function moveTo(index) {
  const count = paperItems(paper.paper).length;
  if (index < 0 || index >= count) return;
  paper.index = index;
  savePaper();
  drawItem();
  const top = view.querySelector("#item").getBoundingClientRect().top;
  if (top < 0) window.scrollBy({ top: top - 72 });
}

function requestSubmit(button) {
  const items = paperItems(paper.paper);
  const blank = items.filter((item) => !isAnswered(item, paper.answers[item.id]));
  if (blank.length > 0 && button.dataset.sure !== "yes") {
    const names = blank.slice(0, 6).map((item) => items.indexOf(item) + 1).join(", ");
    const message = view.querySelector("#submit-problem");
    message.textContent = `${blank.length === 1 ? "Un item nu este completat" : `${formatCount(blank.length, "", "itemi")} nu sunt completați`}: ${names}${blank.length > 6 ? " și alții" : ""}. Apasă din nou ca să predai așa.`;
    message.scrollIntoView({ block: "nearest" });
    view.querySelectorAll('[data-act="paper-submit"]').forEach((el) => {
      el.dataset.sure = "yes";
      el.textContent = "Predă oricum";
    });
    return;
  }
  submitPaper();
}

function submitPaper() {
  const sheet = paper;
  const items = paperItems(sheet.paper);
  stopClock();
  if (sheet.paper.kind === "simulare") {
    for (const item of items) {
      if (Number.isInteger(sheet.answers[item.id])) save(recordPractice(progress, item.id, sheet.answers[item.id] === item.correctIndex, today()));
    }
    save(recordExamRun(progress, computeExamResult(items, sheet.answers)));
  } else {
    save(recordModelRun(progress, sheet.paper.id, computePaperResult(sheet.paper, sheet.answers)));
  }
  graded = keepGraded(graded, sheet);
  saveGraded();
  paper = null;
  savePaper();
  recordMark(sheet);
  redirect(`#/lucrare/barem/${sheet.runId}`);
}

/** Ține nota din carnet la zi cu punctele date la barem. */
function recordMark({ paper: sheet, answers, marks, runId }) {
  const result = computePaperResult(sheet, answers, marks);
  const existing = progress.history.find((entry) => entry.id === runId);
  let next = saveToHistory(progress, {
    id: runId,
    kind: sheet.kind,
    title: sheet.title,
    day: existing ? existing.day : today(),
    points: result.points,
    max: result.max,
    pending: result.toGrade > 0,
  });
  if (sheet.kind === "completa") {
    // Cel mai bun punctaj se recalculează din carnet, ca o bifă retrasă la barem să nu rămână contorizată.
    const best = Math.max(...next.history.filter((entry) => entry.id.startsWith(`${sheet.id}-`)).map((entry) => entry.points));
    next = { ...next, models: { ...next.models, [sheet.id]: { ...next.models[sheet.id], bestPoints: best } } };
  }
  save(next);
}

const yesNo = (value) => (value === true ? "adevărat" : value === false ? "fals" : "necompletat");

function answerReview(item, answer) {
  const parts = checkParts(item, answer);
  const given = Array.isArray(answer) ? answer : [];
  const line = (ok, label, mine, right) =>
    html`<li class="${ok ? "review__ok" : "review__no"}">${label ? html`${label}: ` : ""}${ok ? html`<strong>${mine}</strong>` : html`${mine && mine !== "necompletat" ? html`<s>${mine}</s>` : html`<span class="note">necompletat,</span>`} <strong>${right}</strong>`}</li>`;
  switch (item.type) {
    case "choice": {
      const right = `${LETTERS[item.correctIndex]}. ${item.options[item.correctIndex]}`;
      const mine = Number.isInteger(answer) ? `${LETTERS[answer]}. ${item.options[answer]}` : "";
      return html`<ul class="review">${line(parts[0], "", mine, right)}</ul>`;
    }
    case "gaps":
      return html`<ul class="review">${parts.map((ok, i) => line(ok, `Spațiul ${i + 1}`, given[i], item.answers[i][0]))}</ul>`;
    case "truefalse":
      return html`<ul class="review">${parts.map((ok, i) => line(ok, item.statements[i].text.replace(/\.$/, ""), yesNo(given[i]), yesNo(item.statements[i].answer)))}</ul>`;
    case "match":
      return html`<ul class="review">${parts.map((ok, i) => line(ok, `„${item.rows[i].label}”`, given[i], item.rows[i].answer))}</ul>`;
    case "forms":
      // Forma se învață în propoziția ei, nu dintr-o listă de cuvinte.
      return html`<p class="review">${template(item, (i) =>
        parts[i]
          ? html`<span class="review__ok"><strong>${item.pairs[i][given[i]]}</strong></span>`
          : html`<span class="review__no">${Number.isInteger(given[i]) ? html`<s>${item.pairs[i][given[i]]}</s> ` : ""}<strong>${item.pairs[i][item.answers[i]]}</strong></span>`
      )}</p>`;
    default:
      return "";
  }
}

function showBarem(runId) {
  checked = runId ? graded.find((entry) => entry.runId === runId) : graded[graded.length - 1];
  if (!checked) return redirect("#/examen");
  const { paper: sheet, answers, marks } = checked;
  let number = 0;
  mount(
    page(
      `Baremul: ${sheet.title}`,
      html`
        <div id="total"></div>
        ${sheet.sections.map((section) => [
          row("", html`<h2 class="heading">${section.label}</h2>`, "row--tight row--gap"),
          section.items.map((item) => {
            number += 1;
            return html`<div class="graded" id="graded-${item.id}">${gradedItem(item, answers[item.id], marks[item.id], number)}</div>`;
          }),
        ])}
        ${row("", html`<p class="actions"><a class="button" href="#/examen">Înapoi la examen</a><button class="button button--quiet" type="button" data-act="paper-intro" data-id="${sheet.id}">Refă lucrarea</button></p>`)}`,
      { back: { href: "#/examen", label: "examen" } }
    ),
    { tab: "#/examen", title: "Barem" }
  );
  drawTotal();
}

function drawTotal() {
  const { paper: sheet, answers, marks } = checked;
  const result = computePaperResult(sheet, answers, marks);
  const mark = paperMark(result.points, result.max, sheet.bonus > 0);
  patch("#total", row("", html`
    <p class="score" aria-live="polite">${result.toGrade > 0 ? "" : html`<span class="mark mark--big"><span>${comma(mark)}</span>${RING}</span>`}<span class="score__of">${result.points} din ${result.max} de puncte${result.toGrade > 0 ? " până acum" : ""}</span></p>
    ${result.toGrade > 0 ? html`<p class="problem">Nota apare când termini baremul: ${result.toGrade === 1 ? "un răspuns scris așteaptă" : `${formatCount(result.toGrade, "", "răspunsuri scrise")} așteaptă`} punctele tale, mai jos.</p>` : ""}
    ${result.sections.length > 1 ? html`<dl class="structure structure--result">${result.sections.map((section) => html`<div><dt>${section.label}</dt><dd>${section.points}/${section.max}</dd></div>`)}<div><dt>Din oficiu</dt><dd>${sheet.bonus}/${sheet.bonus}</dd></div></dl>` : ""}`));
}

function gradedItem(item, answer, marks, number, scope = "lucrare") {
  const earned = scoreItem(item, answer, marks);
  const margin = html`<span class="points points--red">${earned}/${item.points}</span>`;
  if (!isWritten(item)) {
    return row(margin, html`<p class="review__prompt">${number === null ? "" : `${number}. `}${item.prompt}</p>${answerReview(item, answer)}<p class="note">${item.explanation}</p>
      ${earned < item.points && item.topic && lessonOf(item.topic) ? html`<p class="links"><a href="#/lectii/${item.topic}">Citește fișa: ${topicLabel(item.topic)}</a></p>` : ""}`, "row--ruled");
  }
  const written = answer || {};
  return row(margin, html`<p class="review__prompt">${number === null ? "" : `${number}. `}${item.prompt}</p>
    ${written.onPaper ? html`<p class="note">Scris pe foaie.</p>` : written.text ? html`<div class="own">${paragraphs(written.text)}</div>` : ""}
    <details class="fold"><summary>Un răspuns care ar lua punctaj maxim</summary><div class="own">${paragraphs(item.model)}</div></details>
    ${baremField(item, answer, marks, scope)}`, "row--ruled");
}

// ---------------------------------------------------------------------------
// Progres

function showProgress() {
  const grid = estimateGrid(bank, progress);
  const wrote = Object.values(progress.written);
  const stats = topicStats(bank, progress);
  const practiced = lessons.filter((lesson) => stats[lesson.id]);
  const learned = Object.values(progress.items).filter((item) => item.box >= 3).length;
  const theme = document.documentElement.dataset.tema || "";
  mount(
    page(
      "Progres",
      html`
        ${grid.points !== null
          ? gridRow(grid)
          : row("", html`<h2 class="heading">Cât ai lua la itemii cu variante</h2><p class="note">Apare când ai câte ${ESTIMATE_PER_AREA} răspunsuri din fiecare arie. Mai exersează: ${missingAreas(grid)}.</p>`)}
        ${row(html`<span class="points">${learned}</span>`, html`<h2 class="heading">Întrebări învățate</h2><p class="note">Din ${bank.length}. O întrebare e învățată după trei răspunsuri corecte la rând, date în zile diferite.</p>`)}
        ${row(html`<span class="points">${wrote.length}</span>`, html`<h2 class="heading">Răspunsuri scrise</h2><p class="note">Din ${dailyItems.length} de itemi ca la examen.${wrote.length > 0 ? ` Ai luat ${wrote.reduce((sum, entry) => sum + entry.points, 0)} din ${formatCount(wrote.reduce((sum, entry) => sum + entry.max, 0), "", "puncte")}.` : ""}</p>`)}
        ${row("", html`<h2 class="heading">Săptămâna aceasta</h2>${weekRow()}`)}
        ${marksTable()}`,
      { right: html`
        ${practiced.length > 0
          ? html`${row("", html`<h2 class="heading">Pe teme</h2><p class="note">Ultimele zece răspunsuri la fiecare temă.</p>`, "row--tight row--gap")}
            ${practiced
              .slice()
              .sort((a, b) => stats[a.id].ratio - stats[b.id].ratio)
              .map((lesson) => row(html`<span class="points ${stats[lesson.id].answered >= 3 && stats[lesson.id].ratio < 0.7 ? "points--bad" : ""}">${stats[lesson.id].right}/${stats[lesson.id].answered}</span>`, html`<div class="split split--always"><h3 class="item-title"><a href="#/lectii/${lesson.id}">${shortTitle(lesson)}</a></h3>${recentMarks(stats[lesson.id])}</div>`, "row--ruled"))}`
          : ""}
        ${row("", html`<h2 class="heading">Raport pentru părinte</h2><p class="note">Un rezumat scurt al săptămânii, de trimis într-un mesaj.</p>
          <pre class="report">${buildReport(progress, bank, topicLabel, today())}</pre>
          <p class="actions"><button class="button button--quiet" type="button" data-act="report">Trimite raportul</button></p>`, "row--gap")}
        ${row("", html`<h2 class="heading">Setări</h2>
          <p class="field"><label for="theme">Aspect</label><select id="theme" data-change="theme"><option value="">ca pe telefon</option><option value="caiet" ${theme === "caiet" ? "selected" : ""}>caiet</option><option value="tabla" ${theme === "tabla" ? "selected" : ""}>tablă</option></select></p>
          <p class="field"><label for="exam-date">Data probei de română</label><input id="exam-date" class="input" type="date" data-change="exam-date" value="${progress.examDate || ""}" /></p>
          <p class="actions"><button class="button button--quiet" type="button" data-act="backup">Salvează o copie</button><label class="button button--quiet">Încarcă o copie<input class="sr" type="file" accept="application/json,.json" data-change="restore" /></label><button class="button button--quiet button--danger" type="button" data-act="reset">Șterge progresul</button></p>
          <p class="note" id="settings-status" role="status">Progresul se salvează doar pe acest dispozitiv.</p><div id="restore-confirm"></div>`, "row--gap")}` }
    ),
    { tab: "#/progres", title: "Progres" }
  );
}

const say = (message) => {
  const status = view.querySelector("#settings-status");
  if (status) status.textContent = message;
};

async function sendReport(button) {
  const text = buildReport(progress, bank, topicLabel, today());
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
    await navigator.clipboard.writeText(text);
    button.textContent = "Raport copiat";
  } catch (error) {
    if (error.name !== "AbortError") button.textContent = "Nu s-a putut copia. Selectează textul de mai sus.";
  }
}

function downloadBackup() {
  const url = URL.createObjectURL(new Blob([exportBackup({ progress, writing, paper, graded, daily })], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `zece-la-romana-${today()}.json`;
  link.click();
  URL.revokeObjectURL(url);
  say("Copia a fost descărcată. Are progresul, textele scrise și lucrările.");
}

const countAnswers = (value) => formatCount(value.log.length, "un răspuns", "răspunsuri");
let restoring = null;

async function restoreBackup(input) {
  const file = input.files[0];
  if (!file) return;
  restoring = importBackup(await file.text(), { tasks, dailyItems });
  input.value = "";
  if (!restoring) return say("Fișierul nu este o copie făcută de Zece la română. Progresul tău nu s-a schimbat.");
  if (progress.log.length === 0 && progress.history.length === 0 && Object.keys(writing).length === 0 && !paper) return applyBackup();
  say(`Copia are ${countAnswers(restoring.progress)} la grilă și ${formatCount(restoring.progress.history.length, "o lucrare", "lucrări")}. Aici ai ${countAnswers(progress)} și ${formatCount(progress.history.length, "o lucrare", "lucrări")}. Dacă o încarci, tot ce este aici se înlocuiește.`);
  patch("#restore-confirm", html`<p class="actions"><button class="button button--quiet button--danger" type="button" data-act="restore-confirm">Înlocuiește cu copia</button></p>`);
}

function applyBackup() {
  if (!restoring) return;
  ({ writing, paper, graded, daily } = restoring);
  save(restoring.progress);
  restoring = null;
  session = null;
  saveSession();
  savePaper();
  saveGraded();
  saveDaily();
  saveWriting();
  showProgress();
  say("Copia a fost încărcată.");
}

function resetAll(button) {
  if (button.dataset.sure !== "yes") {
    button.dataset.sure = "yes";
    button.textContent = "Da, șterge tot";
    say("Se șterg antrenamentele, notele, ciornele și lucrarea începută. Nu se poate reveni.");
    return;
  }
  session = null;
  paper = null;
  graded = [];
  daily = null;
  writing = {};
  saveSession();
  savePaper();
  saveGraded();
  saveDaily();
  saveWriting();
  save({ ...createProgress(), gradeFilter: progress.gradeFilter, examDate: progress.examDate });
  redirect("#/progres");
  say("Progresul a fost șters.");
}

// ---------------------------------------------------------------------------
// Printare

function printOut(content) {
  printSheet.innerHTML = render(content);
  document.body.classList.add("printing");
  window.print();
}

function printLesson(id) {
  const lesson = lessonOf(id);
  printOut(html`<h1>${shortTitle(lesson)}</h1><p>${lesson.intro}</p>
    ${lesson.sections.map((section) => html`<section><h2>${section.heading}</h2>${(section.paragraphs || []).map((text) => html`<p>${text}</p>`)}${section.bullets ? html`<ul>${section.bullets.map((item) => html`<li>${item}</li>`)}</ul>` : ""}${section.table ? lessonTable(section.table) : ""}</section>`)}
    <section><h2>Capcane</h2><ul>${lesson.traps.map((trap) => html`<li>${trap}</li>`)}</ul></section>`);
}

const blanks = (count) => html`<div class="print__lines">${Array.from({ length: count }, () => html`<i></i>`)}</div>`;

function printItem(item, number) {
  const body = {
    choice: () => html`<ol class="print__options">${item.options.map((option) => html`<li>${option}</li>`)}</ol>`,
    gaps: () => html`<p class="print__fill">${template(item, () => html`<span class="print__gap"></span>`)}</p>`,
    truefalse: () => html`<table><thead><tr><th>Enunțul</th><th>Adevărat</th><th>Fals</th></tr></thead><tbody>${item.statements.map((statement) => html`<tr><td>${statement.group}: ${statement.text}</td><td></td><td></td></tr>`)}</tbody></table>`,
    match: () => html`<table><thead><tr><th>Cuvântul</th><th>Valoarea morfologică</th></tr></thead><tbody>${item.rows.map((entry) => html`<tr><td>„${entry.label}”</td><td class="print__wide"></td></tr>`)}</tbody></table>`,
    forms: () => html`<p class="print__fill">${template(item, (i) => html`<u>${item.pairs[i].join(" / ")}</u>`)}</p>${blanks(3)}`,
    open: () => blanks(item.minWords ? (item.maxWords ? 14 : 9) : 6),
    essay: () => html`<ul>${item.bullets.map((bullet) => html`<li>${bullet}</li>`)}</ul>${blanks(34)}`,
  }[item.type]();
  return html`<section class="print__item"><p><strong>${number}. ${item.prompt}</strong> <span class="print__points">${item.points} puncte</span></p>${body}</section>`;
}

function rightAnswer(item) {
  switch (item.type) {
    case "choice":
      return `${LETTERS[item.correctIndex]}. ${item.options[item.correctIndex]}`;
    case "gaps":
      return item.answers.map((accepted) => accepted[0]).join(", ");
    case "truefalse":
      return item.statements.map((statement) => yesNo(statement.answer)).join(", ");
    case "match":
      return item.rows.map((entry) => `${entry.label}: ${entry.answer}`).join("; ");
    default:
      return item.answers.map((index, i) => item.pairs[i][index]).join(", ");
  }
}

function printPaper(id) {
  const entry = preparePaper(findPaper(id));
  let number = 0;
  let key = 0;
  printOut(html`<h1>${entry.title}</h1><p>Toate subiectele sunt obligatorii. Se acordă 10 puncte din oficiu. Timpul de lucru este de 2 ore.</p>
    ${entry.texts.map((text) => html`<p class="print__label"><strong>${text.label}</strong></p>${textBlock(text)}`)}
    ${entry.sections.map((section) => html`<h2>${section.label}</h2>${section.items.map((item) => printItem(item, (number += 1)))}`)}
    <div class="print__barem"><h1>Barem: ${entry.title}</h1>
      ${entry.sections.map((section) => html`<h2>${section.label}</h2>${section.items.map((item) => {
        key += 1;
        return isWritten(item)
          ? html`<section class="print__item"><p><strong>${key}.</strong> ${item.points} puncte</p><ul>${criteriaOf(item).map((criterion) => html`<li>${criterion.label}: ${criterion.points}p</li>`)}</ul>${item.type === "essay" ? "" : html`<p><em>De exemplu: ${lines(item.model)}</em></p>`}</section>`
          : html`<p><strong>${key}.</strong> ${rightAnswer(item)} (${item.points}p)</p>`;
      })}`)}
    </div>`);
}

// ---------------------------------------------------------------------------
// Evenimente

const actions = {
  daily: startDaily,
  area: (el) => startArea(el.dataset.id),
  topic: (el) => startTopic(el.dataset.id),
  review: startReview,
  answer: (el) => answerSession(Number(el.dataset.index)),
  next: nextQuestion,
  "lesson-answer": (el) => {
    if (lessonQuiz.picked !== null) return;
    lessonQuiz.picked = Number(el.dataset.index);
    if (lessonQuiz.picked === lessonQuiz.questions[lessonQuiz.index].correctIndex) lessonQuiz.score += 1;
    drawLessonQuiz();
  },
  "lesson-next": () => {
    lessonQuiz.index += 1;
    lessonQuiz.picked = null;
    if (lessonQuiz.index >= lessonQuiz.questions.length) {
      lessonQuiz.done = true;
      save(recordLessonScore(progress, lessonQuiz.id, lessonQuiz.score));
    }
    drawLessonQuiz();
    const first = view.querySelector("#lesson-quiz button");
    if (first) first.focus({ preventScroll: true });
  },
  "lesson-again": () => {
    lessonQuiz = { id: lessonQuiz.id, questions: lessonOf(lessonQuiz.id).quiz.map((question) => shuffleOptions(question)), index: 0, score: 0, picked: null, done: false };
    drawLessonQuiz();
  },
  "print-lesson": (el) => printLesson(el.dataset.id),
  "print-paper": (el) => printPaper(el.dataset.id),
  "writing-done": (el) => {
    const task = tasks.find((entry) => entry.id === el.dataset.id);
    const entry = writing[task.id];
    if (!isAnswered(task.item, entry)) {
      view.querySelector("#writing-problem").textContent = "Scrie întâi răspunsul sau bifează că l-ai scris pe foaie.";
      return;
    }
    entry.done = true;
    saveWriting();
    save(recordEssay(progress, task.id, scoreWritten(task.item, entry, entry.marks).earned, task.item.points, today()));
    drawWriting(task, entry);
    view.querySelector("#writing").scrollIntoView({ block: "start" });
  },
  "writing-edit": (el) => {
    const task = tasks.find((entry) => entry.id === el.dataset.id);
    writing[task.id].done = false;
    saveWriting();
    drawWriting(task, writing[task.id]);
  },
  "writing-new": (el) => {
    if (el.dataset.sure !== "yes") {
      el.dataset.sure = "yes";
      el.textContent = "Da, șterge ce am scris";
      return;
    }
    delete writing[el.dataset.id];
    saveWriting();
    showWriting(el.dataset.id);
  },
  "paper-start": (el) => startPaper(el.dataset.id),
  "paper-intro": (el) => go(`#/examen/${el.dataset.id}`),
  "paper-go": (el) => moveTo(Number(el.dataset.index)),
  "paper-prev": () => moveTo(paper.index - 1),
  "paper-next": () => moveTo(paper.index + 1),
  "paper-submit": requestSubmit,
  "paper-resume": route,
  "paper-choice": (el) => {
    const item = paperItems(paper.paper)[paper.index];
    paper.answers[item.id] = Number(el.dataset.index);
    savePaper();
    drawItem();
  },
  "daily-check": () => {
    if (!isAnswered(daily.item, daily.answer)) {
      view.querySelector("#daily-problem").textContent = isWritten(daily.item) ? "Scrie întâi răspunsul sau bifează că l-ai scris pe foaie." : "Completează toate locurile, apoi verifică.";
      return;
    }
    daily.done = true;
    recordDaily();
    showDaily();
  },
  "daily-more": () => {
    newDaily();
    go("#/item");
  },
  "restore-confirm": applyBackup,
  report: sendReport,
  backup: downloadBackup,
  reset: resetAll,
};

/** Răspunsul scris căruia îi aparține un câmp: din lucrare, din antrenamentul zilei sau din exercițiul de scriere. */
function writtenEntry(itemId) {
  if (location.hash === "#/lucrare") {
    paper.answers[itemId] = paper.answers[itemId] || { text: "", onPaper: false, words: 0 };
    return { entry: paper.answers[itemId], item: paperItems(paper.paper).find((item) => item.id === itemId), store: savePaper };
  }
  if (location.hash === "#/item") {
    daily.answer = daily.answer || { text: "", onPaper: false, words: 0 };
    return { entry: daily.answer, item: daily.item, store: saveDaily };
  }
  const task = tasks.find((candidate) => candidate.item.id === itemId);
  return { entry: writing[task.id], item: task.item, task, store: saveWriting };
}

function setPart(el, value) {
  const fill = (current) => {
    const given = Array.isArray(current) ? current : [];
    given[Number(el.dataset.index)] = value;
    return given;
  };
  if (location.hash === "#/item") {
    daily.answer = fill(daily.answer);
    saveDaily();
    return;
  }
  const item = paperItems(paper.paper)[paper.index];
  paper.answers[item.id] = fill(paper.answers[item.id]);
  savePaper();
  const mark = view.querySelector(`[data-key="nav-${paper.index}"]`);
  if (mark) mark.classList.toggle("items__one--done", isAnswered(item, paper.answers[item.id]));
}

/** Baremul în care se află un câmp: cui îi schimbă răspunsul și ce se redesenează. */
function baremEntry({ scope, id }) {
  if (scope === "scriere") {
    const task = tasks.find((candidate) => candidate.item.id === id);
    const entry = writing[task.id];
    return {
      answer: entry,
      marks: entry.marks,
      commit() {
        saveWriting();
        const last = progress.essays.filter((essay) => essay.id === task.id).pop();
        save(recordEssay(progress, task.id, scoreWritten(task.item, entry, entry.marks).earned, task.item.points, last ? last.day : today()));
        drawWriting(task, entry);
      },
    };
  }
  if (scope === "item") {
    return {
      answer: daily.answer,
      marks: daily.marks,
      commit() {
        recordDaily();
        drawDaily();
      },
    };
  }
  checked = graded.find((entry) => entry.runId === checked.runId) || checked;
  const sheet = checked;
  sheet.marks[id] = sheet.marks[id] || [];
  return {
    answer: sheet.answers[id],
    marks: sheet.marks[id],
    commit() {
      saveGraded();
      recordMark(sheet);
      drawTotal();
      const items = paperItems(sheet.paper);
      const index = items.findIndex((item) => item.id === id);
      patch(`#graded-${id}`, gradedItem(items[index], sheet.answers[id], sheet.marks[id], index + 1));
    },
  };
}

const changes = {
  grade: (el) => {
    save({ ...progress, gradeFilter: normalizeGradeFilter(el.value === "" ? null : Number(el.value)) });
    route();
    const select = view.querySelector("#grade");
    if (select) select.focus({ preventScroll: true });
  },
  part: (el) => setPart(el, el.dataset.kind === "bool" ? el.value === "true" : el.dataset.kind === "number" ? Number(el.value) : el.value),
  "on-paper": (el) => {
    const { entry, task, store } = writtenEntry(el.dataset.id);
    entry.onPaper = el.checked;
    store();
    if (task) drawWriting(task, entry);
    else if (location.hash === "#/item") drawDaily();
    else drawItem();
  },
  mark: (el) => {
    const entry = baremEntry(el.dataset);
    entry.marks[Number(el.dataset.criterion)] = Number(el.value);
    entry.commit();
  },
  "barem-words": (el) => {
    const entry = baremEntry(el.dataset);
    entry.answer.words = Math.max(0, Math.floor(Number(el.value)) || 0);
    entry.commit();
  },
  theme: (el) => {
    if (el.value) document.documentElement.dataset.tema = el.value;
    else delete document.documentElement.dataset.tema;
    write(THEME_KEY, el.value || null);
  },
  "exam-date": (el) => save({ ...progress, examDate: el.value || null }),
  restore: restoreBackup,
};

document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-act]");
  if (el && !el.disabled && actions[el.dataset.act]) actions[el.dataset.act](el);
});

view.addEventListener("change", (event) => {
  const handler = changes[event.target.dataset.change];
  if (handler) handler(event.target);
});

view.addEventListener("input", (event) => {
  const el = event.target;
  if (el.dataset.input === "part") setPart(el, el.value);
  if (el.dataset.input === "text" || el.dataset.input === "words") {
    const { entry, item, store } = writtenEntry(el.dataset.id);
    if (el.dataset.input === "words") entry.words = Math.max(0, Math.floor(Number(el.value)) || 0);
    else entry.text = el.value;
    store();
    const counter = view.querySelector(`[data-count="${CSS.escape(item.id)}"]`);
    if (counter) counter.innerHTML = render(wordLine(item, entry));
    const mark = location.hash === "#/lucrare" && view.querySelector(`[data-key="nav-${paper.index}"]`);
    if (mark) mark.classList.toggle("items__one--done", isAnswered(item, entry));
  }
});

// Tastatură: A–D sau 1–4 aleg varianta, săgețile schimbă itemul.
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest("input, textarea, select")) return;
  const key = event.key.toLowerCase();
  if (key === "enter" && event.target.matches(".verdict")) {
    event.preventDefault();
    event.target.querySelector("button").click();
    return;
  }
  const index = "abcd".includes(key) ? "abcd".indexOf(key) : "1234".indexOf(key);
  if (key.length === 1 && index >= 0) {
    const option = view.querySelectorAll('[data-act="answer"], [data-act="paper-choice"]')[index];
    if (option && !option.disabled) option.click();
  }
  if (location.hash === "#/lucrare" && paper && (key === "arrowright" || key === "arrowleft")) {
    moveTo(paper.index + (key === "arrowright" ? 1 : -1));
  }
});

window.addEventListener("afterprint", () => document.body.classList.remove("printing"));
window.addEventListener("hashchange", route);
// Linkul de sărit la conținut nu are voie să schimbe ruta din adresă.
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  view.focus();
});
window.addEventListener("pagehide", () => {
  if (clock !== null) savePaper();
});

// ---------------------------------------------------------------------------
// Două file deschise și ziua care se schimbă

const OWN_KEYS = [STORAGE_KEY, SESSION_KEY, PAPER_KEY, GRADED_KEY, DAILY_KEY, WRITING_KEY];
let refreshTimer = null;

function refresh() {
  const active = document.activeElement;
  // Nu scoate de sub degete un câmp în care se scrie chiar acum.
  if (document.hasFocus() && active && active.matches("#view input, #view textarea")) return;
  quiet = true;
  route();
  quiet = false;
}

/** Altă filă a salvat ceva: preia varianta ei, altfel următoarea salvare de aici ar șterge-o. */
function syncTabs() {
  const running = clock !== null ? paper : null;
  lastSeen = read(STORAGE_KEY);
  progress = deserializeProgress(lastSeen);
  restoreState();
  if (running) {
    if (paper && paper.owner === TAB && paper.runId === running.runId) {
      paper = running;
      return;
    }
    clearInterval(clock);
    clock = null;
    mount(page("Lucrarea e deschisă în altă parte", row("", html`<p>Ai deschis sau ai predat lucrarea în altă filă, așa că aici s-a oprit. Nu s-a pierdut nimic.</p><p class="actions">${paper ? html`<button class="button" type="button" data-act="paper-resume">Continuă aici</button>` : ""}<a class="button button--quiet" href="#/examen">Mergi la examen</a></p>`)));
    return;
  }
  // Oprită de altă filă, lucrarea așteaptă butonul „Continuă aici”.
  if (location.hash === "#/lucrare") return;
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, 200);
}

window.addEventListener("storage", (event) => {
  if (bank.length > 0 && (event.key === null || OWN_KEYS.includes(event.key))) syncTabs();
});

function wakeUp() {
  if (document.visibilityState !== "visible" || bank.length === 0) return;
  if (read(STORAGE_KEY) !== lastSeen) syncTabs();
  else if (renderedDay !== today() && ["", "#/", "#/progres"].includes(location.hash)) refresh();
}
document.addEventListener("visibilitychange", wakeUp);
window.addEventListener("focus", wakeUp);

// ---------------------------------------------------------------------------
// Pornire

async function load(name) {
  const response = await fetch(`data/${name}.json`);
  if (!response.ok) throw new Error(`${name}.json: HTTP ${response.status}`);
  return response.json();
}

/** Ce era salvat, verificat bucată cu bucată: o intrare stricată nu are voie să blocheze aplicația. */
function restoreState() {
  const savedSession = readJson(SESSION_KEY);
  session =
    savedSession && Array.isArray(savedSession.questions) && Array.isArray(savedSession.missed) && savedSession.questions.every((question) => question && questionById.has(question.id)) && (savedSession.finished || savedSession.questions[savedSession.index])
      ? savedSession
      : null;
  graded = readGraded(readJson(GRADED_KEY));
  paper = readPaper(readJson(PAPER_KEY));
  if (paper && paper.status === "barem") {
    // Versiunea dinainte ținea lucrarea predată în locul celei în lucru.
    graded = keepGraded(graded, paper);
    paper = null;
    saveGraded();
    savePaper();
  }
  writing = readWriting(readJson(WRITING_KEY), tasks);
  daily = readDailyItem(readJson(DAILY_KEY), dailyItems);
}

Promise.all(["questions", "lessons", "exam-models", "papers", "writing", "daily"].map(load))
  .then(([questionBank, lessonBank, modelBank, paperBank, writingBank, dailyBank]) => {
    const problems = [
      ...validateQuestionBank(questionBank),
      ...validateLessonBank(lessonBank),
      ...validateExamModelBank(modelBank),
      ...validatePaperBank(paperBank),
      ...validateWritingBank(writingBank, modelBank),
      ...validateDailyBank(dailyBank),
    ];
    if (problems.length > 0) throw new Error(problems.join("; "));
    bank = questionBank;
    lessons = lessonBank;
    models = modelBank;
    papers = paperBank;
    tasks = writingBank;
    dailyItems = dailyBank;
    questionById = new Map(bank.map((question) => [question.id, question]));
    restoreState();
    route();
  })
  .catch((error) => {
    console.error("Zece la română:", error);
    view.innerHTML = render(html`<div class="sheet">${row("", html`<h1 class="title">Caietul nu s-a deschis</h1><p>Întrebările și lecțiile nu s-au putut încărca. Verifică dacă ai internet și reîncarcă pagina.</p><p class="actions"><button class="button" type="button" onclick="location.reload()">Reîncarcă</button></p>`)}</div>`);
  });

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((error) => console.warn("Fără mod offline:", error));
}
