import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_STREAMS,
  getSubjectsForStream,
  isSubjectAllowedForStream,
  calculateDurationMinutes,
  calculateSessionPay,
} from '../src/lib/streams.js';

test('Stream subjects are strictly enforced for Biological and Physical Science', () => {
  assert.deepEqual(ALLOWED_STREAMS, ['Biological Science', 'Physical Science']);
  assert.deepEqual(getSubjectsForStream('Biological Science'), ['Biology', 'Physics', 'Chemistry']);
  assert.deepEqual(getSubjectsForStream('Physical Science'), ['Combined Maths', 'Physics', 'Chemistry']);

  assert.equal(isSubjectAllowedForStream('Biological Science', 'Biology'), true);
  assert.equal(isSubjectAllowedForStream('Biological Science', 'Combined Maths'), false);
  assert.equal(isSubjectAllowedForStream('Physical Science', 'Combined Mathematics'), true);
  assert.equal(isSubjectAllowedForStream('Physical Science', 'Biology'), false);
});

test('calculateDurationMinutes and calculateSessionPay compute hourly wages accurately with interval', () => {
  const mins = calculateDurationMinutes('08:30', '11:00');
  assert.equal(mins, 150);
  assert.equal(calculateSessionPay(mins, 2500), 6250);

  const netWithBreak = calculateDurationMinutes('08:30', '11:00', 30);
  assert.equal(netWithBreak, 120);
  assert.equal(calculateSessionPay(netWithBreak, 2500), 5000);

  assert.throws(() => calculateDurationMinutes('14:00', '13:00'));
  assert.throws(() => calculateDurationMinutes('08:30', '09:00', 30));
});
