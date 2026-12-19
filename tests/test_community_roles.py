from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from community_roles import apply_community_roles, positive


def read(path):
    return json.loads((ROOT / path).read_text(encoding='utf8'))


class CommunityRoleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = read('scripts/data/base-2.331.json')
        cls.mapped = read('docs/capability-map-audit-2.331.json')
        cls.profiles = read('scripts/data/damage-profiles-2.331.json')
        cls.source = read('scripts/data/community-roles-2.331.json')

    def test_labels_regenerate_exactly_without_changing_gameplay_fields(self):
        data = deepcopy(self.data)
        ordinary = [{k: v for k, v in u.items() if k != 'communityRoles'} for u in data['units']]
        audit = apply_community_roles(data, self.mapped, self.profiles, self.source)
        self.assertEqual(data, self.data)
        self.assertEqual(audit, read('docs/community-role-audit-2.331.json'))
        self.assertEqual(ordinary, [{k: v for k, v in u.items() if k != 'communityRoles'} for u in data['units']])
        for selection in audit['selections']:
            ids = {o['rawId'] for o in self.mapped['units'][selection['unitId']]['objects']}
            self.assertTrue(set(selection['rawUnitIds']) <= ids)
        self.assertEqual(audit['sources']['story']['sourceVersion'], '2.330')
        self.assertEqual(audit['sources']['burgess']['url'], 'https://tmo.gg/g/ord/build-helper/60366')
        self.assertTrue(all(s['source'] == 'https://tmo.gg/g/ord/build-helper/60366' for s in audit['selections'] if s['label']['role'] == 'burgess'))
        self.assertTrue(all(s['source'] == 'https://tmo.gg/g/ord/build-helper/59096' for s in audit['selections'] if s['label']['role'] == 'story'))

    def test_unmarked_and_ambiguous_rows_do_not_infer_roles_or_story_benchmarks(self):
        source = deepcopy(self.source)
        source['entries'] = [
            dict(id='benchmark', name='Very strong Story damage', codes=['S20h'], burgessKiller=False),
            dict(id='unknown', name='Unknown 🚩🏋', codes=['not-a-map-id'], burgessKiller=True),
            dict(id='ambiguous', name='Mixed 🚩', codes=['S20h', 'T20h']),
        ]
        data = deepcopy(self.data)
        audit = apply_community_roles(data, self.mapped, self.profiles, source)
        self.assertFalse(any(u.get('communityRoles') for u in data['units']))
        self.assertEqual(len(audit['unmatched']), 2)

    def test_only_explicit_positive_flags_and_conditional_markers_are_imported(self):
        for value in [True, 1, 1.0, 'true']:
            self.assertTrue(positive(value))
        for value in [False, None, 0, -1, 'false', '', float('nan'), float('inf')]:
            self.assertFalse(positive(value))
        source = deepcopy(self.source)
        source['entries'] = [dict(id='conflict', name='Shiryu (🏋)', codes=['J30h'], burgessKiller=False)]
        data = deepcopy(self.data)
        audit = apply_community_roles(data, self.mapped, self.profiles, source)
        shiryu = next(u for u in data['units'] if u['id'] == 'hidden_shiryu')
        self.assertIn('requirement unspecified', shiryu['communityRoles'][0]['condition'])
        self.assertIn('Reference markers disagree', shiryu['communityRoles'][0]['condition'])
        self.assertEqual(len(audit['conflicts']), 1)
        source['mapSha256'] = 'wrong-map'
        with self.assertRaises(ValueError):
            apply_community_roles(data, self.mapped, self.profiles, source)

    def test_current_map_and_bonus_roster_include_the_minor_fixes(self):
        review = read('scripts/data/review-2.331.json')
        changes = review['patchReview']['2.331']['changes']
        self.assertTrue(any(c['rawId'] == 'A11W' and c['field'] == 'aran' and c['replacement'] == 99999 for c in changes))
        self.assertTrue(any(c['rawId'] == 'h0CN' and c['field'] == 'uabi' and 'A0HM' not in c['replacement'] for c in changes))
        self.assertEqual(next(u for u in self.data['units'] if u['id'] == 'rare_benbeckman')['name'], 'Benn Beckman')
        self.assertEqual(len([u for u in self.data['units'] if u['rarity'] == 'Bonus Units']), 10)
        golden = next(u for u in self.data['units'] if u['id'] == 'special_goldenweek')
        self.assertEqual(golden['image'], 'images/bonus_goldenweek.png')
        self.assertTrue((ROOT / 'public' / golden['image']).exists())
        self.assertFalse((ROOT / 'public/images/special_goldenweek.png').exists())

    def test_burgess_source_is_authoritative_for_all_tiers_and_variant_aliases_are_checked(self):
        selected = {u['id']: u.get('communityRoles', []) for u in self.data['units']}
        for uid in ['legendary_rayleigh', 'random_sento', 'transcendence_vegapunk_ssnake', 'transcendence_vegapunk_shawk', 'eternal_nikaluffy', 'eternal_nikasnakeman']:
            self.assertTrue(any(r['role'] == 'burgess' for r in selected[uid]), uid)
        self.assertFalse(any(r['role'] == 'burgess' for r in selected['mystic_yujiro']))
        self.assertIn({'role': 'burgess', 'condition': 'Phoenix form'}, selected['limited_marco'])
        source = deepcopy(self.source)
        source['entries'] = [dict(id='fake', name='Unrelated', codes=['AA0H'], burgessKiller=True, roles=['burgess'])]
        source['identityAliases'] = {'fake': 'utility_betty'}
        audit = apply_community_roles(deepcopy(self.data), self.mapped, self.profiles, source)
        self.assertEqual(audit['selections'], [])
        self.assertEqual(len(audit['unmatched']), 1)
