import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEG_REACTIONS,
  GAME_REACTIONS,
  REACTION_COOLDOWN_MS,
  REACTION_DISPLAY_MS,
  TAUNT_REACTIONS,
  getReactionById,
  isValidReactionId,
  pickAiReactionReply
} from './game-reactions';

test('reaction catalog defines 6 taunt and 6 beg Vietnamese reactions with unique IDs and zero em-dashes', () => {
  assert.equal(TAUNT_REACTIONS.length, 6);
  assert.equal(BEG_REACTIONS.length, 6);
  assert.equal(GAME_REACTIONS.length, 12);
  assert.equal(REACTION_COOLDOWN_MS, 1500);
  assert.equal(REACTION_DISPLAY_MS, 2800);

  const ids = new Set<string>();
  for (const reaction of GAME_REACTIONS) {
    assert.ok(reaction.id.length > 0);
    assert.ok(reaction.emoji.length > 0);
    assert.ok(reaction.label.length > 0);
    assert.ok(reaction.shortText.length > 0);
    assert.equal(ids.has(reaction.id), false, `duplicate reaction id: ${reaction.id}`);
    ids.add(reaction.id);

    assert.equal(reaction.id.includes('\u2014'), false);
    assert.equal(reaction.label.includes('\u2014'), false);
    assert.equal(reaction.shortText.includes('\u2014'), false);
  }

  for (const r of TAUNT_REACTIONS) {
    assert.equal(r.category, 'taunt');
  }
  for (const r of BEG_REACTIONS) {
    assert.equal(r.category, 'beg');
  }

  assert.deepEqual(
    TAUNT_REACTIONS.map((r) => r.id),
    ['taunt-fast', 'taunt-easy', 'taunt-smirk', 'taunt-trap', 'taunt-fire', 'taunt-laugh']
  );
  assert.deepEqual(
    BEG_REACTIONS.map((r) => r.id),
    ['beg-mercy', 'beg-plead', 'beg-cry', 'beg-draw', 'beg-slip', 'beg-salute']
  );
});

test('getReactionById and isValidReactionId enforce strict allowlist lookups', () => {
  for (const reaction of GAME_REACTIONS) {
    assert.equal(isValidReactionId(reaction.id), true);
    assert.deepEqual(getReactionById(reaction.id), reaction);
  }

  for (const invalid of [
    '',
    ' ',
    'taunt-fast ',
    ' taunt-fast',
    'TAUNT-FAST',
    'unknown-reaction',
    null,
    undefined,
    123,
    {},
    ['taunt-fast']
  ]) {
    assert.equal(isValidReactionId(invalid), false);
  }

  assert.equal(getReactionById('does-not-exist'), undefined);
});

test('pickAiReactionReply returns contextual, valid counter-reactions for taunts, begs, and check states', () => {
  for (let i = 0; i < 25; i++) {
    for (const taunt of TAUNT_REACTIONS) {
      const reply = pickAiReactionReply(taunt.id);
      assert.equal(isValidReactionId(reply.id), true);
      assert.equal(reply.category, 'taunt');
      assert.notEqual(reply.id, taunt.id, 'AI taunt reply should counter rather than mirror');
    }

    for (const beg of BEG_REACTIONS) {
      const reply = pickAiReactionReply(beg.id);
      assert.equal(isValidReactionId(reply.id), true);
      assert.ok(
        reply.category === 'taunt' || reply.id === 'beg-salute',
        `unexpected AI reply ${reply.id} for player beg ${beg.id}`
      );
    }

    const playerInCheckReply = pickAiReactionReply('beg-mercy', { isPlayerInCheck: true });
    assert.equal(playerInCheckReply.category, 'taunt');

    const playerTauntInCheckReply = pickAiReactionReply('taunt-easy', { isPlayerInCheck: true });
    assert.equal(playerTauntInCheckReply.category, 'taunt');

    const aiInCheckReply = pickAiReactionReply('taunt-fire', { isAiInCheck: true });
    assert.equal(aiInCheckReply.category, 'beg');

    const aiInCheckVsBegReply = pickAiReactionReply('beg-draw', { isAiInCheck: true });
    assert.equal(aiInCheckVsBegReply.category, 'beg');
  }

  const fallbackReply = pickAiReactionReply('not-in-catalog');
  assert.equal(isValidReactionId(fallbackReply.id), true);
});
