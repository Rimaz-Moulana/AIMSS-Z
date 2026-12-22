import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeExamAttempt, sanitizeExamForStudent } from '../src/lib/grading.js';

test('gradeExamAttempt calculates score with positive and negative marking', () => {
  const answerKey = ['A', 'B', 'C', 'D', 'E'];
  const studentAnswers = { '1': 'A', '2': 'B', '3': 'A', '4': 'D' }; // 3 right, 1 wrong, 1 unanswered

  const result = gradeExamAttempt(answerKey, studentAnswers, {
    marksPerCorrect: 2,
    negativeMarks: 0.5,
  });

  assert.equal(result.correctCount, 3);
  assert.equal(result.wrongCount, 1);
  assert.equal(result.unansweredCount, 1);
  assert.equal(result.score, 5.5);
  assert.equal(result.maxScore, 10);
});

test('sanitizeExamForStudent hides answerKey before resultsReleased', () => {
  const exam = {
    id: 'exam-1',
    title: 'Physics Unit Test 1',
    resultsReleased: false,
    answerKey: ['A', 'B', 'C'],
  };

  const hidden = sanitizeExamForStudent(exam);
  assert.equal(hidden.answerKey, undefined);

  const released = sanitizeExamForStudent({ ...exam, resultsReleased: true });
  assert.deepEqual(released.answerKey, ['A', 'B', 'C']);
});
