import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { createGameCatalog, isGameData, readCustomData, resolveVersionPreference, retainValidState } from '../src/logic/data.ts';
import { calculateBuildable, calculateConsumption, getUnitDetails } from '../src/logic/combination.ts';
import { filterUnitsByCapabilities, readCapabilityFilters, hasBaseCapability } from '../src/logic/capabilities.ts';
import { hasCommunityRole, communityRoleDescription } from '../src/logic/communityRoles.ts';
import { getTeamStats, getRecommendations } from '../src/logic/teamStats.ts';

const read = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const data = await read('public/data/2.331.json');
const latest = await read('public/data/2.333.json');
const legacy = { ...data, units: data.units.map(({ communityRoles, ...unit }) => unit) };
const units = new Map(data.units.map((u) => [u.id, u]));
const utility = data.units.filter((u) => u.rarity === 'Bonus Units');

test('2.331 and 2.333 ship; retired versions migrate without losing Golden Week', async () => {
  const files = (await readdir(new URL('../public/data/', import.meta.url))).filter((p) => p.endsWith('.json')).sort();
  assert.deepEqual(files, ['2.331.json', '2.333.json']);
  const catalog = createGameCatalog({ '2.331.json': data, '2.333.json': latest });
  for (const mode of ['auto', 'manual', null]) {
    const loaded = resolveVersionPreference('2.330', mode, null, catalog, '2.330');
    assert.equal(loaded.version, '2.333');
    assert.equal(loaded.mode, 'auto');
    assert.equal(loaded.noticeVersion, null);
    const state = retainValidState(loaded.data, { special_goldenweek: 1, alternate_carrot: 2 }, new Set(['special_goldenweek']));
    assert.deepEqual(state.inventory, { special_goldenweek: 1 });
    assert.deepEqual([...state.bans], ['special_goldenweek']);
  }
  assert.equal(resolveVersionPreference('2.331', 'manual', null, catalog, null).noticeVersion, '2.333');
  assert.equal(resolveVersionPreference('2.331', 'manual', null, catalog, '2.333').noticeVersion, null);
});

test('ten non-combination Bonus units are separate from the craftable Special rarity', () => {
  assert.equal(isGameData(data), true);
  assert.equal(utility.length, 10);
  assert.deepEqual(utility.map((u) => u.name).sort(), ['Miss Golden Week', 'Morgan', 'Betty', 'Blugori', 'Iceberg', 'Otama', 'Pell', 'Foxy', 'Gaimon', 'Leo'].sort());
  assert.ok(utility.every((u) => !u.recipe?.length && !u.damageProfile.core));
  assert.ok(data.units.some((u) => u.rarity === 'Special' && u.recipe?.length));
  assert.match(units.get('utility_leo').note, /navigation/);
  for (const unit of utility) {
    const inventory = { common_wisp: 10000, [unit.id]: 3 };
    for (const allowWisp of [false, true]) {
      assert.equal(calculateConsumption(unit.id, units, inventory, new Set(), 1, allowWisp), null, unit.id);
    }
    assert.equal(calculateBuildable(unit.id, units, inventory, new Set()), 0, unit.id);
    assert.equal(getUnitDetails(unit.id, units, inventory, new Set()).buildableCount, 0, unit.id);
    assert.equal(inventory[unit.id], 3);
  }
});

test('owned Utility contributes real support; instant restoration is not permanent regeneration', () => {
  const stats = getTeamStats(units, { utility_betty: 2, utility_blugori: 1, utility_foxy: 1, utility_pell: 1 });
  const totals = (category) => stats.find((s) => s.category === category).totals;
  assert.ok(totals('life').some((t) => t.value === 1.25 && t.unit === 'HP/s'));
  assert.ok(totals('regen').some((t) => t.value === 1.25 && t.unit === 'mana/s'));
  assert.ok(totals('speedb').some((t) => t.value === 11 && t.unit === '%'));
  assert.ok(totals('shield').some((t) => t.value === -25));
  assert.ok(totals('slow').some((t) => t.value === -20));
  const active = getTeamStats(units, { utility_betty: 1, utility_pell: 1 }, {
    utility_betty: { 'Encouragement active': 1 }, utility_pell: { "Pell's Encouragement active": 1 },
  });
  for (const category of ['life', 'regen']) {
    const stat = active.find((s) => s.category === category);
    assert.ok(stat.contributions.some((c) => c.effect.condition === 'Encouragement active' && !c.effect.numeric));
    assert.ok(!stat.totals.some((t) => t.value === 90 || t.estimate?.maximum === 90));
  }
  const attack = active.find((s) => s.category === 'damageb');
  assert.ok(attack.totals.some((t) => t.activation === 'aura'));
  assert.ok(attack.totals.some((t) => t.activation === 'skill' && t.context.includes('40 s')));
  assert.ok(!attack.totals.some((t) => t.value === 100));
});

test('Utility is never a recommendation target, even in a synthetic graph with a tempting recipe/core', () => {
  const base = { id: 'base', name: 'Base', rarity: 'Common', image: '' };
  const special = { id: 'utility', name: 'Randomly acquired helper', rarity: 'Bonus Units', image: '',
    recipe: [{ unitId: 'base', count: 1 }], damageProfile: { types: ['Physical', 'Magic', 'Explosion'], dominant: 'Physical', core: true },
    capabilities: ['slow', 'stun', 'shield', 'mshield', 'damageb', 'speedb', 'regen', 'boss'].map((category) => ({ category })) };
  for (const profile of ['Hybrid', 'Physical', 'Magic', 'Explosion']) {
    for (const inventory of [{}, { base: 100 }, { utility: 1, base: 100 }]) {
      const result = getRecommendations(new Map([[base.id, base], [special.id, special]]), inventory, new Set(), true, profile);
      assert.deepEqual(result.complete, []);
      assert.deepEqual(result.easy, []);
    }
    const result = getRecommendations(units, { utility_betty: 1, utility_pell: 1 }, new Set(), true, profile);
    assert.ok([...result.complete, ...result.easy].every((r) => r.unit.rarity !== 'Bonus Units'));
  }
});

test('Story/Burgess filters combine with abilities and include clearly annotated conditional labels', () => {
  const shiryu = units.get('hidden_shiryu');
  assert.ok(hasCommunityRole(shiryu, 'story'));
  assert.ok(hasCommunityRole(shiryu, 'burgess'));
  assert.equal(communityRoleDescription(shiryu, 'burgess'), 'Burgess');
  assert.equal(communityRoleDescription({ communityRoles: [{ role: 'burgess', condition: 'Conditional; requirement unspecified' }] }, 'burgess'), 'Burgess — Conditional');
  assert.equal(communityRoleDescription(units.get('limited_marco'), 'burgess'), 'Burgess — Phoenix form');
  assert.equal(communityRoleDescription(units.get('immortal_rayleigh'), 'burgess'), 'Burgess');
  assert.ok(filterUnitsByCapabilities(data.units, ['community-burgess'], 'all').includes(shiryu));
  assert.ok(filterUnitsByCapabilities(data.units, ['community-story'], 'all').includes(units.get('hidden_carrot')));
  assert.ok(units.get('hidden_carrot').communityRoles.some((c) => c.condition === 'Throne form'));
  const both = filterUnitsByCapabilities(data.units, ['community-burgess', 'sstun'], 'all');
  assert.ok(both.length > 0);
  assert.ok(both.every((u) => hasCommunityRole(u, 'burgess') && hasBaseCapability(u, 'sstun')));
  const any = filterUnitsByCapabilities(data.units, ['community-story', 'regen'], 'any');
  assert.ok(any.every((u) => hasCommunityRole(u, 'story') || hasBaseCapability(u, 'regen')));
  assert.deepEqual(filterUnitsByCapabilities(legacy.units, ['community-story'], 'all'), []);
  assert.deepEqual(readCapabilityFilters(JSON.stringify({ selected: ['community-story', 'community-burgess', 'regen', 'unknown'], mode: 'any' })),
    { selected: ['community-story', 'community-burgess', 'regen'], mode: 'any' });
});

test('community labels round-trip through Custom and malformed metadata is rejected', () => {
  assert.deepEqual(readCustomData(JSON.stringify(data)), data);
  assert.ok(readCustomData(JSON.stringify(legacy)));
  const fixture = { version: 'Custom', rarities: ['Legendary'], units: [{ id: 'test', name: 'Test', rarity: 'Legendary', image: '' }] };
  for (const roles of ['story', [null], [{ role: 'unknown' }], [{ role: 'story', condition: 4 }], [{ role: 'story', condition: '' }]]) {
    const copy = structuredClone(fixture);
    copy.units[0].communityRoles = roles;
    assert.equal(isGameData(copy), false);
  }
  assert.equal(isGameData({ ...fixture, rarities: ['Bonus Units'], units: [{ ...fixture.units[0], rarity: 'Bonus Units', recipe: [{ unitId: 'test', count: 1 }] }] }), false);
});

test('community labels do not alter Team Stats or recommendation scoring/order', () => {
  const plain = new Map(data.units.map((u) => { const rest = { ...u }; delete rest.communityRoles; return [u.id, rest]; }));
  const inventory = { hidden_sabo: 1, legendary_marco: 1, utility_betty: 1 };
  const summarizeStats = (map) => getTeamStats(map, inventory).map((s) => ({ ...s,
    contributions: s.contributions.map((c) => ({ ...c, unit: c.unit.id })) }));
  assert.deepEqual(summarizeStats(units), summarizeStats(plain));
  const ranked = (map, profile) => {
    const result = getRecommendations(map, inventory, new Set(), true, profile);
    return ['complete', 'easy'].map((key) => result[key].map((r) => ({ ...r, unit: r.unit.id })));
  };
  for (const profile of ['Hybrid', 'Physical', 'Magic', 'Explosion']) assert.deepEqual(ranked(units, profile), ranked(plain, profile));
});
