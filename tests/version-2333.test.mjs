import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { isGameData } from '../src/logic/data.ts';

const read = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const data = await read('public/data/2.333.json');
const units = new Map(data.units.map((unit) => [unit.id, unit]));
const unit = (id) => {
  assert.ok(units.has(id), `missing unit ${id}`);
  return units.get(id);
};

test('2.333 is a complete English bundle and the public catalog contains only supported choices', async () => {
  assert.equal(data.version, '2.333');
  assert.equal(data.units.length, 287);
  assert.equal(isGameData(data), true);
  const files = (await readdir(new URL('../public/data/', import.meta.url)))
    .filter((file) => file.endsWith('.json')).sort();
  assert.deepEqual(files, ['2.331.json', '2.333.json']);
  for (const { name, note } of data.units) {
    assert.doesNotMatch(`${name} ${note || ''}`, /[\uac00-\ud7af]/, 'Korean text leaked into the bundle');
  }
  for (const { abilityDetails } of data.units) {
    assert.doesNotMatch(abilityDetails || '', /[\uac00-\ud7af]/, 'Korean map text leaked into ability details');
  }
});

test('translated map details and patch values are present on the relevant 2.333 units', () => {
  assert.match(unit('transcendence_bonney').abilityDetails, /3,000,000 Magic Damage.*250,000/);
  assert.deepEqual(unit('transcendence_bonney').damageProfile.types, ['Physical', 'Magic']);
  assert.equal(unit('transcendence_bonney').recipe.some(({ unitId }) => unitId === 'other_kuma'), false);
  assert.match(unit('transcendence_usopp').abilityDetails, /Boss : 100% of skill damage \+ 3% of total HP/);
  assert.match(unit('transcendence_usopp').abilityDetails, /Berserk : 200% of skill damage \+ 12% of total HP/);
  assert.match(unit('transcendence_jinbe').abilityDetails, /Mana 90/);
  assert.match(unit('transcendence_jinbe').abilityDetails, /7% chance on attack/);
  assert.match(unit('transcendence_jinbe').abilityDetails, /Single enemy 5,000,000 additional fixed damage/);
  assert.match(unit('transcendence_blackbeard').abilityDetails, /1\.5 seconds \(ignores resistance\)/);
  assert.match(unit('immortal_gaban').abilityDetails, /40% of total HP/);
  assert.ok(unit('immortal_sengoku').capabilities.some(({ category, detail }) => category === 'rangenlpd' && detail === '3% current-HP magic damage'));
  assert.match(unit('eternal_hancock').abilityDetails, /0\.09% of total HP/);
  assert.match(unit('limited_katakuri').note, /Attack type: Piercing/);
  assert.match(unit('limited_marco').abilityDetails, /consume 10 HP/);
  assert.doesNotMatch(JSON.stringify(unit('distortion_perona').capabilities), /bombup/);
  assert.ok(unit('distortion_queen').capabilities.some(({ category, numeric }) => category === 'stun' && numeric?.value === 1.1));
  assert.match(unit('legendary_shiki').abilityDetails, /10% chance to summon/);
  assert.match(unit('legendary_shiki').abilityDetails, /Per hit 87,500 Physical Damage/);
  assert.match(unit('legendary_caesar').abilityDetails, /every 0\.4 seconds 33333 Magic Damage/);

  const dragon = unit('legendary_dragon');
  assert.ok(dragon.capabilities.some(({ category, numeric }) => category === 'damageb' && numeric?.value === 35));
  assert.ok(dragon.capabilities.some(({ category, numeric }) => category === 'speedb' && numeric?.value === 7));
  assert.ok(!dragon.capabilities.some(({ category }) => category === 'slow'));
  assert.ok(unit('legendary_gunko').abilityDetails.includes('0.175% of total HP'));
  assert.ok(unit('legendary_gunko').abilityDetails.includes('3.75% of total HP'));
  assert.match(unit('legendary_moria').note, /56,000 to 50,000/);
});

test('2.333 audit inputs, map form aliases and English change report match the bundle', async () => {
  const source = await read('scripts/data/damage-profiles-2.333.json');
  const audit = await read('docs/damage-profile-audit-2.333.json');
  const mapAudit = await read('docs/capability-map-audit-2.333.json');
  assert.equal(source.version, '2.333');
  assert.equal(source.mapSha256, 'fc20996553f0e207ee39d47977fd2d9dce8c474c38287043c0405dbca46561b2');
  assert.deepEqual(Object.keys(source.units).sort(), [...units.keys()].sort());
  assert.deepEqual(audit.units, source.units);
  assert.ok(mapAudit.units.transcendence_bonney.objects.some(({ rawId }) => rawId === 'h0CH'));
  assert.ok(mapAudit.units.immortal_gaban.objects.some(({ rawId }) => rawId === 'h0CQ'));
  const report = await readFile(new URL('../docs/data-2.333.md', import.meta.url), 'utf8');
  for (const phrase of ['Unit changes', 'Recipes and map review', 'Iceburg', 'Transcendence', 'Gunko', 'Stussy already uses Rare X Drake']) {
    assert.ok(report.includes(phrase), `missing report text: ${phrase}`);
  }
});
