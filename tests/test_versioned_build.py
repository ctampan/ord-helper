"""Version 2.331 retains current identity and damage evidence without old values."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from versioned_build import validate_reviews, native_snapshot
from damage_profiles import enrich_damage_profiles


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf8"))


class VersionedEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = read("scripts/data/base-2.331.json")
        cls.mapped = read("docs/capability-map-audit-2.331.json")
        cls.review = read("scripts/data/review-2.331.json")
        cls.native = read("scripts/data/map-native-2.331.json")

    def test_native_and_tooltip_selections_require_current_exact_evidence(self):
        validate_reviews(self.mapped, self.review)
        for kind in ("map", "native", "quote", "patch"):
            review = deepcopy(self.review)
            if kind == "map":
                review["mapSha256"] = "old-map"
            elif kind == "native":
                selection = next(s for rows in review["effects"].values() for s in rows if "native" in s)
                selection["native"] = {"inventedField": 999}
            elif kind == "quote":
                selection = next(s for rows in review["effects"].values() for s in rows if "native" not in s and s.get("basis") != "changelog")
                selection["quote"] = "Invented quote"
            else:
                review["changelog"] = ""
            with self.assertRaises(ValueError, msg=kind):
                validate_reviews(self.mapped, review)

    def test_damage_profiles_regenerate_exactly_and_reject_foreign_map_evidence(self):
        source = read("scripts/data/damage-profiles-2.331.json")
        data = deepcopy(self.data)
        audit = enrich_damage_profiles(data, self.mapped, source)
        self.assertEqual(data, self.data)
        self.assertEqual(audit, read("docs/damage-profile-audit-2.331.json"))
        source["units"]["hidden_ryuma"]["evidence"][0]["quote"] = "Old 20% explosive damage"
        with self.assertRaises(ValueError):
            enrich_damage_profiles(data, self.mapped, source)

    def test_reused_sions_ids_and_current_map_forms_are_not_positional_aliases(self):
        refs = read("scripts/data/references-2.331.json")
        self.assertEqual(refs["sourceIds"]["mystic_yujiro"], 358)
        self.assertEqual(refs["sourceIds"]["legendary_gunko"], 357)
        self.assertNotIn("alternate_carrot", refs["sourceIds"])
        self.assertIsNone(refs["sourceIds"]["special_goldenweek"])
        self.assertEqual(refs["ordsearch"]["units"]["special_goldenweek"]["id"], "390")
        snapshot = native_snapshot(self.mapped, self.native)
        self.assertEqual(snapshot["sha256"], self.mapped["sha256"])
        self.assertTrue(snapshot["files"]["war3map.w3h"]["objects"])
        native = deepcopy(self.native)
        native["mapSha256"] = "old-map"
        with self.assertRaises(ValueError):
            native_snapshot(self.mapped, native)

    def test_unversioned_tmo_values_are_reviewed_without_importing_unsupported_numbers(self):
        audit = read("docs/capability-source-audit-2.331.json")
        self.assertIsNone(audit["tmoSnapshot"]["version"])
        self.assertEqual(audit["tmoSnapshot"]["numericSelections"], 0)
        self.assertGreater(len(audit["tmoReview"]), 0)
        self.assertFalse(any(c.get("source") == "tmo" for u in self.data["units"] for c in u.get("capabilities", [])))
