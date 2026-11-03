import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';
import { createGameCatalog, isGameData, resolveVersionPreference, retainValidState } from '../src/logic/data.ts';
import { calculateConsumption, calculateTotalCost } from '../src/logic/combination.ts';
import { getTeamStats, getRecommendations, sanitizeConditions } from '../src/logic/teamStats.ts';

const read = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const legacy = await read('public/data/2.323.json');
const data = await read('public/data/2.331.json');
const catalog = createGameCatalog({ '2.323.json': legacy, '2.331.json': data });
const units = new Map(data.units.map((u) => [u.id, u]));
const resolve = (version = '', mode = null, notice = null, custom = null, sources = catalog) =>
  resolveVersionPreference(version, mode, custom, sources, notice);

test('automatic defaults follow the newest bundle, while legacy and explicit choices remain manual', () => {
  for (const mode of [null, 'auto']) {
    const first = resolve('', mode);
    assert.equal(first.version, '2.331');
    assert.equal(first.mode, 'auto');
    assert.equal(first.noticeVersion, null);
  }
  const automatic = resolve('2.323', 'auto');
  assert.equal(automatic.version, '2.331');
  assert.equal(automatic.migrated, true);
  assert.equal(automatic.noticeVersion, null);
  for (const mode of [null, 'manual']) {
    const selected = resolve('2.323', mode);
    assert.equal(selected.version, '2.323');
    assert.equal(selected.mode, 'manual');
    assert.equal(selected.noticeVersion, '2.331');
    assert.equal(selected.migrated, false);
  }
});

test('retired and corrupt Custom selections return to automatic newest-version selection', () => {
  for (const version of ['2.220', 'Custom']) {
    const loaded = resolve(version, 'manual', null, '{invalid');
    assert.equal(loaded.version, '2.331');
    assert.equal(loaded.mode, 'auto');
    assert.equal(loaded.migrated, true);
    assert.equal(loaded.noticeVersion, null);
  }
});

test('notifications occur once per new release, also for valid Custom choices', () => {
  assert.equal(resolve('2.323', 'manual', '2.331').noticeVersion, null);
  assert.equal(resolve('2.331', 'manual').noticeVersion, null);
  const custom = JSON.stringify(legacy);
  assert.equal(resolve('Custom', 'manual', null, custom).noticeVersion, '2.331');
  assert.equal(resolve('Custom', 'manual', '2.331', custom).noticeVersion, null);
  const future = createGameCatalog({ '2.323.json': legacy, '2.331.json': data, '2.400.json': { ...data, version: '2.400' } });
  const newer = resolve('2.323', 'manual', '2.331', null, future);
  assert.equal(newer.version, '2.323');
  assert.equal(newer.noticeVersion, '2.400');
  assert.equal(resolve('2.331', 'auto', '2.331', null, future).version, '2.400');
});

test('2.331 has a valid complete graph, portraits and exact reviewed damage profiles', async () => {
  assert.equal(isGameData(data), true);
  assert.equal(data.units.length, 287);
  const source = await read('scripts/data/damage-profiles-2.331.json');
  const audit = await read('docs/damage-profile-audit-2.331.json');
  assert.deepEqual(Object.keys(source.units).sort(), [...units.keys()].sort());
  for (const unit of data.units) {
    assert.ok((await stat(new URL(`../public/${unit.image}`, import.meta.url))).isFile(), unit.id);
    assert.ok(Number.isFinite(calculateTotalCost(unit.id, units)), unit.id);
    assert.deepEqual(unit.damageProfile, source.units[unit.id].profile, unit.id);
    assert.deepEqual(audit.units[unit.id], source.units[unit.id], unit.id);
    assert.doesNotMatch(unit.name + (unit.note || ''), /[\uac00-\ud7af]/, unit.id);
    assert.doesNotMatch(unit.note || '', /source title|source description|ORDSearch|Sions|Warcraft map/i, unit.id);
    if (unit.recipe?.length) {
      const inventory = {};
      for (const { unitId, count } of unit.recipe) inventory[unitId] = (inventory[unitId] || 0) + count;
      assert.deepEqual(calculateConsumption(unit.id, units, inventory, new Set()), inventory, unit.id);
    }
  }
});

test('new recipes and removed Carrot ID are isolated to 2.331; switching drops obsolete state', () => {
  const recipe = (id) => Object.fromEntries(units.get(id).recipe.map(({ unitId, count }) => [unitId, count]));
  assert.deepEqual(recipe('legendary_gunko'), { rare_brook: 1, rare_zeff: 1, rare_aokiji: 1 });
  assert.match(units.get('legendary_gunko').note, /3 wood/);
  assert.deepEqual(recipe('hidden_stussy'), { rare_sugar: 1, rare_sentomaru: 1, rare_xdrake: 1 });
  assert.deepEqual(recipe('mystic_minato'), { hidden_carrot: 1, legendary_shinobu: 1, random_naruto: 1 });
  assert.equal(recipe('transcendence_bonney').other_kuma, undefined);
  assert.equal(units.has('alternate_carrot'), false);
  assert.equal(units.get('special_goldenweek').recipe, undefined);
  assert.equal(units.get('special_goldenweek').rarity, 'Bonus Units');
  assert.ok(legacy.units.some((u) => u.id === 'alternate_carrot'));
  const state = retainValidState(data, { alternate_carrot: 2, hidden_carrot: 1 }, new Set(['alternate_carrot', 'hidden_carrot']));
  assert.deepEqual(state.inventory, { hidden_carrot: 1 });
  assert.deepEqual([...state.bans], ['hidden_carrot']);
});

test('Sugar, Red Force, Fujitora, Ryuma, Zoro and Cavendish use 2.331 values', () => {
  const effects = (id, category) => (units.get(id).capabilities || []).filter((c) => c.category === category);
  for (const [id, value] of [['rare_sugar', 0.5], ['legendary_sugar', 1.2]]) {
    assert.equal(effects(id, 'regen').length, 0);
    assert.ok(effects(id, 'life').some((c) => c.numeric?.value === value && c.numeric.unit === 'HP/s'), id);
  }
  assert.ok(effects('hidden_redforce', 'damageb').some((c) => c.numeric?.value === 25 && c.numeric.unit === '%'));
  assert.ok(effects('transcendence_fujitora', 'stun').some((c) => c.numeric?.value === 2.6 && c.numeric.activation === 'skill'));
  assert.match(units.get('transcendence_fujitora').abilityDetails, /2.5 million.*Armor Break x 100,000.*Physical Damage/);
  assert.match(units.get('transcendence_ryokugyu').abilityDetails, /Armor Break 40/);
  assert.match(units.get('transcendence_ryokugyu').abilityDetails, /All damage amplified by 50%/);
  assert.match(units.get('limited_rebecca').abilityDetails, /Health 50/);
  assert.equal(effects('limited_rebecca', 'mana-skill').length, 0);
  assert.ok(effects('limited_rebecca', 'hp-skill').length);
  assert.deepEqual(units.get('hidden_ryuma').damageProfile.types, ['Magic']);
  assert.match(effects('legendary_zoro', 'udelete')[0].detail, /10%.*12.5%/);
  assert.equal(effects('legendary_zoro', 'docking').length, 0);
  assert.ok(effects('eternal_cavendish', 'armorbreak').some((c) => c.numeric?.value === 3));
});

test('forms and acquired Gunko/Golden Week skills remain exclusive and do not imply base capabilities', () => {
  const carrot = units.get('hidden_carrot').capabilities;
  assert.ok(carrot.every((c) => c.condition && c.exclusiveGroup === 'carrot-form'));
  assert.deepEqual([...new Set(carrot.map((c) => c.condition))], ['Normal form', 'Throne form']);
  const golden = units.get('special_goldenweek').capabilities.filter((c) => c.category !== 'sky');
  assert.ok(golden.every((c) => c.exclusiveGroup === 'goldenweek-color'));
  assert.equal(new Set(golden.map((c) => c.condition)).size, 3);
  assert.equal(units.get('legendary_gunko').damageProfile.core, false);
  const inventory = { hidden_carrot: 2 };
  const conditions = sanitizeConditions(units, inventory, { hidden_carrot: { 'Normal form': 1, 'Throne form': 1 } });
  assert.deepEqual({ ...conditions.hidden_carrot }, { 'Normal form': 1 });
  const normal = getTeamStats(units, inventory, conditions);
  assert.ok(normal.some((s) => s.category === 'docking'));
  assert.ok(!normal.some((s) => s.category === 'bombup'));
  const throne = getTeamStats(units, inventory, { hidden_carrot: { 'Throne form': 1 } });
  assert.ok(throne.some((s) => s.category === 'bombup' && s.providers === 1));
  assert.ok(!throne.some((s) => s.category === 'docking'));
});

test('real 2.331 support and recommendations remain numeric, deterministic and version-scoped', () => {
  const stats = getTeamStats(units, { rare_sugar: 1, legendary_sugar: 1 });
  assert.ok(stats.some((s) => s.category === 'life' && s.totals.some((n) => n.unit === 'HP/s')));
  assert.ok(!stats.some((s) => s.category === 'regen'));
  for (const profile of ['Hybrid', 'Physical', 'Magic', 'Explosion']) {
    const result = getRecommendations(units, {}, new Set(), true, profile);
    assert.deepEqual(getRecommendations(units, {}, new Set(), true, profile), result);
    assert.ok(result.complete.length <= 5 && result.easy.length <= 5);
    assert.ok([...result.complete, ...result.easy].every((r) => r.unit.id !== 'alternate_carrot'));
  }
});
