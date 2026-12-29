// Zece la română — grilă de antrenament pentru Evaluarea Națională.
// Pure functions below are unit tested from test/zece-la-romana-app.test.js;
// the DOM wiring at the bottom only runs in a browser.

export const STORAGE_KEY = "zece-la-romana.v1";
export const SESSION_SIZE = 10;
export const LESSON_QUIZ_SIZE = 3;
export const EXAM_SIZE = 20;
export const EXAM_MINUTES = 20;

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
  if (ratio === 1) return "Zece curat! Ești pregătit de examen la capitolul ăsta. 🎉";
  if (ratio >= 0.8) return "Aproape perfect! Încă puțin și e zece.";
  if (ratio >= 0.5) return "Bine! Reia greșelile și scorul urcă.";
  return "Nu te descuraja — fiecare greșeală explicată e un pas înainte.";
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
  return progress;
}

// ---------------------------------------------------------------------------
// DOM wiring — browser only.

if (typeof document !== "undefined") {
  const els = {
    start: document.getElementById("view-start"),
    quiz: document.getElementById("view-quiz"),
    summary: document.getElementById("view-summary"),
    categoryList: document.getElementById("category-list"),
    reviewCard: document.getElementById("review-card"),
    reviewCount: document.getElementById("review-count"),
    reviewStart: document.getElementById("review-start"),
    loadError: document.getElementById("load-error"),
    quizCategory: document.getElementById("quiz-category"),
    quizStep: document.getElementById("quiz-step"),
    quizPrompt: document.getElementById("quiz-prompt"),
    quizOptions: document.getElementById("quiz-options"),
    quizFeedback: document.getElementById("quiz-feedback"),
    feedbackVerdict: document.getElementById("feedback-verdict"),
    feedbackExplanation: document.getElementById("feedback-explanation"),
    quizNext: document.getElementById("quiz-next"),
    summaryScore: document.getElementById("summary-score"),
    summaryMessage: document.getElementById("summary-message"),
    summaryAgain: document.getElementById("summary-again"),
    summaryHome: document.getElementById("summary-home"),
    lessons: document.getElementById("view-lessons"),
    lesson: document.getElementById("view-lesson"),
    gradeFilter: document.getElementById("grade-filter"),
    lessonsHidden: document.getElementById("lessons-hidden"),
    lessonsCard: document.getElementById("lessons-card"),
    lessonsCount: document.getElementById("lessons-count"),
    lessonsOpen: document.getElementById("lessons-open"),
    lessonsHome: document.getElementById("lessons-home"),
    lessonGroups: document.getElementById("lesson-groups"),
    lessonBadge: document.getElementById("lesson-badge"),
    lessonTitle: document.getElementById("lesson-title"),
    lessonIntro: document.getElementById("lesson-intro"),
    lessonSections: document.getElementById("lesson-sections"),
    lessonTraps: document.getElementById("lesson-traps"),
    lessonQuizStep: document.getElementById("lesson-quiz-step"),
    lessonQuizPrompt: document.getElementById("lesson-quiz-prompt"),
    lessonQuizOptions: document.getElementById("lesson-quiz-options"),
    lessonQuizFeedback: document.getElementById("lesson-quiz-feedback"),
    lessonFeedbackVerdict: document.getElementById("lesson-feedback-verdict"),
    lessonFeedbackExplanation: document.getElementById("lesson-feedback-explanation"),
    lessonQuizNext: document.getElementById("lesson-quiz-next"),
    lessonQuizResult: document.getElementById("lesson-quiz-result"),
    lessonQuizScore: document.getElementById("lesson-quiz-score"),
    lessonQuizAgain: document.getElementById("lesson-quiz-again"),
    lessonPractice: document.getElementById("lesson-practice"),
    lessonBack: document.getElementById("lesson-back"),
    examIntro: document.getElementById("view-exam-intro"),
    exam: document.getElementById("view-exam"),
    examResult: document.getElementById("view-exam-result"),
    examCard: document.getElementById("exam-card"),
    examStats: document.getElementById("exam-stats"),
    examOpen: document.getElementById("exam-open"),
    examStart: document.getElementById("exam-start"),
    examCancel: document.getElementById("exam-cancel"),
    examClock: document.getElementById("exam-clock"),
    examStep: document.getElementById("exam-step"),
    examRemaining: document.getElementById("exam-remaining"),
    examPrompt: document.getElementById("exam-prompt"),
    examOptions: document.getElementById("exam-options"),
    examPrev: document.getElementById("exam-prev"),
    examNext: document.getElementById("exam-next"),
    examSubmit: document.getElementById("exam-submit"),
    examConfirm: document.getElementById("exam-confirm"),
    examScore: document.getElementById("exam-score"),
    examMark: document.getElementById("exam-mark"),
    examReview: document.getElementById("exam-review"),
    examAgain: document.getElementById("exam-again"),
    examHome: document.getElementById("exam-home"),
    modelsCard: document.getElementById("models-card"),
    modelsList: document.getElementById("models-list"),
    modelIntro: document.getElementById("view-model-intro"),
    modelIntroTitle: document.getElementById("model-intro-title"),
    modelIntroItems: document.getElementById("model-intro-items"),
    modelIntroMinutes: document.getElementById("model-intro-minutes"),
    modelStart: document.getElementById("model-start"),
    modelCancel: document.getElementById("model-cancel"),
    model: document.getElementById("view-model"),
    modelClock: document.getElementById("model-clock"),
    modelStep: document.getElementById("model-step"),
    modelRemaining: document.getElementById("model-remaining"),
    modelTexts: document.getElementById("model-texts"),
    modelTextsBody: document.getElementById("model-texts-body"),
    modelPart: document.getElementById("model-part"),
    modelPrompt: document.getElementById("model-prompt"),
    modelOptions: document.getElementById("model-options"),
    modelPrev: document.getElementById("model-prev"),
    modelNext: document.getElementById("model-next"),
    modelSubmit: document.getElementById("model-submit"),
    modelConfirm: document.getElementById("model-confirm"),
    modelResult: document.getElementById("view-model-result"),
    modelScore: document.getElementById("model-score"),
    modelMark: document.getElementById("model-mark"),
    modelParts: document.getElementById("model-parts"),
    modelReview: document.getElementById("model-review"),
    modelAgain: document.getElementById("model-again"),
    modelHome: document.getElementById("model-home"),
  };

  let bank = [];
  let lessons = [];
  let models = [];
  let progress = deserializeProgress(readStoredProgress());
  let session = null;
  let lessonView = null;
  let exam = null;
  let examTimer = null;
  let paper = null;
  let paperTimer = null;
  let lastModelId = null;

  function readStoredProgress() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, serializeProgress(progress));
    } catch {
      // Private mode or full storage: progress just stays in memory.
    }
  }

  // Everything the child practises comes through here, so the filter cannot be
  // forgotten at a call site. The exam deliberately reads `bank` directly —
  // that is what keeps AC-8 true by construction rather than by remembering.
  function practiceBank() {
    return filterQuestionsByGrade(bank, progress.gradeFilter);
  }

  function practiceLessons() {
    return filterLessonsByGrade(lessons, progress.gradeFilter);
  }

  function show(name) {
    els.start.hidden = name !== "start";
    els.quiz.hidden = name !== "quiz";
    els.summary.hidden = name !== "summary";
    els.lessons.hidden = name !== "lessons";
    els.lesson.hidden = name !== "lesson";
    els.examIntro.hidden = name !== "exam-intro";
    els.exam.hidden = name !== "exam";
    els.examResult.hidden = name !== "exam-result";
    els.modelIntro.hidden = name !== "model-intro";
    els.model.hidden = name !== "model";
    els.modelResult.hidden = name !== "model-result";
    // Leaving the paper by any route stops the clock, so an abandoned run can
    // never keep ticking behind another view and submit itself later.
    if (name !== "exam") stopExamTimer();
    if (name !== "model") stopPaperTimer();
    // Every view is a fresh screen, so it starts at its own top. Without this,
    // leaving a long lesson sheet carries the old offset over and the next
    // view opens scrolled past its heading — the taller the sheet, the worse.
    window.scrollTo({ top: 0 });
  }

  // Lesson copy comes from our own JSON, but it still passes through innerHTML,
  // so escape it rather than trusting the data file to stay markup-free. Quotes
  // are escaped too because the output also lands inside attributes, e.g.
  // data-lesson="…" in renderLessonList.
  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderGradeFilter() {
    const levels = [null, 5, 6, 7, 8];
    els.gradeFilter.innerHTML = levels
      .map((level) => {
        const active = progress.gradeFilter === level;
        const label = level === null ? "Toate" : formatGradeLabel(level);
        return `
        <button class="grade-chip${active ? " grade-chip--active" : ""}" type="button"
                data-level="${level === null ? "" : level}" aria-pressed="${active}">${label}</button>`;
      })
      .join("");
    els.gradeFilter.querySelectorAll("button[data-level]").forEach((button) => {
      button.addEventListener("click", () => {
        const raw = button.dataset.level;
        progress = { ...progress, gradeFilter: normalizeGradeFilter(raw === "" ? null : Number(raw)) };
        saveProgress();
        renderStart();
      });
    });
  }

  function renderStart() {
    renderGradeFilter();
    const available = practiceBank();
    els.categoryList.innerHTML = CATEGORIES.map((category) => {
      const stats = describeCategoryProgress(progress, category.id);
      const count = available.filter((question) => question.category === category.id).length;
      const empty = count === 0;
      const availability = empty
        ? `Nimic din această arie până în clasa ${formatGradeLabel(progress.gradeFilter)}`
        : progress.gradeFilter === null
          ? `${formatQuestionCount(count)} disponibile`
          : `${formatQuestionCount(count)} până în clasa ${formatGradeLabel(progress.gradeFilter)}`;
      return `
        <article class="category-card${empty ? " category-card--empty" : ""}">
          <h3 class="category-card__title">${category.label}</h3>
          <p class="category-card__tagline">${category.tagline}</p>
          <p class="category-card__available">${availability}</p>
          <p class="category-card__stats">${stats || "Încă neexersat"}</p>
          <button class="button" type="button" data-category="${category.id}"${empty ? " disabled" : ""}>Începe o sesiune</button>
        </article>`;
    }).join("");
    els.categoryList.querySelectorAll("button[data-category]").forEach((button) => {
      button.addEventListener("click", () => startCategorySession(button.dataset.category));
    });
    const wrongCount = available.filter((question) => progress.wrongIds.includes(question.id)).length;
    els.reviewCard.hidden = wrongCount === 0;
    if (wrongCount > 0) {
      els.reviewCount.textContent = `${formatQuestionCount(wrongCount)} de reluat`;
    }
    els.examCard.hidden = bank.length === 0;
    const examStats = describeExamProgress(progress);
    els.examStats.textContent = examStats || "Încă neîncercată";
    els.modelsCard.hidden = models.length === 0;
    els.modelsList.innerHTML = models
      .map((model) => {
        const maxPoints = computeModelResult(model, {}).maxPoints;
        const stats = describeModelProgress(progress, model.id, maxPoints);
        return `
        <article class="models-list__item">
          <div>
            <h4 class="models-list__title">${escapeHtml(model.title)}</h4>
            <p class="models-list__meta">${model.minutes} de minute · ${maxPoints} de puncte</p>
            <p class="models-list__stats">${stats || "Încă nerezolvat"}</p>
          </div>
          <button class="button button--ghost" type="button" data-model="${escapeHtml(model.id)}">Deschide</button>
        </article>`;
      })
      .join("");
    els.modelsList.querySelectorAll("button[data-model]").forEach((button) => {
      button.addEventListener("click", () => openModelIntro(button.dataset.model));
    });
    const visibleLessons = practiceLessons();
    els.lessonsCard.hidden = visibleLessons.length === 0;
    if (visibleLessons.length > 0) {
      els.lessonsCount.textContent =
        visibleLessons.length === 1 ? "o fișă de teorie" : `${visibleLessons.length} fișe de teorie`;
    }
    show("start");
  }

  function renderLessonList() {
    const visible = practiceLessons();
    const hiddenCount = lessons.length - visible.length;
    els.lessonsHidden.hidden = hiddenCount === 0;
    if (hiddenCount > 0) {
      els.lessonsHidden.textContent =
        hiddenCount === 1
          ? "O fișă ascunsă de filtru."
          : `${hiddenCount} fișe ascunse de filtru.`;
    }
    const groups = CATEGORIES.map((category) => ({
      category,
      items: visible.filter((lesson) => lesson.theme === category.id),
    })).filter((group) => group.items.length > 0);

    els.lessonGroups.innerHTML = groups
      .map(
        (group) => `
        <section class="lesson-group">
          <h3 class="lesson-group__title">${escapeHtml(group.category.label)}</h3>
          <div class="lesson-group__items">
            ${group.items
              .map(
                (lesson) => `
              <button class="lesson-row" type="button" data-lesson="${escapeHtml(lesson.id)}">
                <span class="lesson-row__title">${escapeHtml(lesson.title)}</span>
                <span class="lesson-row__meta">
                  <span class="lesson-row__badge">${escapeHtml(formatGradeBadge(lesson.grades))}</span>
                  <span>${escapeHtml(lesson.readingMinutes)} min de citit</span>
                </span>
                <span class="lesson-row__status">${escapeHtml(describeLessonProgress(progress, lesson.id))}</span>
              </button>`
              )
              .join("")}
          </div>
        </section>`
      )
      .join("");

    els.lessonGroups.querySelectorAll("button[data-lesson]").forEach((button) => {
      button.addEventListener("click", () => openLesson(button.dataset.lesson));
    });
    show("lessons");
  }

  function renderLessonSections(lesson) {
    els.lessonSections.innerHTML = lesson.sections
      .map((section) => {
        const paragraphs = (section.paragraphs || [])
          .map((text) => `<p>${escapeHtml(text)}</p>`)
          .join("");
        const bullets = section.bullets
          ? `<ul class="lesson__bullets">${section.bullets
              .map((item) => `<li>${escapeHtml(item)}</li>`)
              .join("")}</ul>`
          : "";
        const table = section.table
          ? `<div class="lesson__table-wrap">
              <table class="lesson__table">
                <caption>${escapeHtml(section.table.caption)}</caption>
                <thead><tr>${section.table.headers
                  .map((header) => `<th scope="col">${escapeHtml(header)}</th>`)
                  .join("")}</tr></thead>
                <tbody>${section.table.rows
                  .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`)
                  .join("")}</tbody>
              </table>
            </div>`
          : "";
        return `<section class="lesson__section">
            <h3 class="lesson__section-title">${escapeHtml(section.heading)}</h3>
            ${paragraphs}${bullets}${table}
          </section>`;
      })
      .join("");
  }

  function openLesson(lessonId) {
    const lesson = lessons.find((entry) => entry.id === lessonId);
    if (!lesson) return;
    lessonView = { lesson, index: 0, score: 0, answered: false };
    els.lessonBadge.textContent = formatGradeBadge(lesson.grades);
    els.lessonTitle.textContent = lesson.title;
    els.lessonIntro.textContent = lesson.intro;
    renderLessonSections(lesson);
    els.lessonTraps.innerHTML = lesson.traps.map((trap) => `<li>${escapeHtml(trap)}</li>`).join("");
    const theme = CATEGORIES.find((entry) => entry.id === lesson.theme);
    els.lessonPractice.textContent = `Exersează ${theme ? theme.articulatedLabel : ""}`.trim();
    renderLessonQuestion();
    show("lesson");
  }

  function renderLessonQuestion() {
    const question = lessonView.lesson.quiz[lessonView.index];
    lessonView.answered = false;
    els.lessonQuizStep.textContent = `Întrebarea ${lessonView.index + 1} din ${lessonView.lesson.quiz.length}`;
    els.lessonQuizPrompt.textContent = question.prompt;
    els.lessonQuizOptions.innerHTML = question.options
      .map(
        (option, index) => `
      <button class="option" type="button" data-index="${index}">
        <span class="option__letter">${"ABCD"[index]}</span>
        <span class="option__text">${escapeHtml(option)}</span>
      </button>`
      )
      .join("");
    els.lessonQuizOptions.querySelectorAll("button.option").forEach((button) => {
      button.addEventListener("click", () => answerLessonQuestion(Number(button.dataset.index)));
    });
    els.lessonQuizFeedback.hidden = true;
    els.lessonQuizResult.hidden = true;
    els.lessonQuizPrompt.hidden = false;
    els.lessonQuizOptions.hidden = false;
  }

  function answerLessonQuestion(selectedIndex) {
    if (lessonView.answered) return;
    lessonView.answered = true;
    const question = lessonView.lesson.quiz[lessonView.index];
    const correct = selectedIndex === question.correctIndex;
    if (correct) lessonView.score += 1;
    els.lessonQuizOptions.querySelectorAll("button.option").forEach((button) => {
      const index = Number(button.dataset.index);
      button.disabled = true;
      if (index === question.correctIndex) button.classList.add("option--correct");
      if (index === selectedIndex && !correct) button.classList.add("option--wrong");
    });
    els.lessonFeedbackVerdict.textContent = correct
      ? "Corect! 🎯"
      : `Greșit — răspunsul corect era ${"ABCD"[question.correctIndex]}.`;
    els.lessonFeedbackVerdict.classList.toggle("quiz-feedback__verdict--wrong", !correct);
    els.lessonFeedbackExplanation.textContent = question.explanation;
    els.lessonQuizNext.textContent =
      lessonView.index + 1 === lessonView.lesson.quiz.length ? "Vezi rezultatul" : "Următoarea";
    els.lessonQuizFeedback.hidden = false;
  }

  function endLessonQuiz() {
    progress = recordLessonScore(progress, lessonView.lesson.id, lessonView.score);
    saveProgress();
    els.lessonQuizScore.textContent = `${lessonView.score}/${lessonView.lesson.quiz.length}`;
    els.lessonQuizFeedback.hidden = true;
    els.lessonQuizPrompt.hidden = true;
    els.lessonQuizOptions.hidden = true;
    els.lessonQuizStep.textContent = "";
    els.lessonQuizResult.hidden = false;
  }

  function stopExamTimer() {
    if (examTimer !== null) {
      clearInterval(examTimer);
      examTimer = null;
    }
  }

  function startExam() {
    const questions = buildExamSession(bank);
    if (questions.length === 0) return;
    exam = { questions, answers: {}, index: 0, endsAt: Date.now() + EXAM_MINUTES * 60 * 1000 };
    els.examConfirm.hidden = true;
    renderExamQuestion();
    tickExamClock();
    examTimer = setInterval(tickExamClock, 1000);
    show("exam");
  }

  function tickExamClock() {
    if (!exam) return;
    const secondsLeft = (exam.endsAt - Date.now()) / 1000;
    // Round up so the first tick reads 20:00 rather than 19:59.
    els.examClock.textContent = formatTime(Math.ceil(secondsLeft));
    els.examClock.classList.toggle("exam-bar__clock--low", secondsLeft <= 60);
    if (secondsLeft <= 0) finishExam();
  }

  function renderExamQuestion() {
    const question = exam.questions[exam.index];
    const chosen = exam.answers[question.id];
    els.examStep.textContent = `Întrebarea ${exam.index + 1} din ${exam.questions.length}`;
    const blank = exam.questions.filter((q) => exam.answers[q.id] === undefined).length;
    els.examRemaining.textContent =
      blank === 0
        ? "Ai răspuns la toate întrebările."
        : blank === 1
          ? "A rămas o întrebare fără răspuns."
          : `Au rămas ${formatQuestionCount(blank)} fără răspuns.`;
    els.examPrompt.textContent = question.prompt;
    els.examOptions.innerHTML = question.options
      .map(
        (option, index) => `
      <button class="option${index === chosen ? " option--chosen" : ""}" type="button" data-index="${index}">
        <span class="option__letter">${"ABCD"[index]}</span>
        <span class="option__text">${escapeHtml(option)}</span>
      </button>`
      )
      .join("");
    els.examOptions.querySelectorAll("button.option").forEach((button) => {
      button.addEventListener("click", () => {
        // No verdict here on purpose: the paper stays silent until it is handed in.
        exam.answers[question.id] = Number(button.dataset.index);
        els.examConfirm.hidden = true;
        renderExamQuestion();
      });
    });
    els.examPrev.disabled = exam.index === 0;
    els.examNext.disabled = exam.index === exam.questions.length - 1;
  }

  function requestExamSubmit() {
    const blank = exam.questions.filter((q) => exam.answers[q.id] === undefined).length;
    if (blank > 0 && els.examConfirm.hidden) {
      els.examConfirm.textContent =
        blank === 1
          ? "A rămas o întrebare fără răspuns. Apasă din nou „Predă lucrarea” ca să predai așa."
          : `Au rămas ${formatQuestionCount(blank)} fără răspuns. Apasă din nou „Predă lucrarea” ca să predai așa.`;
      els.examConfirm.hidden = false;
      return;
    }
    finishExam();
  }

  function finishExam() {
    if (!exam) return;
    stopExamTimer();
    const result = computeExamResult(exam.questions, exam.answers);
    progress = recordExamRun(progress, result);
    saveProgress();
    els.examScore.textContent = `${result.score}/${result.total}`;
    els.examMark.textContent = `Nota estimativă: ${formatMark(result.score, result.total)}`;
    els.examReview.innerHTML =
      result.missed.length === 0
        ? `<p class="exam-review__perfect">Nicio greșeală. Zece curat! 🎉</p>`
        : `<h3 class="exam-review__title">De recapitulat (${result.missed.length})</h3>` +
          result.missed
            .map((question) => {
              const chosen = exam.answers[question.id];
              const given =
                chosen === undefined
                  ? "Fără răspuns"
                  : `Ai ales: ${"ABCD"[chosen]}. ${escapeHtml(question.options[chosen])}`;
              return `
        <article class="exam-review__item">
          <p class="exam-review__prompt">${escapeHtml(question.prompt)}</p>
          <p class="exam-review__given">${given}</p>
          <p class="exam-review__correct">Corect: ${"ABCD"[question.correctIndex]}. ${escapeHtml(question.options[question.correctIndex])}</p>
          <p class="exam-review__explanation">${escapeHtml(question.explanation)}</p>
        </article>`;
            })
            .join("");
    exam = null;
    show("exam-result");
  }

  function stopPaperTimer() {
    if (paperTimer !== null) {
      clearInterval(paperTimer);
      paperTimer = null;
    }
  }

  function openModelIntro(modelId) {
    const model = models.find((entry) => entry.id === modelId);
    if (!model) return;
    lastModelId = model.id;
    const items = flattenModelItems(model);
    els.modelIntroTitle.textContent = model.title;
    els.modelIntroItems.textContent = `${items.length} de itemi`;
    els.modelIntroMinutes.textContent = `${model.minutes} de minute.`;
    show("model-intro");
  }

  function startModel() {
    const model = models.find((entry) => entry.id === lastModelId);
    if (!model) return;
    const items = flattenModelItems(model);
    if (items.length === 0) return;
    paper = {
      model,
      items,
      answers: {},
      index: 0,
      endsAt: Date.now() + model.minutes * 60 * 1000,
    };
    els.modelConfirm.hidden = true;
    els.modelTexts.open = true;
    els.modelTextsBody.innerHTML = model.texts
      .map(
        (text) => `
      <article class="model-text">
        <p class="model-text__label">${escapeHtml(text.label)}</p>
        <h4 class="model-text__title">${escapeHtml(text.title || "")}</h4>
        ${text.paragraphs.map((p) => `<p class="model-text__paragraph">${escapeHtml(p)}</p>`).join("")}
        ${text.note ? `<p class="model-text__note">${escapeHtml(text.note)}</p>` : ""}
      </article>`
      )
      .join("");
    renderModelItem();
    tickPaperClock();
    paperTimer = setInterval(tickPaperClock, 1000);
    show("model");
  }

  function tickPaperClock() {
    if (!paper) return;
    const secondsLeft = (paper.endsAt - Date.now()) / 1000;
    els.modelClock.textContent = formatTime(Math.ceil(secondsLeft));
    els.modelClock.classList.toggle("exam-bar__clock--low", secondsLeft <= 300);
    if (secondsLeft <= 0) finishModel();
  }

  function renderModelItem() {
    const item = paper.items[paper.index];
    const chosen = paper.answers[item.id];
    els.modelStep.textContent = `Itemul ${paper.index + 1} din ${paper.items.length}`;
    const blank = paper.items.filter((entry) => paper.answers[entry.id] === undefined).length;
    els.modelRemaining.textContent =
      blank === 0
        ? "Ai răspuns la toți itemii."
        : blank === 1
          ? "A rămas un item fără răspuns."
          : `Au rămas ${blank} itemi fără răspuns.`;
    els.modelPart.textContent = `${item.partLabel} · ${item.points} puncte`;
    els.modelPrompt.textContent = item.prompt;
    els.modelOptions.innerHTML = item.options
      .map(
        (option, index) => `
      <button class="option${index === chosen ? " option--chosen" : ""}" type="button" data-index="${index}">
        <span class="option__letter">${"ABCD"[index]}</span>
        <span class="option__text">${escapeHtml(option)}</span>
      </button>`
      )
      .join("");
    els.modelOptions.querySelectorAll("button.option").forEach((button) => {
      button.addEventListener("click", () => {
        // Silent like the exam: the barem is what explains the answers, at the end.
        paper.answers[item.id] = Number(button.dataset.index);
        els.modelConfirm.hidden = true;
        renderModelItem();
      });
    });
    els.modelPrev.disabled = paper.index === 0;
    els.modelNext.disabled = paper.index === paper.items.length - 1;
  }

  function requestModelSubmit() {
    const blank = paper.items.filter((entry) => paper.answers[entry.id] === undefined).length;
    if (blank > 0 && els.modelConfirm.hidden) {
      els.modelConfirm.textContent =
        blank === 1
          ? "A rămas un item fără răspuns. Apasă din nou „Predă lucrarea” ca să predai așa."
          : `Au rămas ${blank} itemi fără răspuns. Apasă din nou „Predă lucrarea” ca să predai așa.`;
      els.modelConfirm.hidden = false;
      return;
    }
    finishModel();
  }

  function finishModel() {
    if (!paper) return;
    stopPaperTimer();
    const { model, answers } = paper;
    const result = computeModelResult(model, answers);
    progress = recordModelRun(progress, model.id, result);
    saveProgress();
    els.modelScore.textContent = `${result.points}/${result.maxPoints} puncte`;
    els.modelMark.textContent = `Nota: ${formatModelMark(result.points, result.maxPoints)}`;
    els.modelParts.innerHTML = result.parts
      .map(
        (part) => `
      <p class="model-parts__row">
        <span>${escapeHtml(part.label)}</span>
        <span class="model-parts__points">${part.earned}/${part.points} p</span>
      </p>`
      )
      .join("") +
      `<p class="model-parts__row model-parts__row--bonus"><span>Din oficiu</span><span class="model-parts__points">${MODEL_BONUS_POINTS}/${MODEL_BONUS_POINTS} p</span></p>`;
    els.modelReview.innerHTML =
      result.missed.length === 0
        ? `<p class="exam-review__perfect">Toți itemii corecți. Zece curat! 🎉</p>`
        : `<h3 class="exam-review__title">Baremul itemilor greșiți (${result.missed.length})</h3>` +
          result.missed
            .map((item) => {
              const chosen = answers[item.id];
              const given =
                chosen === undefined
                  ? "Fără răspuns"
                  : `Ai ales: ${"ABCD"[chosen]}. ${escapeHtml(item.options[chosen])}`;
              return `
        <article class="exam-review__item">
          <p class="exam-review__part">${escapeHtml(item.partLabel)} · ${item.points} puncte</p>
          <p class="exam-review__prompt">${escapeHtml(item.prompt)}</p>
          <p class="exam-review__given">${given}</p>
          <p class="exam-review__correct">Corect: ${"ABCD"[item.correctIndex]}. ${escapeHtml(item.options[item.correctIndex])}</p>
          <p class="exam-review__explanation">${escapeHtml(item.explanation)}</p>
        </article>`;
            })
            .join("");
    paper = null;
    show("model-result");
  }

  function startCategorySession(categoryId) {
    const questions = buildSession(practiceBank(), categoryId);
    if (questions.length === 0) return;
    session = { questions, categoryId, index: 0, score: 0, answered: false };
    renderQuestion();
    show("quiz");
  }

  function startReviewSession() {
    const questions = buildReviewSession(practiceBank(), progress.wrongIds);
    if (questions.length === 0) {
      renderStart();
      return;
    }
    session = { questions, categoryId: null, index: 0, score: 0, answered: false };
    renderQuestion();
    show("quiz");
  }

  function categoryLabel(categoryId) {
    const category = CATEGORIES.find((entry) => entry.id === categoryId);
    return category ? category.label : "Reia greșelile";
  }

  function renderQuestion() {
    const question = session.questions[session.index];
    session.answered = false;
    els.quizCategory.textContent = session.categoryId
      ? categoryLabel(session.categoryId)
      : "Reia greșelile";
    els.quizStep.textContent = `Întrebarea ${session.index + 1} din ${session.questions.length}`;
    els.quizPrompt.textContent = question.prompt;
    els.quizOptions.innerHTML = question.options
      .map(
        (option, index) => `
      <button class="option" type="button" data-index="${index}">
        <span class="option__letter">${"ABCD"[index]}</span>
        <span class="option__text">${option}</span>
      </button>`
      )
      .join("");
    els.quizOptions.querySelectorAll("button.option").forEach((button) => {
      button.addEventListener("click", () => answer(Number(button.dataset.index)));
    });
    els.quizFeedback.hidden = true;
  }

  function answer(selectedIndex) {
    if (session.answered) return;
    session.answered = true;
    const question = session.questions[session.index];
    const correct = selectedIndex === question.correctIndex;
    if (correct) session.score += 1;
    progress = recordAnswer(progress, question.id, correct);
    saveProgress();
    els.quizOptions.querySelectorAll("button.option").forEach((button) => {
      const index = Number(button.dataset.index);
      button.disabled = true;
      if (index === question.correctIndex) button.classList.add("option--correct");
      if (index === selectedIndex && !correct) button.classList.add("option--wrong");
    });
    els.feedbackVerdict.textContent = correct
      ? "Corect! 🎯"
      : `Greșit — răspunsul corect era ${"ABCD"[question.correctIndex]}.`;
    els.feedbackVerdict.classList.toggle("quiz-feedback__verdict--wrong", !correct);
    els.feedbackExplanation.textContent = question.explanation;
    els.quizNext.textContent =
      session.index + 1 === session.questions.length ? "Vezi rezultatul" : "Următoarea";
    els.quizFeedback.hidden = false;
    els.quizNext.focus();
  }

  function endSession() {
    progress = recordSessionEnd(progress, session.categoryId, session.score);
    saveProgress();
    els.summaryScore.textContent = `${session.score}/${session.questions.length}`;
    els.summaryMessage.textContent = buildSummaryMessage(session.score, session.questions.length);
    const canRepeat = session.categoryId ? true : progress.wrongIds.length > 0;
    els.summaryAgain.hidden = !canRepeat;
    els.summaryAgain.textContent = session.categoryId ? "Încă o sesiune" : "Reia din nou greșelile";
    show("summary");
  }

  els.quizNext.addEventListener("click", () => {
    session.index += 1;
    if (session.index < session.questions.length) renderQuestion();
    else endSession();
  });

  els.summaryAgain.addEventListener("click", () => {
    if (session.categoryId) startCategorySession(session.categoryId);
    else startReviewSession();
  });

  els.summaryHome.addEventListener("click", renderStart);
  els.reviewStart.addEventListener("click", startReviewSession);

  els.examOpen.addEventListener("click", () => show("exam-intro"));
  els.examCancel.addEventListener("click", renderStart);
  els.examStart.addEventListener("click", startExam);
  els.examPrev.addEventListener("click", () => {
    if (exam.index > 0) {
      exam.index -= 1;
      renderExamQuestion();
    }
  });
  els.examNext.addEventListener("click", () => {
    if (exam.index < exam.questions.length - 1) {
      exam.index += 1;
      renderExamQuestion();
    }
  });
  els.examSubmit.addEventListener("click", requestExamSubmit);
  els.examAgain.addEventListener("click", () => show("exam-intro"));
  els.examHome.addEventListener("click", renderStart);

  els.modelCancel.addEventListener("click", renderStart);
  els.modelStart.addEventListener("click", startModel);
  els.modelPrev.addEventListener("click", () => {
    if (paper.index > 0) {
      paper.index -= 1;
      renderModelItem();
    }
  });
  els.modelNext.addEventListener("click", () => {
    if (paper.index < paper.items.length - 1) {
      paper.index += 1;
      renderModelItem();
    }
  });
  els.modelSubmit.addEventListener("click", requestModelSubmit);
  els.modelAgain.addEventListener("click", () => openModelIntro(lastModelId));
  els.modelHome.addEventListener("click", renderStart);

  els.lessonsOpen.addEventListener("click", renderLessonList);
  els.lessonsHome.addEventListener("click", renderStart);
  els.lessonBack.addEventListener("click", renderLessonList);
  els.lessonPractice.addEventListener("click", () => startCategorySession(lessonView.lesson.theme));
  els.lessonQuizAgain.addEventListener("click", () => {
    lessonView.index = 0;
    lessonView.score = 0;
    renderLessonQuestion();
  });
  els.lessonQuizNext.addEventListener("click", () => {
    lessonView.index += 1;
    if (lessonView.index < lessonView.lesson.quiz.length) renderLessonQuestion();
    else endLessonQuiz();
  });

  Promise.all([
    fetch("data/questions.json").then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status} la questions.json`);
      return response.json();
    }),
    fetch("data/lessons.json").then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status} la lessons.json`);
      return response.json();
    }),
    fetch("data/exam-models.json").then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status} la exam-models.json`);
      return response.json();
    }),
  ])
    .then(([questions, lessonBank, modelBank]) => {
      const problems = [
        ...validateQuestionBank(questions),
        ...validateLessonBank(lessonBank),
        ...validateExamModelBank(modelBank),
      ];
      if (problems.length > 0) throw new Error(problems.join("; "));
      bank = questions;
      lessons = lessonBank;
      models = modelBank;
      renderStart();
    })
    .catch((error) => {
      els.loadError.hidden = false;
      els.loadError.textContent =
        "Nu am putut încărca întrebările și lecțiile. Deschide aplicația printr-un server static (de exemplu „npx serve”) și reîncarcă pagina.";
      console.error("Zece la română:", error);
    });
}
