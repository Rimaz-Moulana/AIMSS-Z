export const STREAMS = {
  BIOLOGICAL_SCIENCE: 'Biological Science',
  PHYSICAL_SCIENCE: 'Physical Science',
};

export const ALLOWED_STREAMS = [STREAMS.BIOLOGICAL_SCIENCE, STREAMS.PHYSICAL_SCIENCE];

export const STREAM_SUBJECTS = {
  [STREAMS.BIOLOGICAL_SCIENCE]: ['Biology', 'Physics', 'Chemistry'],
  [STREAMS.PHYSICAL_SCIENCE]: ['Combined Maths', 'Physics', 'Chemistry'],
};

export const ALL_SUBJECTS = ['Biology', 'Combined Maths', 'Physics', 'Chemistry'];

/**
 * Normalize subject aliases (e.g. "Combined Mathematics" -> "Combined Maths").
 */
export function normalizeSubject(subject) {
  const s = String(subject || '').trim();
  if (/^combined\s*math(ematics|s)?$/i.test(s)) return 'Combined Maths';
  if (/^bio(logy)?$/i.test(s)) return 'Biology';
  if (/^phy(sics)?$/i.test(s)) return 'Physics';
  if (/^chem(istry)?$/i.test(s)) return 'Chemistry';
  return s;
}

/**
 * Returns allowed subjects for a given stream.
 */
export function getSubjectsForStream(stream) {
  if (!stream) return [];
  const exact = STREAM_SUBJECTS[stream];
  if (exact) return exact;
  if (/bio/i.test(stream)) return STREAM_SUBJECTS[STREAMS.BIOLOGICAL_SCIENCE];
  if (/phys/i.test(stream)) return STREAM_SUBJECTS[STREAMS.PHYSICAL_SCIENCE];
  return [];
}

/**
 * Checks whether a subject is allowed for a student's stream.
 */
export function isSubjectAllowedForStream(stream, subject) {
  const allowed = getSubjectsForStream(stream);
  if (allowed.length === 0) return false;
  const normalized = normalizeSubject(subject);
  return allowed.includes(normalized);
}

/**
 * Calculates net duration in minutes between HH:MM startTime and HH:MM endTime minus intervalMinutes.
 */
export function calculateDurationMinutes(startTime, endTime, intervalMinutes = 0) {
  const parse = (t) => {
    const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(t || '').trim());
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  };
  const start = parse(startTime);
  const end = parse(endTime);
  const interval = Math.max(0, Number(intervalMinutes || 0));
  if (start === null || end === null || end <= start) {
    throw new Error('End time must be after start time (HH:MM format)');
  }
  const net = end - start - interval;
  if (net <= 0) {
    throw new Error('Net duration after interval must be greater than 0 minutes');
  }
  return net;
}

/**
 * Calculates session pay from durationMinutes and hourlyRate (rounded to 2 decimals).
 */
export function calculateSessionPay(durationMinutes, hourlyRate) {
  const hours = Number(durationMinutes) / 60;
  return Math.round(hours * Number(hourlyRate) * 100) / 100;
}
