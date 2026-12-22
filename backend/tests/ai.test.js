import test from 'node:test';
import assert from 'node:assert/strict';
import { maskAiConfig, parseJsonFromAi } from '../src/lib/aiClient.js';

test('maskAiConfig hides raw API keys while preserving status flags', () => {
  const masked = maskAiConfig({
    provider: 'gemini',
    geminiApiKey: 'AIzaSyTest1234567890',
    openaiApiKey: '',
    claudeApiKey: 'sk-ant-api03-secretkey99',
    customApiKey: '',
  });

  assert.equal(masked.hasGeminiKey, true);
  assert.equal(masked.hasOpenaiKey, false);
  assert.equal(masked.hasClaudeKey, true);
  assert.equal(masked.geminiApiKey.includes('123456'), false);
  assert.equal(masked.claudeApiKey.startsWith('sk-a'), true);
});

test('parseJsonFromAi extracts JSON from markdown fenced output', () => {
  const raw = 'Here are the questions:\n```json\n{"questions":[{"number":1,"question":"Test?"}]}\n```';
  const parsed = parseJsonFromAi(raw);
  assert.equal(parsed.questions.length, 1);
  assert.equal(parsed.questions[0].number, 1);
});
