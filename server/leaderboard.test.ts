import test from 'node:test';
import assert from 'node:assert/strict';
import { LeaderboardStore, calculateEloDelta } from './leaderboard';
import { MAX_LEADERBOARD_ENTRIES, MAX_PLAYER_ELO, MIN_PLAYER_ELO } from './security';

test('calculateEloDelta uses K=32 with expected win, loss, draw, and rating-gap asymmetry', () => {
  // Equal ratings: expected score 0.5 -> +16 win, 0 draw, -16 loss.
  assert.equal(calculateEloDelta(1200, 1200, 1), 16);
  assert.equal(calculateEloDelta(1200, 1200, 0.5), 0);
  assert.equal(calculateEloDelta(1200, 1200, 0), -16);

  // Underdog (1200) vs favorite (1600): upset yields a larger swing than an expected win.
  const underdogWin = calculateEloDelta(1200, 1600, 1);
  const favoriteWin = calculateEloDelta(1600, 1200, 1);
  const favoriteLoss = calculateEloDelta(1600, 1200, 0);
  const underdogLoss = calculateEloDelta(1200, 1600, 0);
  const underdogDraw = calculateEloDelta(1200, 1600, 0.5);
  const favoriteDraw = calculateEloDelta(1600, 1200, 0.5);

  assert.equal(underdogWin, 29);
  assert.equal(favoriteWin, 3);
  assert.equal(favoriteLoss, -29);
  assert.equal(underdogLoss, -3);
  assert.equal(underdogDraw, 13);
  assert.equal(favoriteDraw, -13);

  assert.ok(underdogWin > favoriteWin);
  assert.equal(underdogWin, -favoriteLoss);
  assert.equal(underdogDraw, -favoriteDraw);
});

test('LeaderboardStore isolates Standard and Jieqi leaderboards and tracks stats accurately', () => {
  const store = new LeaderboardStore();

  store.updatePlayer('uid:alice', 'Alice', true, false, 16, 'standard', 1200);
  store.updatePlayer('uid:alice', 'Alice', false, true, 0, 'standard', 1200);
  store.updatePlayer('uid:alice', 'Alice', false, false, -12, 'standard', 1200);

  store.updatePlayer('uid:bob', 'Bob', true, false, 24, 'jieqi', 1450);

  const std = store.getLeaderboard('standard');
  const jq = store.getLeaderboard('jieqi');
  const combined = store.getLeaderboard();

  assert.equal(std.length, 1);
  assert.equal(std[0].name, 'Alice');
  assert.equal(std[0].variant, 'standard');
  assert.equal(std[0].rank, 1);
  assert.equal(std[0].elo, 1204);
  assert.equal(std[0].wins, 1);
  assert.equal(std[0].draws, 1);
  assert.equal(std[0].losses, 1);
  assert.equal(std[0].winRate, 33);

  assert.equal(jq.length, 1);
  assert.equal(jq[0].name, 'Bob');
  assert.equal(jq[0].variant, 'jieqi');
  assert.equal(jq[0].rank, 1);
  assert.equal(jq[0].elo, 1474);
  assert.equal(jq[0].tier, 'Cao Thủ');
  assert.equal(jq[0].winRate, 100);

  assert.equal(combined.length, 2);
  assert.deepEqual(
    combined.map((e) => ({ name: e.name, variant: e.variant, rank: e.rank })),
    [
      { name: 'Alice', variant: 'standard', rank: 1 },
      { name: 'Bob', variant: 'jieqi', rank: 1 }
    ]
  );
});

test('LeaderboardStore clamps Elo bounds, sorts by Elo then wins, and caps display & storage', () => {
  const store = new LeaderboardStore();

  // Verify clamping at min and max Elo boundaries.
  store.updatePlayer('uid:floor', 'Floor', false, false, -500, 'standard', MIN_PLAYER_ELO);
  store.updatePlayer('uid:ceil', 'Ceil', true, false, 500, 'standard', MAX_PLAYER_ELO);

  // Equal Elo entries must tie-break by wins descending.
  store.updatePlayer('uid:tie1', 'TieOneWin', true, false, 0, 'standard', 1600);
  store.updatePlayer('uid:tie2', 'TieTwoWins', true, false, 0, 'standard', 1600);
  store.updatePlayer('uid:tie2', 'TieTwoWins', true, false, 0, 'standard', 1600);

  const top = store.getLeaderboard('standard');
  assert.equal(top[0].name, 'Ceil');
  assert.equal(top[0].elo, MAX_PLAYER_ELO);
  assert.equal(top[1].name, 'TieTwoWins');
  assert.equal(top[2].name, 'TieOneWin');
  assert.equal(top[3].name, 'Floor');
  assert.equal(top[3].elo, MIN_PLAYER_ELO);

  // Fill past MAX_LEADERBOARD_ENTRIES to verify top-15 view cap and lowest-Elo eviction.
  const bulkStore = new LeaderboardStore();
  const totalInserted = MAX_LEADERBOARD_ENTRIES + 12;
  for (let i = 0; i < totalInserted; i++) {
    const elo = 1000 + i;
    bulkStore.updatePlayer(`p:${i}`, `Player ${i}`, true, false, 0, 'standard', elo);
  }

  const top15 = bulkStore.getLeaderboard('standard');
  assert.equal(top15.length, 15);
  assert.deepEqual(
    top15.map((e) => e.rank),
    Array.from({ length: 15 }, (_, idx) => idx + 1)
  );
  assert.equal(top15[0].elo, 1000 + totalInserted - 1);
  assert.equal(top15[14].elo, 1000 + totalInserted - 15);

  // Adding a lower-rated entry when already full should not displace the top entries.
  bulkStore.updatePlayer('p:low', 'LowEntry', false, false, 0, 'standard', 800);
  assert.equal(bulkStore.getLeaderboard('standard')[0].elo, 1000 + totalInserted - 1);
});
