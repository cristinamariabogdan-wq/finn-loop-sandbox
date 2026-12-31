// Zece la română — grilă de antrenament pentru Evaluarea Națională.
// Funcții pure, testate din test/zece-la-romana-app.test.js. Interfața e în app.js.

export const STORAGE_KEY = "zece-la-romana.v1";
export const SESSION_SIZE = 10;
export const LESSON_QUIZ_SIZE = 3;
export const EXAM_SIZE = 20;
export const EXAM_MINUTES = 20;
// Proba scrisă de română, conform calendarului anunțat pentru 2027. Se poate
// schimba din Progres, dacă ministerul mută data.
export const DEFAULT_EXAM_DATE = "2027-06-22";
export const LOG_LIMIT = 800;
export const HISTORY_LIMIT = 60;

export const CATEGORIES = [
  {
    id: "morfologie",
    label: "Morfologie",
    // Definite accusative, for sentences like „Exersează Morfologia”. Romanian
    // articulation is irregular enough that spelling it out beats deriving it.
    articulatedLabel: "Morfologia",
    tagline: "Părți de vorbire, cazuri, moduri și timpuri",
  },
  {
    id: "sintaxa",
    label: "Sintaxă",
    articulatedLabel: "Sintaxa",
    tagline: "Funcții sintactice, propoziții și frază",
  },
  {
    id: "vocabular",
    label: "Vocabular",
    articulatedLabel: "Vocabularul",
    tagline: "Sinonime, paronime și formarea cuvintelor",
  },
  {
    id: "fonetica",
    label: "Fonetică",
    articulatedLabel: "Fonetica",
    tagline: "Sunete, diftongi și despărțirea în silabe",
  },
  {
    id: "ortografie",
    label: "Ortografie și punctuație",
    articulatedLabel: "Ortografia și punctuația",
    tagline: "Ortograme, semne de punctuație, forme corecte",
  },
  {
    id: "text",
    label: "Textul",
    articulatedLabel: "Textul",
    tagline: "Narator, figuri de stil, tipare textuale",
  },
];

const VALID_CATEGORY_IDS = new Set(CATEGORIES.map((category) => category.id));
// Shared by both validators: drill questions carry one `grade`, lesson sheets
// carry a `grades` range.
const VALID_GRADES = new Set([5, 6, 7, 8]);

/**
 * Check the question bank against the schema the app relies on.
 * @param {Array<{id: string, category: string, prompt: string, options: string[], correctIndex: number, explanation: string}>} questions
 * @returns {string[]} human-readable problems; empty when the bank is valid
 */
export function validateQuestionBank(questions) {
  if (!Array.isArray(questions)) return ["banca de întrebări nu este o listă"];
  const errors = [];
  const seen = new Set();
  questions.forEach((question, index) => {
    const where = `întrebarea #${index} (${question && question.id ? question.id : "fără id"})`;
    if (!question || typeof question !== "object") {
      errors.push(`${where}: nu este un obiect`);
      return;
    }
    if (typeof question.id !== "string" || !question.id.trim()) {
      errors.push(`${where}: id lipsă`);
    } else if (seen.has(question.id)) {
      errors.push(`${where}: id duplicat`);
    } else {
      seen.add(question.id);
    }
    if (!VALID_CATEGORY_IDS.has(question.category)) {
      errors.push(`${where}: categorie necunoscută`);
    }
    // Tema e id-ul fișei de teorie: leagă o greșeală de lecția care o explică.
    if (question.topic !== undefined && (typeof question.topic !== "string" || !question.topic.trim())) {
      errors.push(`${where}: temă invalidă`);
    }
    // The year the topic is introduced, so the grade filter can hide material
    // the child has not been taught yet.
    if (!VALID_GRADES.has(question.grade)) {
      errors.push(`${where}: grade trebuie să fie un an între 5 și 8`);
    }
    if (typeof question.prompt !== "string" || !question.prompt.trim()) {
      errors.push(`${where}: enunț lipsă`);
    }
    if (
      !Array.isArray(question.options) ||
      question.options.length !== 4 ||
      question.options.some((option) => typeof option !== "string" || !option.trim())
    ) {
      errors.push(`${where}: trebuie exact 4 variante nevide`);
    }
    if (
      !Number.isInteger(question.correctIndex) ||
      question.correctIndex < 0 ||
      question.correctIndex > 3
    ) {
      errors.push(`${where}: correctIndex trebuie să fie între 0 și 3`);
    }
    if (typeof question.explanation !== "string" || !question.explanation.trim()) {
      errors.push(`${where}: explicație lipsă`);
    }
  });
  return errors;
}

const ROMAN_GRADES = { 5: "a V-a", 6: "a VI-a", 7: "a VII-a", 8: "a VIII-a" };

/**
 * Check one multiple-choice item — shared by the question bank and the lesson
 * quizzes, which use the same shape.
 * @returns {string[]} problems found, empty when valid
 */
function validateChoiceItem(item, where) {
  const errors = [];
  if (typeof item.prompt !== "string" || !item.prompt.trim()) {
    errors.push(`${where}: enunț lipsă`);
  }
  if (
    !Array.isArray(item.options) ||
    item.options.length !== 4 ||
    item.options.some((option) => typeof option !== "string" || !option.trim())
  ) {
    errors.push(`${where}: trebuie exact 4 variante nevide`);
  }
  if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex > 3) {
    errors.push(`${where}: correctIndex trebuie să fie între 0 și 3`);
  }
  if (typeof item.explanation !== "string" || !item.explanation.trim()) {
    errors.push(`${where}: explicație lipsă`);
  }
  return errors;
}

/**
 * Check the lesson bank against the schema the app relies on.
 * @param {Array<object>} lessons
 * @returns {string[]} human-readable problems; empty when the bank is valid
 */
export function validateLessonBank(lessons) {
  if (!Array.isArray(lessons)) return ["banca de lecții nu este o listă"];
  const errors = [];
  const seenLessons = new Set();
  const seenQuestions = new Set();
  lessons.forEach((lesson, index) => {
    const where = `lecția #${index} (${lesson && lesson.id ? lesson.id : "fără id"})`;
    if (!lesson || typeof lesson !== "object") {
      errors.push(`${where}: nu este un obiect`);
      return;
    }
    if (typeof lesson.id !== "string" || !lesson.id.trim()) {
      errors.push(`${where}: id lipsă`);
    } else if (seenLessons.has(lesson.id)) {
      errors.push(`${where}: id duplicat`);
    } else {
      seenLessons.add(lesson.id);
    }
    if (!VALID_CATEGORY_IDS.has(lesson.theme)) {
      errors.push(`${where}: temă necunoscută`);
    }
    if (typeof lesson.title !== "string" || !lesson.title.trim()) {
      errors.push(`${where}: titlu lipsă`);
    }
    if (
      !Array.isArray(lesson.grades) ||
      lesson.grades.length === 0 ||
      lesson.grades.some((grade) => !VALID_GRADES.has(grade))
    ) {
      errors.push(`${where}: clasele trebuie să fie între 5 și 8`);
    }
    if (!Number.isInteger(lesson.readingMinutes) || lesson.readingMinutes <= 0) {
      errors.push(`${where}: readingMinutes trebuie să fie un număr întreg pozitiv`);
    }
    if (typeof lesson.intro !== "string" || !lesson.intro.trim()) {
      errors.push(`${where}: introducere lipsă`);
    }
    if (!Array.isArray(lesson.sections) || lesson.sections.length === 0) {
      errors.push(`${where}: trebuie cel puțin o secțiune`);
    }
    if (!Array.isArray(lesson.traps) || lesson.traps.length === 0) {
      errors.push(`${where}: trebuie cel puțin o capcană`);
    }
    if (!Array.isArray(lesson.quiz) || lesson.quiz.length !== LESSON_QUIZ_SIZE) {
      errors.push(`${where}: mini-verificarea trebuie să aibă exact ${LESSON_QUIZ_SIZE} întrebări`);
      return;
    }
    lesson.quiz.forEach((question, qIndex) => {
      const qWhere = `${where}, întrebarea #${qIndex}`;
      if (typeof question.id !== "string" || !question.id.trim()) {
        errors.push(`${qWhere}: id lipsă`);
      } else if (seenQuestions.has(question.id)) {
        errors.push(`${qWhere}: id duplicat`);
      } else {
        seenQuestions.add(question.id);
      }
      errors.push(...validateChoiceItem(question, qWhere));
    });
  });
  return errors;
}

/**
 * Romanian label for the curriculum grades a lesson covers:
 * [5] → „clasa a V-a”, [5, 6] → „clasele V–VI”, [5, 7] → „clasele V și VII”.
 */
export function formatGradeBadge(grades) {
  const sorted = [...new Set(grades)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  if (sorted.length === 1) return `clasa ${ROMAN_GRADES[sorted[0]]}`;
  const romanNumerals = sorted.map((grade) => ROMAN_GRADES[grade].replace("a ", "").replace("-a", ""));
  const isRange = sorted.every((grade, index) => index === 0 || grade === sorted[index - 1] + 1);
  if (isRange) return `clasele ${romanNumerals[0]}–${romanNumerals[romanNumerals.length - 1]}`;
  return `clasele ${romanNumerals.join(" și ")}`;
}

/**
 * Roman label for one school year: 5 → „a V-a”.
 */
export function formatGradeLabel(grade) {
  return ROMAN_GRADES[grade] || "";
}

/**
 * A stored or user-supplied filter value, reduced to something safe:
 * a year in 5–8, or `null` meaning „toate clasele”.
 */
export function normalizeGradeFilter(value) {
  return VALID_GRADES.has(value) ? value : null;
}

/**
 * The filter is cumulative: at year N keep everything taught by then, because
 * topics recur and deepen from one year to the next.
 * @param {Array<{grade: number}>} questions
 * @param {number | null} gradeFilter
 */
export function filterQuestionsByGrade(questions, gradeFilter) {
  const level = normalizeGradeFilter(gradeFilter);
  if (level === null) return questions;
  return questions.filter((question) => question.grade <= level);
}

/**
 * Same rule for lesson sheets, which carry a range rather than one year: a
 * sheet counts as taught once its earliest year has passed.
 * @param {Array<{grades: number[]}>} lessons
 * @param {number | null} gradeFilter
 */
export function filterLessonsByGrade(lessons, gradeFilter) {
  const level = normalizeGradeFilter(gradeFilter);
  if (level === null) return lessons;
  return lessons.filter((lesson) => Math.min(...lesson.grades) <= level);
}

/**
 * Fisher–Yates shuffle into a new array; `rng` is injectable for tests.
 * @template T @param {T[]} items @param {() => number} rng @returns {T[]}
 */
export function shuffle(items, rng = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Random session of up to SESSION_SIZE distinct questions from one category.
 */
export function buildSession(questions, categoryId, rng = Math.random) {
  const pool = questions.filter((question) => question.category === categoryId);
  return shuffle(pool, rng).slice(0, SESSION_SIZE);
}

/**
 * Session built from previously missed questions only.
 */
export function buildReviewSession(questions, wrongIds, rng = Math.random) {
  const wanted = new Set(wrongIds);
  const pool = questions.filter((question) => wanted.has(question.id));
  return shuffle(pool, rng).slice(0, SESSION_SIZE);
}

/**
 * Exam paper: EXAM_SIZE questions spread as evenly as possible over the
 * categories that have questions, then shuffled so the areas interleave.
 * Fixing the total rather than a per-category quota keeps the paper the same
 * length if a fifth area is ever added.
 */
export function buildExamSession(questions, rng = Math.random) {
  const pools = CATEGORIES.map((category) =>
    questions.filter((question) => question.category === category.id)
  ).filter((pool) => pool.length > 0);
  if (pools.length === 0) return [];

  const base = Math.floor(EXAM_SIZE / pools.length);
  const remainder = EXAM_SIZE % pools.length;
  const picked = pools.flatMap((pool, index) =>
    shuffle(pool, rng).slice(0, base + (index < remainder ? 1 : 0))
  );
  return shuffle(picked, rng);
}

/**
 * Grade a finished paper. `answers` maps question id → chosen option index;
 * a missing entry means the question was left blank and counts as wrong.
 */
export function computeExamResult(questions, answers) {
  const missed = questions.filter((question) => answers[question.id] !== question.correctIndex);
  return {
    total: questions.length,
    score: questions.length - missed.length,
    missed,
    unanswered: questions.filter((question) => answers[question.id] === undefined).length,
  };
}

/**
 * Indicative mark on the Romanian 1–10 scale: 10 points „din oficiu” put the
 * floor at 1, the remaining 9 are earned. 16/20 → 8.2, 20/20 → 10, 0/20 → 1.
 */
export function formatMark(score, total) {
  if (total <= 0) return "1";
  // Work in tenths: `1 + 9 * 17/20` is 8.65, but `8.65 * 10` lands on
  // 86.4999… in binary floating point and would round down to 8.6.
  const tenths = Math.round(10 + (90 * score) / total);
  return tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1);
}

/**
 * Seconds → mm:ss, clamped at zero so an overrun never shows a negative clock.
 */
export function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Points every candidate starts with at the national exam, before any answer.
 */
export const MODEL_BONUS_POINTS = 10;

/**
 * Check a bank of exam models — whole papers written to the shape of the
 * national exam: two texts, then parts that group the items.
 * @returns {string[]} human-readable problems; empty when the bank is valid
 */
export function validateExamModelBank(models) {
  if (!Array.isArray(models)) return ["banca de modele nu este o listă"];
  const errors = [];
  const seenModels = new Set();
  const seenItems = new Set();
  models.forEach((model, index) => {
    const where = `modelul #${index} (${model && model.id ? model.id : "fără id"})`;
    if (!model || typeof model !== "object") {
      errors.push(`${where}: nu este un obiect`);
      return;
    }
    if (typeof model.id !== "string" || !model.id.trim()) {
      errors.push(`${where}: id lipsă`);
    } else if (seenModels.has(model.id)) {
      errors.push(`${where}: id duplicat`);
    } else {
      seenModels.add(model.id);
    }
    if (typeof model.title !== "string" || !model.title.trim()) {
      errors.push(`${where}: titlu lipsă`);
    }
    if (!Number.isInteger(model.minutes) || model.minutes <= 0) {
      errors.push(`${where}: minutes trebuie să fie un număr întreg pozitiv`);
    }
    if (!Array.isArray(model.texts) || model.texts.length === 0) {
      errors.push(`${where}: trebuie cel puțin un text`);
    } else {
      model.texts.forEach((text, textIndex) => {
        const textWhere = `${where}, textul #${textIndex}`;
        if (!text || typeof text !== "object") {
          errors.push(`${textWhere}: nu este un obiect`);
          return;
        }
        if (typeof text.label !== "string" || !text.label.trim()) {
          errors.push(`${textWhere}: etichetă lipsă`);
        }
        if (
          !Array.isArray(text.paragraphs) ||
          text.paragraphs.length === 0 ||
          text.paragraphs.some((p) => typeof p !== "string" || !p.trim())
        ) {
          errors.push(`${textWhere}: paragrafe lipsă`);
        }
      });
    }
    if (!Array.isArray(model.parts) || model.parts.length === 0) {
      errors.push(`${where}: trebuie cel puțin un subiect`);
      return;
    }
    model.parts.forEach((part, partIndex) => {
      const partWhere = `${where}, subiectul #${partIndex}`;
      if (!part || typeof part !== "object") {
        errors.push(`${partWhere}: nu este un obiect`);
        return;
      }
      if (typeof part.label !== "string" || !part.label.trim()) {
        errors.push(`${partWhere}: etichetă lipsă`);
      }
      if (!Array.isArray(part.items) || part.items.length === 0) {
        errors.push(`${partWhere}: trebuie cel puțin un item`);
        return;
      }
      const sum = part.items.reduce(
        (total, item) => total + (Number.isInteger(item && item.points) ? item.points : 0),
        0
      );
      // The header promises a point total; a paper whose items do not add up to
      // it would hand back a mark the child cannot reproduce from the barem.
      if (Number.isInteger(part.points) && part.points !== sum) {
        errors.push(`${partWhere}: punctajul anunțat (${part.points}) nu este suma itemilor (${sum})`);
      }
      part.items.forEach((item, itemIndex) => {
        const itemWhere = `${partWhere}, itemul #${itemIndex} (${item && item.id ? item.id : "fără id"})`;
        if (!item || typeof item !== "object") {
          errors.push(`${itemWhere}: nu este un obiect`);
          return;
        }
        if (typeof item.id !== "string" || !item.id.trim()) {
          errors.push(`${itemWhere}: id lipsă`);
        } else if (seenItems.has(item.id)) {
          errors.push(`${itemWhere}: id duplicat`);
        } else {
          seenItems.add(item.id);
        }
        if (!Number.isInteger(item.points) || item.points <= 0) {
          errors.push(`${itemWhere}: points trebuie să fie un număr întreg pozitiv`);
        }
        errors.push(...validateChoiceItem(item, itemWhere));
      });
    });
  });
  return errors;
}

/**
 * Every item of a paper in reading order, each carrying the part it belongs to
 * so the paper can show „Subiectul I” above the right questions.
 */
export function flattenModelItems(model) {
  return model.parts.flatMap((part) =>
    part.items.map((item) => ({ ...item, partId: part.id, partLabel: part.label }))
  );
}

/**
 * Grade a finished paper in points, the way the barem does: every item is worth
 * what it declares, blanks score zero, and MODEL_BONUS_POINTS are added for the
 * „din oficiu” points. `answers` maps item id → chosen option index.
 */
export function computeModelResult(model, answers) {
  const items = flattenModelItems(model);
  const maxPoints =
    items.reduce((total, item) => total + item.points, 0) + MODEL_BONUS_POINTS;
  const correct = items.filter((item) => answers[item.id] === item.correctIndex);
  const earned =
    correct.reduce((total, item) => total + item.points, 0) + MODEL_BONUS_POINTS;
  return {
    points: earned,
    maxPoints,
    correct: correct.length,
    total: items.length,
    missed: items.filter((item) => answers[item.id] !== item.correctIndex),
    unanswered: items.filter((item) => answers[item.id] === undefined).length,
    parts: model.parts.map((part) => ({
      id: part.id,
      label: part.label,
      points: part.items.reduce((total, item) => total + item.points, 0),
      earned: part.items
        .filter((item) => answers[item.id] === item.correctIndex)
        .reduce((total, item) => total + item.points, 0),
    })),
  };
}

/**
 * At the national exam the mark is the points divided by ten, so a 100-point
 * paper is a clean 10 and the 10 „din oficiu” are already the floor of 1.
 */
export function formatModelMark(points, maxPoints) {
  if (maxPoints <= 0) return "1";
  const tenths = Math.round((100 * points) / maxPoints);
  return tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1);
}

export function createProgress() {
  return {
    categories: {},
    wrongIds: [],
    lessons: {},
    exam: { runs: 0, bestScore: 0 },
    models: {},
    gradeFilter: null,
    // Repetiție spațiată: id întrebare → { box, due, seen, right }.
    items: {},
    // Ultimele răspunsuri, [id, 0|1, zi], cele mai noi la final.
    log: [],
    // Zi → [răspunsuri, corecte].
    days: {},
    // Carnetul de note: lucrările predate.
    history: [],
    // Itemii scriși din antrenamentul zilei: id → { day, points, max }, ultima rezolvare.
    written: {},
    // Exercițiile de scriere duse până la barem: { id, day, points, max }.
    essays: [],
    examDate: DEFAULT_EXAM_DATE,
  };
}

/**
 * A wrong answer queues the question for review; a correct one clears it.
 * Returns a new progress object; the input is never mutated.
 */
export function recordAnswer(progress, questionId, correct) {
  let wrongIds;
  if (correct) {
    wrongIds = progress.wrongIds.filter((id) => id !== questionId);
  } else if (progress.wrongIds.includes(questionId)) {
    wrongIds = [...progress.wrongIds];
  } else {
    wrongIds = [...progress.wrongIds, questionId];
  }
  return { ...progress, wrongIds };
}

/**
 * Close a finished session: bump the category's session count and keep the
 * best score. Review sessions (no category) leave the stats untouched.
 */
export function recordSessionEnd(progress, categoryId, score) {
  if (!categoryId) return progress;
  const previous = progress.categories[categoryId] || { sessions: 0, bestScore: 0 };
  return {
    ...progress,
    categories: {
      ...progress.categories,
      [categoryId]: {
        sessions: previous.sessions + 1,
        bestScore: Math.max(previous.bestScore, score),
      },
    },
  };
}

/**
 * Close a finished lesson quiz, keeping the best score for that lesson.
 * Deliberately touches nothing else: lesson quizzes never feed the category
 * stats or the review list.
 */
export function recordLessonScore(progress, lessonId, score) {
  const previous = progress.lessons[lessonId];
  const bestScore = previous ? Math.max(previous.bestScore, score) : score;
  return {
    ...progress,
    lessons: { ...progress.lessons, [lessonId]: { bestScore } },
  };
}

/**
 * Close a finished exam: bump the run count, keep the best score, and queue
 * every missed question for review. Deliberately leaves `categories` alone —
 * those track ten-question single-area sessions, which a mixed twenty-question
 * paper is not comparable to.
 */
export function recordExamRun(progress, result) {
  const withWrong = result.missed.reduce(
    (acc, question) => recordAnswer(acc, question.id, false),
    progress
  );
  return {
    ...withWrong,
    exam: {
      runs: progress.exam.runs + 1,
      bestScore: Math.max(progress.exam.bestScore, result.score),
    },
  };
}

/**
 * Close a finished model paper: bump its run count and keep the best points.
 */
export function recordModelRun(progress, modelId, result) {
  const previous = progress.models[modelId] || { runs: 0, bestPoints: 0 };
  return {
    ...progress,
    models: {
      ...progress.models,
      [modelId]: {
        runs: previous.runs + 1,
        bestPoints: Math.max(previous.bestPoints, result.points),
      },
    },
  };
}

/**
 * @returns {string | null} card line for one model, or null when never taken
 */
export function describeModelProgress(progress, modelId, maxPoints) {
  const stats = progress.models[modelId];
  if (!stats || stats.runs === 0) return null;
  const runsLabel = stats.runs === 1 ? "o rezolvare" : `${stats.runs} rezolvări`;
  return `Cel mai bun punctaj: ${stats.bestPoints}/${maxPoints} · nota ${formatModelMark(stats.bestPoints, maxPoints)} · ${runsLabel}`;
}

/**
 * @returns {string | null} start-card status line, or null before the first run
 */
export function describeExamProgress(progress) {
  const stats = progress.exam;
  if (!stats || stats.runs === 0) return null;
  const runsLabel = stats.runs === 1 ? "1 simulare" : `${stats.runs} simulări`;
  return `Cel mai bun rezultat: ${stats.bestScore}/${EXAM_SIZE} · ${runsLabel}`;
}

/**
 * @returns {string} lesson-list status line for the mini quiz
 */
export function describeLessonProgress(progress, lessonId) {
  const stats = progress.lessons[lessonId];
  if (!stats) return "Verificare nefăcută";
  return `Cel mai bun scor: ${stats.bestScore}/${LESSON_QUIZ_SIZE}`;
}

/**
 * @returns {string | null} start-screen stats line, or null when the category
 * has never been practiced
 */
export function describeCategoryProgress(progress, categoryId) {
  const stats = progress.categories[categoryId];
  if (!stats || stats.sessions === 0) return null;
  const sessionsLabel = stats.sessions === 1 ? "1 sesiune" : `${stats.sessions} sesiuni`;
  return `Cel mai bun scor: ${stats.bestScore}/${SESSION_SIZE} · ${sessionsLabel}`;
}

/**
 * Romanian count phrase: „o întrebare", „3 întrebări", „20 de întrebări".
 */
export function formatQuestionCount(count) {
  if (count === 1) return "o întrebare";
  if (count < 20) return `${count} întrebări`;
  return `${count} de întrebări`;
}

export function buildSummaryMessage(score, total) {
  const ratio = total > 0 ? score / total : 0;
  if (ratio === 1) return "Zece curat. Nicio greșeală.";
  if (ratio >= 0.8) return "Foarte bine. Încă puțin și e zece.";
  if (ratio >= 0.5) return "Bine pentru început. Citește explicațiile de mai jos.";
  return "Mai e de lucru aici. Citește explicațiile, apoi mai încearcă o dată.";
}

export function serializeProgress(progress) {
  return JSON.stringify(progress);
}

/**
 * Parse saved progress, tolerating missing, corrupt, or foreign data by
 * falling back to a fresh start — the app must never crash on bad storage.
 */
export function deserializeProgress(raw) {
  const fallback = createProgress();
  if (typeof raw !== "string" || !raw) return fallback;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fallback;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fallback;
  const progress = createProgress();
  if (parsed.categories && typeof parsed.categories === "object") {
    for (const [id, stats] of Object.entries(parsed.categories)) {
      if (
        stats &&
        Number.isInteger(stats.sessions) &&
        stats.sessions >= 0 &&
        Number.isInteger(stats.bestScore) &&
        stats.bestScore >= 0
      ) {
        progress.categories[id] = { sessions: stats.sessions, bestScore: stats.bestScore };
      }
    }
  }
  if (Array.isArray(parsed.wrongIds)) {
    progress.wrongIds = [...new Set(parsed.wrongIds.filter((id) => typeof id === "string"))];
  }
  // Absent on progress saved before lessons shipped — those visits just start
  // with no lesson scores rather than failing to load.
  if (parsed.lessons && typeof parsed.lessons === "object" && !Array.isArray(parsed.lessons)) {
    for (const [id, stats] of Object.entries(parsed.lessons)) {
      if (
        stats &&
        Number.isInteger(stats.bestScore) &&
        stats.bestScore >= 0 &&
        stats.bestScore <= LESSON_QUIZ_SIZE
      ) {
        progress.lessons[id] = { bestScore: stats.bestScore };
      }
    }
  }
  // Absent on progress saved before the exam shipped — those visits just start
  // with no exam history rather than failing to load.
  const exam = parsed.exam;
  if (
    exam &&
    typeof exam === "object" &&
    !Array.isArray(exam) &&
    Number.isInteger(exam.runs) &&
    exam.runs >= 0 &&
    Number.isInteger(exam.bestScore) &&
    exam.bestScore >= 0 &&
    exam.bestScore <= EXAM_SIZE
  ) {
    progress.exam = { runs: exam.runs, bestScore: exam.bestScore };
  }
  // Absent on progress saved before the exam models shipped — those visits just
  // start with no model history rather than failing to load.
  if (parsed.models && typeof parsed.models === "object" && !Array.isArray(parsed.models)) {
    for (const [id, stats] of Object.entries(parsed.models)) {
      if (
        stats &&
        Number.isInteger(stats.runs) &&
        stats.runs >= 0 &&
        Number.isInteger(stats.bestPoints) &&
        stats.bestPoints >= 0
      ) {
        progress.models[id] = { runs: stats.runs, bestPoints: stats.bestPoints };
      }
    }
  }
  // Absent on progress saved before the filter shipped, and anything unexpected
  // falls back to „toate clasele” rather than hiding material.
  progress.gradeFilter = normalizeGradeFilter(parsed.gradeFilter);
  readTrainingData(parsed, progress);
  return progress;
}

// ---------------------------------------------------------------------------
// Zile

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isPoints = (value) => Number.isFinite(value) && value >= 0;
const isCount = (value) => Number.isInteger(value) && value >= 0;

/** Ziua locală, YYYY-MM-DD: pentru copil, „azi” se schimbă la miezul nopții lui. */
export function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toUtc(day) {
  const [year, month, date] = day.split("-").map(Number);
  return Date.UTC(year, month - 1, date);
}

export function addDays(day, count) {
  return new Date(toUtc(day) + count * 86400000).toISOString().slice(0, 10);
}

/** Zile de la `from` la `to`; negativ dacă `to` a trecut. */
export function daysBetween(from, to) {
  return Math.round((toUtc(to) - toUtc(from)) / 86400000);
}

const MONTHS = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];

export function formatDay(day) {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month - 1]} ${year}`;
}

/** „o zi”, „12 zile”, „21 de zile”, „119 zile”: „de” ține de ultimele două cifre. */
export function formatCount(count, one, many) {
  if (count === 1) return one;
  const tail = count % 100;
  return count !== 0 && (tail === 0 || tail >= 20) ? `${count} de ${many}` : `${count} ${many}`;
}

// ---------------------------------------------------------------------------
// Antrenament cu repetiție spațiată

// Zile până la următoarea întâlnire, după câte răspunsuri corecte la rând.
export const REVIEW_INTERVALS = [1, 2, 4, 9, 20, 45];

function readTrainingData(parsed, progress) {
  if (isObject(parsed.items)) {
    for (const [id, item] of Object.entries(parsed.items)) {
      if (!isObject(item) || !isDay(item.due) || !isCount(item.box) || item.box >= REVIEW_INTERVALS.length) continue;
      if (!isCount(item.seen) || !isCount(item.right)) continue;
      progress.items[id] = { box: item.box, due: item.due, seen: item.seen, right: item.right };
    }
  }
  if (Array.isArray(parsed.log)) {
    progress.log = parsed.log
      .filter((row) => Array.isArray(row) && typeof row[0] === "string" && (row[1] === 0 || row[1] === 1) && isDay(row[2]))
      .map((row) => row.slice(0, 3))
      .slice(-LOG_LIMIT);
  }
  if (isObject(parsed.days)) {
    for (const [day, counts] of Object.entries(parsed.days)) {
      if (isDay(day) && Array.isArray(counts) && isCount(counts[0]) && isCount(counts[1])) {
        progress.days[day] = [counts[0], counts[1]];
      }
    }
  }
  if (Array.isArray(parsed.history)) {
    progress.history = parsed.history
      .filter(
        (entry) =>
          isObject(entry) &&
          typeof entry.id === "string" &&
          typeof entry.title === "string" &&
          typeof entry.kind === "string" &&
          isDay(entry.day) &&
          isCount(entry.points) &&
          isCount(entry.max) &&
          entry.max > 0
      )
      .map(({ id, title, kind, day, points, max, pending }) => ({ id, title, kind, day, points, max, pending: pending === true }))
      .slice(-HISTORY_LIMIT);
  }
  if (isObject(parsed.written)) {
    for (const [id, entry] of Object.entries(parsed.written)) {
      if (isObject(entry) && isDay(entry.day) && isPoints(entry.points) && isCount(entry.max) && entry.max > 0) {
        progress.written[id] = { day: entry.day, points: entry.points, max: entry.max };
      }
    }
  }
  if (Array.isArray(parsed.essays)) {
    progress.essays = parsed.essays
      .filter((entry) => isObject(entry) && typeof entry.id === "string" && isDay(entry.day) && isPoints(entry.points) && isCount(entry.max) && entry.max > 0)
      .map(({ id, day, points, max }) => ({ id, day, points, max }))
      .slice(-HISTORY_LIMIT);
  }
  if (isDay(parsed.examDate) || parsed.examDate === null) progress.examDate = parsed.examDate;
}

/**
 * Amestecă variantele unei întrebări. Fără asta, o întrebare revăzută se
 * rezolvă din memoria poziției, nu din gramatică.
 */
export function shuffleOptions(question, rng = Math.random) {
  const order = shuffle(question.options.map((_, index) => index), rng);
  return {
    ...question,
    options: order.map((index) => question.options[index]),
    correctIndex: order.indexOf(question.correctIndex),
  };
}

/**
 * Notează un răspuns din antrenament: lista de reluat, programarea următoarei
 * întâlniri, jurnalul și ziua. Răspuns greșit → întrebarea revine mâine.
 */
export function recordPractice(progress, questionId, correct, today) {
  const before = progress.items[questionId];
  // Un răspuns corect înainte de termen nu urcă treapta: a doua oară în aceeași
  // zi își amintește răspunsul, nu regula.
  const early = correct && before && before.due > today;
  const box = !correct ? 0 : early ? before.box : before ? Math.min(before.box + 1, REVIEW_INTERVALS.length - 1) : 1;
  const [answered, right] = progress.days[today] || [0, 0];
  return {
    ...recordAnswer(progress, questionId, correct),
    items: {
      ...progress.items,
      [questionId]: {
        box,
        due: early ? before.due : addDays(today, REVIEW_INTERVALS[box]),
        seen: (before ? before.seen : 0) + 1,
        right: (before ? before.right : 0) + (correct ? 1 : 0),
      },
    },
    log: [...progress.log, [questionId, correct ? 1 : 0, today]].slice(-LOG_LIMIT),
    days: { ...progress.days, [today]: [answered + 1, right + (correct ? 1 : 0)] },
  };
}

/** Ultimele `limit` răspunsuri grupate după o cheie a întrebării. */
function groupRecent(bank, progress, keyOf, limit) {
  const byId = new Map(bank.map((question) => [question.id, question]));
  const groups = new Map();
  for (const [id, right] of progress.log) {
    const question = byId.get(id);
    if (!question) continue;
    const key = keyOf(question);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(right);
  }
  const stats = {};
  for (const [key, all] of groups) {
    const recent = all.slice(-limit);
    const right = recent.reduce((sum, value) => sum + value, 0);
    stats[key] = { answered: recent.length, right, ratio: right / recent.length, recent };
  }
  return stats;
}

/** Stăpânirea pe teme, din ultimele 10 răspunsuri: ce știe acum, nu în septembrie. */
export function topicStats(bank, progress) {
  return groupRecent(bank, progress, (question) => question.topic, 10);
}

export function categoryStats(bank, progress) {
  return groupRecent(bank, progress, (question) => question.category, 20);
}

/** Temele cu cel puțin 3 răspunsuri și sub 70% corecte, cele mai slabe întâi. */
export function weakTopics(bank, progress) {
  return Object.entries(topicStats(bank, progress))
    .filter(([, stats]) => stats.answered >= 3 && stats.ratio < 0.7)
    .map(([topic, stats]) => ({ topic, ...stats }))
    .sort((a, b) => a.ratio - b.ratio || b.answered - a.answered);
}

// La examen doar 7 itemi a câte 2 puncte au variante de răspuns.
export const GRID_POINTS = 14;
export const ESTIMATE_PER_AREA = 8;

/**
 * Câte puncte ar lua azi la itemii cu variante. Tace până are destule
 * răspunsuri din fiecare arie: o medie din trei arii ar ascunde tocmai ce lipsește.
 * @returns {{points: number|null, max: number, missing: string[]}} `missing` = ariile cu prea puține răspunsuri
 */
export function estimateGrid(bank, progress) {
  const stats = categoryStats(bank, progress);
  const missing = CATEGORIES.map((category) => category.id).filter((id) => !stats[id] || stats[id].answered < ESTIMATE_PER_AREA);
  if (missing.length > 0) return { points: null, max: GRID_POINTS, missing };
  const average = CATEGORIES.reduce((sum, category) => sum + stats[category.id].ratio, 0) / CATEGORIES.length;
  return { points: Math.round(average * GRID_POINTS), max: GRID_POINTS, missing };
}

/**
 * Antrenamentul de azi: întâi întrebările scadente (cele mai nesigure primele),
 * apoi una-două din temele slabe, apoi întrebări noi, pe rând din fiecare arie.
 * @returns {{questions: object[], review: number, weak: number, fresh: number}}
 */
export function buildDailySession(bank, progress, today, rng = Math.random) {
  const picked = new Map();
  const take = (questions, limit) => {
    let count = 0;
    for (const question of questions) {
      if (count >= limit || picked.size >= SESSION_SIZE) break;
      if (picked.has(question.id)) continue;
      picked.set(question.id, question);
      count += 1;
    }
    return count;
  };
  const stateOf = (question) => progress.items[question.id];
  const due = shuffle(bank, rng)
    .filter((question) => {
      const state = stateOf(question);
      // Greșelile dinaintea repetiției spațiate nu au stare, dar tot trebuie reluate.
      return state ? state.due <= today : progress.wrongIds.includes(question.id);
    })
    .sort((a, b) => (stateOf(a)?.box ?? 0) - (stateOf(b)?.box ?? 0));
  const review = take(due, 6);

  const unseen = shuffle(bank.filter((question) => !stateOf(question)), rng);
  const weakIds = weakTopics(bank, progress).slice(0, 3).map((entry) => entry.topic);
  const weak = take(unseen.filter((question) => weakIds.includes(question.topic)), 2);

  const pools = CATEGORIES.map((category) => unseen.filter((question) => question.category === category.id));
  const interleaved = [];
  for (let round = 0; pools.some((pool) => pool.length > round); round++) {
    interleaved.push(...shuffle(pools.map((pool) => pool[round]).filter(Boolean), rng));
  }
  const fresh = take(interleaved, SESSION_SIZE);
  // Banca e epuizată: completează cu ce urmează oricum cel mai curând.
  const soonest = [...bank].filter(stateOf).sort((a, b) => stateOf(a).due.localeCompare(stateOf(b).due));
  const extra = take(soonest, SESSION_SIZE);
  return { questions: shuffle([...picked.values()], rng), review: review + extra, weak, fresh };
}

export function buildTopicSession(bank, topic, progress, rng = Math.random) {
  const pool = shuffle(bank.filter((question) => question.topic === topic), rng);
  const seen = (question) => (progress.items[question.id] ? progress.items[question.id].box + 1 : 0);
  return pool.sort((a, b) => seen(a) - seen(b)).slice(0, SESSION_SIZE);
}

// ---------------------------------------------------------------------------
// Scrisul de zi cu zi: 76 de puncte din 100 nu se iau alegând o variantă

export const writtenToday = (progress, today) => Object.values(progress.written).some((entry) => entry.day === today);

/**
 * Itemul scris al zilei: întâi cei nefăcuți, în ordinea din fișier (care
 * alternează felurile), apoi cei cu punctaj mic, cei mai vechi primii.
 */
export function pickDailyItem(items, progress, today) {
  const done = (item) => progress.written[item.id];
  const allowed = progress.gradeFilter === null ? items : items.filter((item) => item.grade <= progress.gradeFilter);
  const open = allowed.filter((item) => done(item)?.day !== today);
  const ratio = (item) => done(item).points / done(item).max;
  return (
    open.find((item) => !done(item)) ||
    [...open].sort((a, b) => ratio(a) - ratio(b) || done(a).day.localeCompare(done(b).day))[0] ||
    null
  );
}

export function recordWritten(progress, id, points, max, today) {
  return { ...progress, written: { ...progress.written, [id]: { day: today, points, max } } };
}

/** Un exercițiu de scriere terminat; punctele se rescriu cât timp își dă punctele în aceeași zi. */
export function recordEssay(progress, id, points, max, today) {
  const rest = progress.essays.filter((entry) => !(entry.id === id && entry.day === today));
  return { ...progress, essays: [...rest, { id, day: today, points, max }].slice(-HISTORY_LIMIT) };
}

/** Exercițiul de scriere al săptămânii: cel mai demult lucrat; `null` dacă săptămâna are deja unul. */
export function weeklyWriting(tasks, progress, today) {
  const monday = weekActivity(progress, today)[0].day;
  const papersDone = progress.history.some((entry) => entry.kind === "completa" && entry.day >= monday);
  if (papersDone || progress.essays.some((entry) => entry.day >= monday)) return null;
  const last = (task) => progress.essays.filter((entry) => entry.id === task.id).map((entry) => entry.day).sort().pop() || "";
  return [...tasks].sort((a, b) => last(a).localeCompare(last(b)))[0] || null;
}

/** Săptămâna curentă, de luni până duminică. */
export function weekActivity(progress, today) {
  const weekday = (new Date(toUtc(today)).getUTCDay() + 6) % 7;
  return ["luni", "marți", "miercuri", "joi", "vineri", "sâmbătă", "duminică"].map((name, index) => {
    const day = addDays(today, index - weekday);
    return { name, day, answered: (progress.days[day] || [0])[0], isToday: day === today, isFuture: day > today };
  });
}

/** Zile la rând cu antrenament; azi nelucrat încă nu rupe șirul. */
export function currentStreak(progress, today) {
  let day = progress.days[today] ? today : addDays(today, -1);
  let count = 0;
  while (progress.days[day]) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

// ---------------------------------------------------------------------------
// Lucrări: aceeași formă pentru simularea rapidă, lucrările grilă și cele complete
// { id, kind, title, minutes, texts, sections: [{ label, items }], bonus }

export function simulationPaper(questions, rng = Math.random) {
  return {
    id: "simulare",
    kind: "simulare",
    title: "Simulare rapidă",
    minutes: EXAM_MINUTES,
    texts: [],
    bonus: 0,
    sections: [
      {
        label: "Grilă din toată materia",
        items: buildExamSession(questions, rng).map((question) => ({ ...question, type: "choice", points: 1 })),
      },
    ],
  };
}

export function gridPaper(model) {
  return {
    id: model.id,
    kind: "grila",
    title: model.title,
    minutes: model.minutes,
    texts: model.texts,
    bonus: MODEL_BONUS_POINTS,
    sections: model.parts.map((part) => ({
      label: part.label,
      items: part.items.map((item) => ({ ...item, type: "choice" })),
    })),
  };
}

export function fullPaper(paper) {
  return { ...paper, kind: "completa", bonus: MODEL_BONUS_POINTS };
}

export function prepareItem(item, rng = Math.random) {
  if (item.type === "choice") return shuffleOptions(item, rng);
  if (item.type !== "forms") return item;
  const flips = item.pairs.map(() => rng() < 0.5);
  return {
    ...item,
    pairs: item.pairs.map((pair, i) => (flips[i] ? [pair[1], pair[0]] : pair)),
    answers: item.answers.map((answer, i) => (flips[i] ? 1 - answer : answer)),
  };
}

/** Amestecă variantele și perechile o singură dată, la începutul lucrării. */
export function preparePaper(paper, rng = Math.random) {
  return {
    ...paper,
    sections: paper.sections.map((section) => ({
      ...section,
      items: section.items.map((item) => prepareItem(item, rng)),
    })),
  };
}

export function paperItems(paper) {
  return paper.sections.flatMap((section) => section.items.map((item) => ({ ...item, section: section.label })));
}

/** Fără diacritice, majuscule și semne: „Magazie.” și „magazie” sunt același răspuns. */
export function normalizeAnswer(text) {
  return String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(text) {
  return String(text).split(/\s+/).filter((chunk) => /[\p{L}\p{N}]/u.test(chunk)).length;
}

const CONTENT_CRITERIA = (kind) => [
  { label: "Ai precizat mesajul sau o semnificație a textului", points: 1 },
  { label: "Ai precizat tema", points: 1 },
  { label: `Primul element specific textului ${kind}`, points: 2, partial: true },
  { label: `Al doilea element specific textului ${kind}`, points: 2, partial: true },
  { label: "Interpretarea primei secvențe din text", points: 2, partial: true },
  { label: "Interpretarea celei de-a doua secvențe", points: 2, partial: true },
  { label: "Ai menționat o emoție sau un sentiment", points: 1 },
  { label: "Ai justificat alegerea emoției", points: 1 },
];

const WRITING_CRITERIA = [
  { label: "Paragrafele sunt marcate corect", points: 1 },
  { label: "Textul este coerent de la început la sfârșit", points: 1 },
  { label: "Cuvintele sunt folosite cu sensul potrivit: cel mult 2 greșeli", points: 1 },
  { label: "Gramatica este corectă: cel mult o greșeală", points: 1 },
  { label: "Ideile sunt exprimate clar", points: 1 },
  { label: "Ortografia: cel mult o greșeală", points: 1 },
  { label: "Punctuația: cel mult 2 greșeli", points: 1 },
  { label: "Scrisul se citește ușor", points: 1 },
].map((criterion) => ({ ...criterion, needsWords: true }));

/** Criteriile de notare ale unui item scris; compunerea le are pe cele din baremul oficial. */
export function criteriaOf(item) {
  if (item.type === "essay") return [...CONTENT_CRITERIA(item.kind), ...WRITING_CRITERIA];
  return item.criteria || [];
}

export function wordCheck(item, answer) {
  const onPaper = Boolean(answer && answer.onPaper);
  const words = onPaper ? Number(answer.words) || 0 : countWords((answer && answer.text) || "");
  const enough = words >= (item.minWords || 0) && (!item.maxWords || words <= item.maxWords);
  return { words, enough, onPaper };
}

export const meetsNeeds = (criterion, marks = []) => (criterion.needs || []).every((index) => marks[index] > 0);

/** Scris pe foaie, cu limită de cuvinte, dar fără număr: baremul nu poate fi aplicat încă. */
export const lacksWordCount = (item, answer) => Boolean(item.minWords && answer && answer.onPaper && !(Number(answer.words) > 0));

/**
 * Punctele unui item scris, după criteriile bifate. Regulile din barem:
 * numărul de cuvinte se verifică singur, punctele de formă (`gated`) se dau
 * doar dacă s-a obținut ceva la conținut, un criteriu cu `needs` cere punctele
 * criteriilor numite acolo, iar la compunere partea de redactare
 * (`needsWords`) cere minimum 150 de cuvinte.
 */
export function scoreWritten(item, answer, marks = []) {
  const criteria = criteriaOf(item);
  const check = wordCheck(item, answer);
  const blank = !check.onPaper && check.words === 0;
  const raw = criteria.map((criterion, index) =>
    criterion.auto === "words" ? (check.enough ? criterion.points : 0) : Math.min(marks[index] || 0, criterion.points)
  );
  const content = criteria.reduce(
    (sum, criterion, index) => sum + (criterion.gated || criterion.needsWords ? 0 : raw[index]),
    0
  );
  const points = criteria.map((criterion, index) => {
    if (blank) return 0;
    if (criterion.gated && content === 0) return 0;
    if (!meetsNeeds(criterion, raw)) return 0;
    if (criterion.needsWords && (!check.enough || content === 0)) return 0;
    return raw[index];
  });
  return { points, earned: points.reduce((sum, value) => sum + value, 0), blank, ...check };
}

export const isWritten = (item) => item.type === "open" || item.type === "essay";

export function isAnswered(item, answer) {
  if (answer === undefined || answer === null) return false;
  if (item.type === "choice") return Number.isInteger(answer);
  if (isWritten(item)) return Boolean(answer.onPaper) || countWords(answer.text || "") > 0;
  const expected = { gaps: item.answers, truefalse: item.statements, match: item.rows, forms: item.pairs }[item.type];
  return expected.every((_, index) => answer[index] !== undefined && answer[index] !== null && answer[index] !== "");
}

/** Ce răspunsuri din item sunt corecte, unul câte unul. */
export function checkParts(item, answer) {
  const given = Array.isArray(answer) ? answer : [];
  switch (item.type) {
    case "choice":
      return [answer === item.correctIndex];
    case "gaps":
      return item.answers.map((accepted, i) => accepted.some((word) => normalizeAnswer(word) === normalizeAnswer(given[i] ?? "")));
    case "truefalse":
      return item.statements.map((statement, i) => given[i] === statement.answer);
    case "match":
      return item.rows.map((row, i) => given[i] === row.answer);
    case "forms":
      return item.answers.map((right, i) => given[i] === right);
    default:
      return [];
  }
}

export function scoreItem(item, answer, marks) {
  if (isWritten(item)) return scoreWritten(item, answer, marks).earned;
  const parts = checkParts(item, answer);
  return (item.points / parts.length) * parts.filter(Boolean).length;
}

/** Mai are criterii la care nu s-a hotărât nimeni? Un 0 dat pe față este o hotărâre. */
export function needsMarks(item, answer, marks = []) {
  if (lacksWordCount(item, answer)) return true;
  const { enough } = wordCheck(item, answer);
  return criteriaOf(item).some(
    (criterion, index) =>
      criterion.auto !== "words" &&
      !(criterion.needsWords && !enough) &&
      // Un „fără greșeli” blocat de un 0 la cerință nu mai așteaptă nicio hotărâre.
      !(criterion.needs || []).some((needed) => marks[needed] === 0) &&
      !Number.isInteger(marks[index])
  );
}

/**
 * @param {Record<string, any>} answers răspunsuri pe id de item
 * @param {Record<string, number[]>} marks punctele date la barem itemilor scriși
 */
export function computePaperResult(paper, answers, marks = {}) {
  const sections = paper.sections.map((section) => ({
    label: section.label,
    max: section.items.reduce((sum, item) => sum + item.points, 0),
    points: section.items.reduce((sum, item) => sum + scoreItem(item, answers[item.id], marks[item.id]), 0),
  }));
  const written = paperItems(paper).filter((item) => isWritten(item) && isAnswered(item, answers[item.id]));
  return {
    sections,
    points: sections.reduce((sum, section) => sum + section.points, 0) + paper.bonus,
    max: sections.reduce((sum, section) => sum + section.max, 0) + paper.bonus,
    toGrade: written.filter((item) => needsMarks(item, answers[item.id], marks[item.id])).length,
  };
}

/** Nota unei lucrări: împărțire la zece când are puncte din oficiu, altfel pe scara 1–10. */
export function paperMark(points, max, hasBonus) {
  return hasBonus ? formatModelMark(points, max) : formatMark(points, max);
}

export function saveToHistory(progress, entry) {
  const rest = progress.history.filter((existing) => existing.id !== entry.id);
  return { ...progress, history: [...rest, entry].slice(-HISTORY_LIMIT) };
}

function validateWrittenItem(item, where) {
  const errors = [];
  const sum = criteriaOf(item).reduce((total, criterion) => total + criterion.points, 0);
  if (sum !== item.points) errors.push(`${where}: criteriile dau ${sum} puncte, nu ${item.points}`);
  if (typeof item.model !== "string" || !item.model.trim()) errors.push(`${where}: răspuns model lipsă`);
  return errors;
}

function validatePaperItem(item, where) {
  if (item.type === "choice") return validateChoiceItem(item, where);
  if (isWritten(item)) return validateWrittenItem(item, where);
  const errors = [];
  if (item.type === "gaps" || item.type === "forms") {
    const slots = item.template.split("___").length - 1;
    if (slots !== item.answers.length) errors.push(`${where}: ${slots} spații, ${item.answers.length} răspunsuri`);
    if (item.type === "forms" && item.pairs.length !== slots) errors.push(`${where}: perechi lipsă`);
  } else if (item.type === "match") {
    if (item.rows.some((row) => !item.choices.includes(row.answer))) errors.push(`${where}: răspuns absent din listă`);
  } else if (item.type !== "truefalse") errors.push(`${where}: tip necunoscut`);
  return errors;
}

/** Itemii scriși din antrenamentul zilei: { id, label, grade, topic, text?, item }. */
export function validateDailyBank(entries) {
  if (!Array.isArray(entries)) return ["banca de itemi scriși nu este o listă"];
  const seen = new Set();
  return entries.flatMap((entry) => {
    const errors = validatePaperItem(entry.item, entry.id);
    if (seen.has(entry.id)) errors.push(`${entry.id}: id duplicat`);
    seen.add(entry.id);
    if (!VALID_GRADES.has(entry.grade)) errors.push(`${entry.id}: grade trebuie să fie un an între 5 și 8`);
    return errors;
  });
}

export function validatePaperBank(papers) {
  if (!Array.isArray(papers)) return ["banca de lucrări nu este o listă"];
  const errors = [];
  const seen = new Set();
  for (const paper of papers) {
    const total = paperItems(paper).reduce((sum, item) => sum + item.points, 0) + MODEL_BONUS_POINTS;
    if (total !== 100) errors.push(`${paper.id}: are ${total} de puncte, nu 100`);
    for (const item of paperItems(paper)) {
      const where = `${paper.id}, ${item.id}`;
      if (seen.has(item.id)) errors.push(`${where}: id duplicat`);
      seen.add(item.id);
      errors.push(...validatePaperItem(item, where));
    }
  }
  return errors;
}

export function validateWritingBank(tasks, models) {
  if (!Array.isArray(tasks)) return ["banca de scriere nu este o listă"];
  return tasks.flatMap((task) => {
    const model = models.find((entry) => entry.id === task.source.model);
    const errors = validateWrittenItem(task.item, task.id);
    if (!model || task.source.texts.some((index) => !model.texts[index])) errors.push(`${task.id}: text sursă lipsă`);
    return errors;
  });
}

// ---------------------------------------------------------------------------
// Raport și copie de siguranță

/** Rezumat în cuvinte simple, de trimis unui părinte sau profesorului. */
export function buildReport(progress, bank, topicLabel, today) {
  const from = addDays(today, -6);
  const week = Object.entries(progress.days).filter(([day]) => day >= from && day <= today);
  const answered = week.reduce((sum, [, counts]) => sum + counts[0], 0);
  const right = week.reduce((sum, [, counts]) => sum + counts[1], 0);
  const lines = [`Zece la română, raport din ${formatDay(today)}`, ""];
  lines.push(
    answered === 0
      ? "În ultimele 7 zile nu a exersat."
      : `În ultimele 7 zile a lucrat ${week.length === 1 ? "într-o zi" : `în ${formatCount(week.length, "", "zile")}`}: ${formatCount(answered, "un răspuns", "răspunsuri")}, ${right} corecte.`
  );
  const grid = estimateGrid(bank, progress);
  if (grid.points !== null) lines.push(`La itemii cu variante ar lua acum cam ${grid.points} din ${grid.max} puncte.`);
  const wrote = Object.values(progress.written).filter((entry) => entry.day >= from && entry.day <= today).length;
  const essays = progress.essays.filter((entry) => entry.day >= from && entry.day <= today).length;
  if (answered > 0 || wrote + essays > 0) {
    lines.push(wrote + essays === 0 ? "Nu a scris niciun răspuns." : `A scris ${formatCount(wrote + essays, "un răspuns", "răspunsuri")} după barem.`);
  }
  const weak = weakTopics(bank, progress).slice(0, 3);
  if (weak.length > 0) {
    lines.push("", "De repetat:");
    for (const entry of weak) lines.push(`- ${topicLabel(entry.topic)} (${entry.right} din ${entry.answered} corecte)`);
  }
  const recent = progress.history.slice(-3).reverse();
  if (recent.length > 0) {
    lines.push("", "Ultimele lucrări:");
    for (const entry of recent) {
      const value = paperMark(entry.points, entry.max, entry.kind !== "simulare").replace(".", ",");
      const result = entry.pending ? "fără notă încă, răspunsurile scrise așteaptă puncte" : `nota ${value}`;
      lines.push(`- ${entry.title}, ${formatDay(entry.day)}: ${result}`);
    }
  }
  return lines.join("\n");
}

const isAnswerSheet = (value) =>
  isObject(value) &&
  typeof value.runId === "string" &&
  isObject(value.answers) &&
  isObject(value.marks) &&
  isObject(value.paper) &&
  Array.isArray(value.paper.sections) &&
  value.paper.sections.every((section) => isObject(section) && Array.isArray(section.items));

/** O lucrare începută, citită din stocare; `null` dacă nu se poate continua. */
export function readPaper(value) {
  if (!isAnswerSheet(value) || !Number.isFinite(value.remaining)) return null;
  const count = paperItems(value.paper).length;
  return Number.isInteger(value.index) && value.index >= 0 && value.index < count ? value : null;
}

export const GRADED_LIMIT = 8;

/** Lucrările predate, cele mai noi la final. */
export function readGraded(value) {
  return Array.isArray(value) ? value.filter(isAnswerSheet).slice(-GRADED_LIMIT) : [];
}

/** Pune o lucrare predată la păstrare. Când nu mai e loc, iese întâi una cu baremul terminat. */
export function keepGraded(list, sheet) {
  const next = [...list.filter((entry) => entry.runId !== sheet.runId), sheet];
  while (next.length > GRADED_LIMIT) {
    const older = next.slice(0, -1);
    const finished = older.findIndex((entry) => computePaperResult(entry.paper, entry.answers, entry.marks).toGrade === 0);
    next.splice(Math.max(finished, 0), 1);
  }
  return next;
}

/** Răspunsurile scrise salvate. O intrare stricată se repară sau se sare, nu blochează aplicația. */
export function readWriting(value, tasks) {
  if (!isObject(value)) return {};
  const known = new Set(tasks.map((task) => task.id));
  return Object.fromEntries(
    Object.entries(value)
      .filter(([id, entry]) => known.has(id) && isObject(entry))
      .map(([id, entry]) => [
        id,
        {
          text: typeof entry.text === "string" ? entry.text : "",
          onPaper: entry.onPaper === true,
          words: isCount(entry.words) ? entry.words : 0,
          marks: Array.isArray(entry.marks) ? entry.marks : [],
          done: entry.done === true,
        },
      ])
  );
}

/** Itemul scris al zilei, salvat ca o lucrare cu un singur item. */
export function readDailyItem(value, entries) {
  const entry = isObject(value) && entries.find((candidate) => candidate.id === value.id);
  if (!entry || !isDay(value.day) || !isObject(value.item) || value.item.id !== entry.item.id || value.item.type !== entry.item.type) return null;
  return { id: value.id, day: value.day, item: value.item, answer: value.answer ?? null, marks: Array.isArray(value.marks) ? value.marks : [], done: value.done === true };
}

/** Copia de siguranță: tot ce ar pierde copilul dacă schimbă telefonul. */
export function exportBackup({ progress, writing, paper, graded, daily }) {
  return JSON.stringify({ app: "zece-la-romana", version: 2, progress, writing, paper, graded, daily });
}

/**
 * @returns {null | {progress: object, writing: object, paper: object|null, graded: object[], daily: object|null}}
 * `null` dacă fișierul nu este o copie a aplicației. Copiile vechi aveau doar progresul.
 */
export function importBackup(raw, { tasks = [], dailyItems = [] } = {}) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(parsed)) return null;
  const source = parsed.app === "zece-la-romana" ? parsed.progress : parsed;
  if (!isObject(source) || !isObject(source.categories) || !Array.isArray(source.wrongIds)) return null;
  return {
    progress: deserializeProgress(JSON.stringify(source)),
    writing: readWriting(parsed.writing, tasks),
    paper: readPaper(parsed.paper),
    graded: readGraded(parsed.graded),
    daily: readDailyItem(parsed.daily, dailyItems),
  };
}

// ---------------------------------------------------------------------------
// Enunțul unei întrebări

const QUOTED = /„([^„”]+)”/g;

/** Bucățile unei propoziții; cele cerute de întrebare au `asked: true`. */
function markAsked(sentence, words) {
  const spans = [];
  for (const word of words) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const end = /[\p{L}\p{N}]$/u.test(word) ? "(?![\\p{L}\\p{N}])" : "";
    const found = [...sentence.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}${end}`, "giu"))];
    // De două ori în propoziție: nu știm care dintre ele este cea cerută.
    if (found.length !== 1) continue;
    const span = [found[0].index, found[0].index + found[0][0].length];
    if (span[1] - span[0] < sentence.length && !spans.some(([from, to]) => span[0] < to && from < span[1])) spans.push(span);
  }
  const parts = [];
  let at = 0;
  for (const [from, to] of spans.sort((a, b) => a[0] - b[0])) {
    if (from > at) parts.push({ text: sentence.slice(at, from), asked: false });
    parts.push({ text: sentence.slice(from, to), asked: true });
    at = to;
  }
  if (at < sentence.length) parts.push({ text: sentence.slice(at), asked: false });
  return parts;
}

/**
 * Desparte „Propoziția.” — cerința: în propozițiile de analizat și întrebare.
 * Enunțurile cu altă formă rămân întregi, cu `sentences` gol.
 */
export function splitPrompt(prompt) {
  const match = prompt.match(/^((?:„[^„”]+”)(?: \/ „[^„”]+”)*) — (.+)$/su);
  if (!match) return { sentences: [], question: prompt };
  const words = [...match[2].matchAll(QUOTED)].map((entry) => entry[1]);
  return {
    sentences: [...match[1].matchAll(QUOTED)].map((entry) => markAsked(entry[1], words)),
    question: match[2].charAt(0).toLocaleUpperCase("ro") + match[2].slice(1),
  };
}
