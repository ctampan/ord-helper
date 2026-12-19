"""Deterministic data build from the current release's reviewed snapshots."""
import argparse
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf8"))


def write(path, value):
    from damage_profiles import write_json
    write_json(ROOT / path, value)


def dispatch():
    """Handle --version without altering legacy CLI options or imported functions."""
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--version", default="2.334")
    args, remaining = parser.parse_known_args()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extract-html", type=Path)
    parser.add_argument("--extract-armor", type=Path)
    parser.add_argument("--extract-support", type=Path)
    options = parser.parse_args(remaining)
    if args.version == "2.334":
        build_2334()
        return True
    if args.version != "2.333":
        parser.error(f"No reviewed sources for version {args.version}")
    if options.extract_html:
        parser.error("The unversioned TMO reference is audit-only; do not label its title as a game version.")
    build(args.version, options.extract_armor or options.extract_support)
    return True


def native_snapshot(mapped, native):
    if mapped["sha256"] != native["mapSha256"]:
        raise ValueError("Native evidence does not match the reviewed map")
    abilities = {}
    for record in mapped["units"].values():
        for ability in record["abilities"]:
            aid = ability["rawId"]
            abilities[aid] = {"id": aid, "baseId": ability["baseId"],
                              "modifications": deepcopy(ability["textFields"]) + native["abilities"].get(aid, [])}
    units = [{"id": rid, "modifications": modifications} for rid, modifications in native["units"].items()]
    return {"map": mapped["map"], "sha256": mapped["sha256"], "unavailable": mapped["unavailable"], "files": {
        "war3map.w3u": {"objects": units}, "war3map.w3a": {"objects": list(abilities.values())},
        "war3map.w3h": {"objects": native["buffs"]}, "war3mapMisc.txt": {"text": native["constants"]}}}


def add_effect(unit, category, detail=None, **kwargs):
    effect = {"category": category, "source": "warcraft-map", **kwargs}
    if effect.get("source") is None:
        effect.pop("source", None)
    if detail is not None:
        effect["detail"] = detail
    if effect not in unit.setdefault("capabilities", []):
        unit["capabilities"].append(effect)
    return effect


def merge_native_effect(unit, effect):
    """Refine an aura once, preserving independent skill/target effects."""
    category, value = effect["category"], effect["numeric"]["value"]
    current = [c for c in unit.get("capabilities", []) if c["category"] == category and not c.get("condition")]
    def scalar(c):
        match = re.match(r"([-+]?\d+(?:\.\d+)?)", c.get("detail", ""))
        return float(match[1]) if match else None
    # A native aura alone does not establish a complete multi-effect category.
    # Keep the current website's independent effects and annotate the agreeing
    # aura in place, rather than relabeling its skill effects as map evidence.
    fallback = [c for c in current if c.get("source") != "warcraft-map"]
    if any(scalar(c) is not None and abs(scalar(c) - value) > 0.001 for c in fallback):
        for c in fallback:
            if scalar(c) is not None and abs(scalar(c) - value) < 0.001 and not re.search(r"Single|Boss|Skill|attack|proc", c.get("detail", ""), re.I):
                source = c.get("source")
                c.update(deepcopy(effect))
                c["source"] = source
        return
    unit["capabilities"] = [c for c in unit.get("capabilities", []) if c not in current or
        (scalar(c) is not None and abs(scalar(c) - value) > 0.001) or
        bool(re.search(r"Single|Boss|Skill|attack|proc", c.get("detail", ""), re.I))]
    add_effect(unit, **effect)


def validate_reviews(mapped, review):
    if mapped["sha256"] != review["mapSha256"]:
        raise ValueError("Release review and map do not match")
    native = read(f"scripts/data/map-native-{review['version']}.json")
    for uid, selections in review.get("effects", {}).items():
        record = mapped["units"][uid]
        for selection in selections:
            if "nativeUnit" in selection:
                rid = selection["rawUnitId"]
                if not any(obj["rawId"] == rid for obj in record["objects"]) or not all(
                    any(m["field"] == key and m["value"] == value for m in native["units"].get(rid, []))
                    for key, value in selection["nativeUnit"].items()):
                    raise ValueError(f"Release capability lacks native unit evidence: {uid}")
                continue
            if selection.get("basis") == "changelog":
                if selection["quote"] not in review["changelog"]:
                    raise ValueError(f"Release capability lacks patch evidence: {uid}")
                continue
            ability = next(a for a in record["abilities"] if a["rawId"] == selection["abilityId"])
            if "native" in selection:
                if not ability["shared"] or not all(any(m["field"] == key and m["level"] in (0, 1) and m["value"] == value
                    for m in native["abilities"][selection["abilityId"]]) for key, value in selection["native"].items()):
                    raise ValueError(f"Release capability lacks native evidence: {uid}")
                continue
            if not any(f["field"] == "aub1" and f["level"] == selection.get("level", 1)
                       and selection["quote"] in f["text"] for f in ability["textFields"]):
                raise ValueError(f"Release capability lacks exact map evidence: {uid}")


def build(version="2.333", extracted_map=None):
    from map_capabilities import apply_map
    from map_skill_requirements import supplement_skills
    from capability_sources import resolve_sources
    from damage_profiles import enrich_damage_profiles
    from team_metadata import extract_armor_snapshot, extract_support_snapshot, enrich_team_data
    refs = read(f"scripts/data/references-{version}.json")
    review = read(f"scripts/data/review-{version}.json")
    mapped = read(f"docs/capability-map-audit-{version}.json")
    validate_reviews(mapped, review)
    if refs["mapSha256"] != mapped["sha256"]:
        raise ValueError("Website identity review and map do not match")
    # The source audit itself is a committed input; discard generated selections
    # before each build so it never depends on the output of a previous run.
    for record in mapped["units"].values():
        record["corrections"] = []
        record["unverified"] = [x for x in record["unverified"]
            if "multiple existing selection conditions; no automatic correction." not in x
            and "multiple previous effects; retained pending a complete comparison." not in x]
    data = read(refs["baseDataPath"])
    data["version"] = version
    data["units"] = [u for u in data["units"] if u["id"] != "alternate_carrot"]
    data["units"].extend(deepcopy(review["newUnits"]))
    data["rarities"].extend(r for r in review.get("additionalRarities", []) if r not in data["rarities"])
    by_id = {u["id"]: u for u in data["units"]}
    for uid, name in review.get("unitNames", {}).items():
        by_id[uid]["name"] = name
    source_items = {i["id"]: i for g in refs["sions"]["groups"] for i in g["items"]}
    source_to_app = {int(sid): uid for uid, sid in refs["sourceIds"].items() if sid is not None}
    for uid, sid in refs["sourceIds"].items():
        unit = by_id[uid]
        if unit["rarity"] != "Common" and sid is not None:
            requirements = source_items[sid]["recipes"]
            if any(int(rid) not in source_to_app for rid, _ in requirements):
                raise ValueError(f"Unmapped recipe ingredient in {uid}")
            recipe = [{"unitId": source_to_app[int(rid)], "count": count} for rid, count in requirements]
            if recipe:
                unit["recipe"] = recipe
            else:
                unit.pop("recipe", None)
        unit.pop("damageProfile", None)

    spec = importlib.util.spec_from_file_location("capability_builder", ROOT / "scripts/build-capabilities.py")
    converter = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(converter)
    audit = converter.migrate(data, None, refs["sions"], review["originalNotes"],
                              source_ids=refs["sourceIds"], primary=refs["ordsearch"])
    # Apply recipe changes confirmed by this release's captured ORDSearch page.
    # The older Sions recipe snapshot remains intact as historical evidence.
    source_ids = {str(item["id"]): unit_id for unit_id, item in refs["ordsearch"]["units"].items()}
    for uid, correction in refs.get("recipeCorrections", {}).items():
        source = refs["ordsearch"]["units"].get(uid)
        if source is None or source["id"] != correction["ordsearchId"]:
            raise ValueError(f"Recipe correction has no matching ORDSearch unit: {uid}")
        if correction.get("evidence") and correction["evidence"] not in source.get("recipeTitle", ""):
            raise ValueError(f"Recipe correction lacks captured ORDSearch evidence: {uid}")
        recipe = correction["recipe"]
        if any(item["unitId"] not in by_id or type(item["count"]) is not int or item["count"] < 1
               for item in recipe):
            raise ValueError(f"Recipe correction contains an invalid ingredient: {uid}")
        source_ingredients = source.get("recipeIngredientIds", [])
        if not source_ingredients or set(source_ids.get(sid) for sid in source_ingredients) != {
                item["unitId"] for item in recipe}:
            raise ValueError(f"Recipe correction does not match captured ORDSearch ingredients: {uid}")
        by_id[uid]["recipe"] = deepcopy(recipe)
    apply_map(data, mapped, reviewed=review["mapCorrections"])
    snapshot = native_snapshot(mapped, read(f"scripts/data/map-native-{version}.json"))
    if extracted_map is not None:
        raw = json.loads(Path(extracted_map).read_text(encoding="utf8"))
        if raw["sha256"] != snapshot["sha256"]:
            raise ValueError("Requested extraction uses a different map")
        snapshot = raw
    skills = supplement_skills(data, snapshot, mapped, original_notes=audit)
    for unit in data["units"]:
        uid = unit["id"]
        # Base/form resource clauses and complete current map text supersede the
        # previous translated annotation, including old damage and trait wording.
        details = []
        for ability in mapped["units"][uid]["abilities"]:
            if not any((f["field"] == "anam" and f["text"].startswith("!")) or
                       (f["field"] == "atp1" and f["text"].startswith("Attribute Enhancement")) for f in ability["textFields"]):
                continue  # Skip selling, combination and purely visual helpers.
            for field in ability["textFields"]:
                if field["field"] != "aub1" or not field["text"]:
                    continue
                level = field["level"]
                title = next((f["text"] for f in ability["textFields"] if f["field"] == "atp1" and f["level"] == level), "")
                label = title + (f" (level {level})" if level != 1 else "")
                details.append((label + ": " + field["text"]).strip(": "))
        if details:
            unit["abilityDetails"] = "\n\n".join(dict.fromkeys(details))
        for category in review.get("removeCategories", {}).get(uid, []):
            unit["capabilities"] = [c for c in unit.get("capabilities", []) if c["category"] != category]
        for category in review.get("replaceCategories", {}).get(uid, []):
            unit["capabilities"] = [c for c in unit.get("capabilities", []) if c["category"] != category]
        for selection in review.get("effects", {}).get(uid, []):
            if "native" in selection:
                merge_native_effect(unit, selection["effect"])
            else:
                add_effect(unit, **selection["effect"])
        for category, detail in review.get("detailOverrides", {}).get(uid, {}).items():
            for effect in unit.get("capabilities", []):
                if effect["category"] == category:
                    effect["detail"] = detail
        if uid in review.get("notes", {}):
            unit["note"] = review["notes"][uid]
        if uid in review.get("abilityDetails", {}):
            unit["abilityDetails"] = review["abilityDetails"][uid]
        for old, new in review.get("textReplacements", {}).get(uid, []):
            if old not in unit.get("abilityDetails", ""):
                raise ValueError(f"Release text correction no longer matches {uid}: {old}")
            unit["abilityDetails"] = unit["abilityDetails"].replace(old, new)
    selected = resolve_sources(data, map_audit=mapped, text_corrections={})

    # Numeric metadata is regenerated from this release's native fields; never
    # carry stacking identities or selected numeric values across map hashes.
    empty = {"version": version, "rules": [], "mapSha256": mapped["sha256"]}
    tmo = {"version": version, "title": version, "url": refs["sources"]["tmo"]["url"],
           "htmlSha256": refs["sources"]["tmo"]["sha256"], "groups": [], "guideStatus": "Audit-only, unversioned source; no numeric replacements."}
    enrich_team_data(data, mapped, selected, tmo, armor=empty, support=empty)
    armor = extract_armor_snapshot(snapshot, ROOT / f"scripts/data/armor-stacking-{version}.json", data, mapped)
    support = extract_support_snapshot(snapshot, ROOT / f"scripts/data/support-numeric-{version}.json", data, mapped)
    enrich_team_data(data, mapped, selected, tmo, armor=armor, support=support)
    # Record actual TMO identity/title; the empty selection adapter is never
    # presented as proof that this personal page declares a game version.
    actual_tmo = read(f"scripts/data/tmo-{version}.json")
    selected["tmoSnapshot"].update(title=actual_tmo["title"], version=None, numericSelections=0)
    selected["tmoReview"] = review_tmo(data, mapped, actual_tmo)
    selected["releaseReview"] = {k: review[k] for k in ("mapSha256", "effects", "conflicts", "patchReview")}
    profiles = read(f"scripts/data/damage-profiles-{version}.json")
    damage = enrich_damage_profiles(data, mapped, profiles)
    from community_roles import apply_community_roles
    community_audit = apply_community_roles(data, mapped, profiles, read(f"scripts/data/community-roles-{version}.json"))
    selected["communityRoles"] = {"sources": community_audit["sources"],
                                  "selectionCount": len(community_audit["selections"])}
    audit_doc = {"sources": refs["sources"], "version": version, "mapSha256": mapped["sha256"], "units": audit}
    for path, value in [(f"public/data/{version}.json", data),
                        (f"docs/capability-audit-{version}.json", audit_doc),
                        (f"docs/capability-map-audit-{version}.json", mapped),
                        (f"docs/capability-map-skills-{version}.json", skills),
                        (f"docs/capability-source-audit-{version}.json", selected),
                        (f"docs/community-role-audit-{version}.json", community_audit),
                        (f"docs/damage-profile-audit-{version}.json", damage)]:
        write(path, value)
    print(f"Built {version}: {len(data['units'])} units; {len(armor['rules'])} armor and {len(support['rules'])} numeric support records")
    return data


def build_2334():
    """Build the current catalog from the last reviewed baseline and 2.334 notes."""
    data = read("scripts/data/base-2.333.json")
    if data.get("version") != "2.333":
        raise ValueError("2.334 baseline must be the reviewed 2.333 catalog")
    units = {unit["id"]: unit for unit in data["units"]}

    def replace_detail(uid, old, new, count=1):
        details = units[uid].get("abilityDetails", "")
        if details.count(old) != count:
            raise ValueError(f"Expected {count} matching detail(s) for {uid}")
        units[uid]["abilityDetails"] = details.replace(old, new)

    data["version"] = "2.334"

    replace_detail("utility_iceberg", "◎Cast Time : 5 seconds",
                   "◎Confirmation Prompt : Confirm before use\n◎Cast Time : None\n◎Cooldown : 1 second")
    units["utility_foxy"]["abilityDetails"] = (
        "Davy Back Fight: Confirmation prompt; no cast time; 1 second cooldown.\n\n" +
        units["utility_foxy"]["abilityDetails"])
    yujiro = units["mystic_yujiro"]
    start = yujiro["abilityDetails"].find("I'll kill you:")
    if start < 0:
        raise ValueError("Yujiro Back Demon detail was not found")
    details = yujiro["abilityDetails"]
    section = details[start:]
    cast_line = "◎Cast Time : 1 second"
    if section.count(cast_line) != 11:
        raise ValueError("Unexpected Yujiro Back Demon cast-time entries")
    section = section.replace(cast_line, "◎Cast Time : None\n◎Cooldown : 1 second")
    yujiro["abilityDetails"] = (
        details[:start] + "Back Demon (Baemyeongwi): Confirmation prompt before use.\n\n" + section)
    units["legendary_brulee"]["abilityDetails"] = (
        "Mirror Mirror Copy: Confirmation prompt; no cast time; 1 second cooldown.\n\n" +
        units["legendary_brulee"]["abilityDetails"])

    replace_detail("transcendence_luffy",
                   "Gum-Gum Fruit :: Hawk Gatling (level 2): Wraps in Armament Haki to deliver a barrage of punches with even greater destructive power\n\n◎Activation Condition : 2.5% chance on attack",
                   "Gum-Gum Fruit :: Hawk Gatling (level 2): Wraps in Armament Haki to deliver a barrage of punches with even greater destructive power\n\n◎Activation Condition : 3% chance on attack")

    law = units["transcendence_law"]
    replace_detail("transcendence_law",
                   "◎Basic Effect : Increases your Attack by 30,000 + Increases the Attack of all allied units in the room by 20% for 9 seconds",
                   "◎Basic Effect : Increases the Attack of allied units in the room by 55% for 5 seconds")
    details = law["abilityDetails"]
    room_end = details.find("Surgery Surgery Fruit :: R-Room")
    if room_end < 0:
        raise ValueError("Law R-Room detail was not found")
    room, r_room = details[:room_end], details[room_end:]
    if "Room duration 5 seconds" not in r_room:
        raise ValueError("Law R-Room duration was not found")
    details = room + r_room.replace("Room duration 5 seconds", "Room duration 6 seconds", 1)
    details = details.replace("cut\n◎Activation Condition : HP 250 (Recovers 50 when Room is activated)",
                              "Amputate\n◎Activation Condition : When Room ends")
    if "◎Activation Condition : HP 250 (Recovers 50 when Room is activated)" in details:
        raise ValueError("Law Amputate still uses its obsolete HP trigger")
    details += ("\n\nAmputate :: R (Trait Enhancement)\n"
                "◎Activation Condition : When Room ends\n"
                "◎Damage : 2,500,000 + 2.5% of the target's current HP Magic Damage")
    law["abilityDetails"] = details
    caps = law.get("capabilities", [])
    for capability in caps:
        if capability["category"] == "damageb":
            capability.update(detail="55% attack buff to allies · 5 s", source="changelog",
                              numeric={"value": 55, "unit": "%", "target": "allies",
                                       "activation": "skill", "duration": 5, "stacking": "unknown"})
    law["capabilities"] = [c for c in caps if c["category"] != "hp-skill"]

    for uid, note in {
        "eternal_uta": "Note Soldiers no longer move on their own.",
        "transcendence_sabo": "Bond Fire Fist no longer shows the Nika effect.",
        "transcendence_bonney": "Piercing Time no longer affects Story targets.",
        "transcendence_yamato": "Utility Board penalty: -10.",
    }.items():
        old = units[uid].get("note", "")
        units[uid]["note"] = (old + " " + note).strip()

    write("public/data/2.334.json", data)
    print(f"Built 2.334: {len(data['units'])} units")
    return data


def review_tmo(data, mapped, snapshot):
    """Compare raw identities and explicit numbers without importing stale values."""
    from team_metadata import TMO_FIELDS
    import math
    identities = {}
    for uid, record in mapped["units"].items():
        for obj in record["objects"]:
            identities.setdefault(obj["rawId"], set()).add(uid)
    by_id = {u["id"]: u for u in data["units"]}
    result = []
    for group in snapshot["groups"]:
        for entry in group["units"]:
            ids = set().union(*(identities.get(code[::-1], set()) for code in entry.get("codes", [])))
            if len(ids) != 1:
                continue
            uid = next(iter(ids))
            for key, (category, sign, *_rest) in TMO_FIELDS.items():
                value = entry.get("abilities", {}).get(key)
                if type(value) not in (int, float) or not math.isfinite(value) or value <= 0:
                    continue
                effects = [c for c in by_id[uid].get("capabilities", []) if c["category"] == category]
                agrees = any(c.get("numeric", {}).get("value") == sign * value for c in effects)
                result.append({"unitId": uid, "tmoUnitId": entry["id"], "field": key, "value": value,
                               "status": "agrees with selected value" if agrees else "not imported; unmatched value/context"})
    return result
