/**
 * Server-side OMR grading engine.
 * @param {string[]} answerKey - Array of correct options, e.g. ["A", "C", "B", ...]
 * @param {Record<string, string>} studentAnswers - Map of 1-based question number string to chosen option
 * @param {{ marksPerCorrect?: number, negativeMarks?: number }} options
 */
export function gradeExamAttempt(answerKey, studentAnswers = {}, options = {}) {
  const marksPerCorrect = Number(options.marksPerCorrect ?? 1.0);
  const negativeMarks = Number(options.negativeMarks ?? 0.0);
  const totalQuestions = Array.isArray(answerKey) ? answerKey.length : 0;

  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  for (let i = 0; i < totalQuestions; i++) {
    const qNum = String(i + 1);
    const expected = String(answerKey[i] || '').trim().toUpperCase();
    const chosen = String(studentAnswers?.[qNum] || '').trim().toUpperCase();

    if (!chosen) {
      unansweredCount++;
    } else if (chosen === expected) {
      correctCount++;
    } else {
      wrongCount++;
    }
  }

  const rawScore = correctCount * marksPerCorrect - wrongCount * negativeMarks;
  const score = Math.round(rawScore * 100) / 100;
  const maxScore = Math.round(totalQuestions * marksPerCorrect * 100) / 100;

  return {
    score,
    maxScore,
    correctCount,
    wrongCount,
    unansweredCount,
    totalQuestions,
  };
}

/**
 * Strip answerKey from exam objects before sending to students unless resultsReleased is true.
 */
export function sanitizeExamForStudent(exam) {
  const { answerKey, ...rest } = exam;
  return {
    ...rest,
    answerKey: exam.resultsReleased ? answerKey : undefined,
  };
}
