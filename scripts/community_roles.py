"""Match explicit fan labels to reviewed map identities, without combat inference."""
from copy import deepcopy
import math
import re


def positive(value):
    return value is True or (type(value) in (int, float) and math.isfinite(value) and value > 0) or value == "true"


def apply_community_roles(data, mapped, profiles, snapshot):
    if snapshot["version"] != data["version"] or snapshot["mapSha256"] != mapped["sha256"]:
        raise ValueError("Community labels require the reviewed release and map identities")
    identities = {}
    for uid, record in mapped["units"].items():
        for obj in record["objects"]:
            identities.setdefault(obj["rawId"], set()).add(uid)
    units = {u["id"]: u for u in data["units"]}
    for unit in data["units"]:
        unit.pop("communityRoles", None)
    sources = snapshot.get("sources") or {role: {k: snapshot[k] for k in ("url", "title", "htmlSha256", "sourceVersion")}
                                          for role in ("story", "burgess")}
    audit = {"version": data["version"], "mapSha256": mapped["sha256"],
             "sources": deepcopy(sources),
             "policy": "Explicit positive markers only; conditional labels remain searchable. No performance ranking or numeric stat is imported.",
             "selections": [], "unmatched": [], "conflicts": []}
    for entry in snapshot["entries"]:
        name = entry["name"]
        permitted = entry.get("roles", ["story", "burgess"])
        claims = []
        if "story" in permitted and "🚩" in name:
            claims.append("story")
        if "burgess" in permitted and ("🏋" in name or positive(entry.get("burgessKiller"))):
            claims.append("burgess")
        if "burgess" in permitted and "🏋" in name and entry.get("burgessKiller") in (False, "false"):
            audit["conflicts"].append({"entryId": entry["id"], "name": name,
                "reason": "Positive Burgess badge conflicts with an explicit negative flag; retain the positive community claim with provenance."})
        if not claims:
            continue
        code_aliases = snapshot.get("rawCodeAliases", {}).get(entry["id"], {})
        raw_ids = [code_aliases.get(code[::-1], code[::-1]) for code in entry["codes"]]
        matches = set().union(*(identities.get(raw_id, set()) for raw_id in raw_ids))
        alias = snapshot.get("identityAliases", {}).get(entry["id"])
        if len(matches) > 1 and alias in matches:
            matches = {alias}
        if len(matches) != 1:
            audit["unmatched"].append({"entryId": entry["id"], "name": name, "rawUnitIds": raw_ids,
                "reason": "Ambiguous identity" if matches else "No reviewed playable unit identity"})
            continue
        uid = next(iter(matches))
        record = mapped["units"][uid]
        base_ids = set(profiles["units"][uid]["baseUnitIds"])
        known_ids = {obj["rawId"] for obj in record["objects"]}
        matched_ids = set(raw_ids) & known_ids
        for role in claims:
            conditions = []
            if entry.get("condition"):
                conditions.append(entry["condition"])
            marker = "🚩" if role == "story" else "🏋"
            if re.search(r"\([^)]*" + marker, name):
                conditions.append("Conditional; requirement unspecified")
            if role == "burgess" and "🏋" in name and entry.get("burgessKiller") in (False, "false"):
                conditions.append("Reference markers disagree")
            if matched_ids and base_ids and not matched_ids & base_ids:
                if uid == "hidden_carrot" and matched_ids == {"h07J"}:
                    conditions.append("Throne form")
                elif uid == "limited_marco" and matched_ids == {"h09Q"}:
                    conditions.append("Phoenix form")
                else:
                    labels = [obj.get("properName") or obj.get("name") or obj["rawId"]
                              for obj in record["objects"] if obj["rawId"] in matched_ids]
                    conditions.append("Reference form: " + " / ".join(labels))
            if "✚4" in name or re.search(r"(?:only|requires?)\s+(?:upgrade\s*4|4\s*(?:point|attribute))", entry.get("description", ""), re.I):
                conditions.append("Reference setup: 4-point trait enhancement")
            label = {"role": role}
            if conditions:
                label["condition"] = "; ".join(dict.fromkeys(conditions))
            labels = units[uid].setdefault("communityRoles", [])
            if label not in labels:
                labels.append(label)
            audit["selections"].append({"unitId": uid, "entryId": entry["id"], "name": name,
                "rawUnitIds": sorted(matched_ids), "sourceCodes": entry["codes"],
                "label": deepcopy(label), "source": sources[role]["url"],
                "basis": "Story flag" if role == "story" else "Burgess badge and/or explicit positive Burgess Killer flag"})
    for unit in data["units"]:
        if "communityRoles" in unit:
            unit["communityRoles"].sort(key=lambda c: (c["role"], c.get("condition", "")))
    return audit
