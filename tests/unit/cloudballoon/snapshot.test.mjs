// Check the reverse index and review membership published with the quiz.
import assert from 'node:assert/strict';
import { it } from 'node:test';

it('The catalogue preserves question membership and the review page uses its configured length', async () => {
  const { pool, QUIZ, QUIZZES, QUESTIONS } = await import('../../../src/apps/cloudballoon/build/content.mjs');
  const { CONFIG, REVIEW } = await import('../../../src/apps/cloudballoon/build/config.mjs');
  assert.equal(QUIZ.id, CONFIG.quiz);
  for (const quiz of QUIZZES.filter(quiz => quiz.id !== 'all')) {
    assert.deepEqual(quiz.ids, pool.parts[quiz.id].questions.map(question => question.id), quiz.id);
  }
  assert.ok(QUIZZES.some(quiz => quiz.id === 'all'));
  assert.equal(QUESTIONS.length, REVIEW.length);
  assert.equal(new Set(QUESTIONS.map(question => question.id)).size, REVIEW.length);
});
