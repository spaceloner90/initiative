"""Unit tests for the structured compendium converters (compatible with unittest & pytest)."""

import unittest

from tools.converters.cli import PACK_FORMAT, SCHEMA_VERSION, wrap_pack
from tools.converters.dnd5e import convert_dnd5e_monster
from tools.converters.images import _candidate_wiki_titles, apply_images
from tools.converters.models import clean_html_to_text, parse_challenge
from tools.converters.pf2e import convert_pf2e_monster
from tools.converters.spells5e import normalize_spell_slug, parse_5e_spellcasting_trait


class ConverterTests(unittest.TestCase):
    def test_parse_challenge_handles_fractions_and_negatives(self) -> None:
        self.assertEqual(parse_challenge("1/4"), {"label": "1/4", "numeric": 0.25})
        self.assertEqual(parse_challenge("1/8"), {"label": "1/8", "numeric": 0.125})
        self.assertEqual(parse_challenge("CR 10"), {"label": "10", "numeric": 10.0})
        self.assertEqual(parse_challenge("-1"), {"label": "-1", "numeric": -1.0})
        self.assertEqual(parse_challenge("0"), {"label": "0", "numeric": 0.0})
        # Malicious input must never execute or crash
        self.assertEqual(
            parse_challenge("__import__('os').system('echo hi')")["numeric"], 0.0
        )

    def test_clean_html_to_text_strips_foundry_tags_and_html(self) -> None:
        raw = (
            "<p>Target becomes @UUID[Compendium.pf2e.conditionitems.Item.Slowed]{Slowed 1} "
            "on a @Check[type:fortitude|dc:24] or @Check[reflex|dc:33|basic|options:area-effect] "
            "and takes @Damage[(3d12+7)[bludgeoning]|options:area-damage]. "
            "Recharges in [[/gmr 1d4 #Recharge]]{1d4 rounds}.</p>"
        )
        cleaned = clean_html_to_text(raw)
        self.assertIn("Slowed 1", cleaned)
        self.assertIn("DC 24 Fortitude save", cleaned)
        self.assertIn("DC 33 basic Reflex save", cleaned)
        self.assertIn("(3d12+7) bludgeoning damage", cleaned)
        self.assertIn("1d4 rounds", cleaned)
        self.assertNotIn("options:area-damage", cleaned)
        self.assertNotIn("[[/gmr", cleaned)
        self.assertNotIn("<p>", cleaned)
        self.assertNotIn("@UUID", cleaned)

    def test_convert_dnd5e_monster(self) -> None:
        sample = {
            "name": "Goblin",
            "size": "Small",
            "type": "humanoid",
            "subtype": "goblinoid",
            "alignment": "neutral evil",
            "armor_class": 15,
            "hit_points": 7,
            "hit_dice": "2d6",
            "speed": "30 ft.",
            "strength": 8,
            "dexterity": 14,
            "constitution": 10,
            "intelligence": 10,
            "wisdom": 8,
            "charisma": 8,
            "stealth": 6,
            "challenge_rating": "1/4",
            "special_abilities": [{"name": "Nimble Escape", "desc": "Disengage or Hide."}],
            "actions": [{"name": "Scimitar", "desc": "+4 to hit, 1d6 + 2 slashing."}],
        }
        out = convert_dnd5e_monster(sample)
        self.assertIsNotNone(out)
        assert out is not None
        self.assertEqual(out["id"], "dnd5e:goblin")
        self.assertEqual(out["hp"], 7)
        self.assertEqual(out["ac"], 15)
        self.assertEqual(out["initiativeBonus"], 2)
        self.assertEqual(out["challenge"], {"label": "1/4", "numeric": 0.25})
        self.assertEqual(out["statBlock"]["xp"], 50)
        self.assertEqual(out["statBlock"]["proficiencyBonus"], 2)
        self.assertEqual(out["statBlock"]["skills"], {"Stealth": 6})

    def test_convert_pf2e_monster(self) -> None:
        sample = {
            "name": "Goblin Warrior",
            "type": "npc",
            "system": {
                "abilities": {
                    "str": {"mod": 0}, "dex": {"mod": 3}, "con": {"mod": 1},
                    "int": {"mod": 0}, "wis": {"mod": -1}, "cha": {"mod": 1},
                },
                "attributes": {
                    "ac": {"value": 16, "details": ""},
                    "hp": {"value": 6, "max": 6, "details": ""},
                    "speed": {"value": 25, "otherSpeeds": []},
                },
                "details": {"level": {"value": -1}, "languages": {"value": ["goblin"]}},
                "perception": {"mod": 2, "senses": [{"type": "darkvision"}]},
                "saves": {"fortitude": {"value": 5}, "reflex": {"value": 7}, "will": {"value": 3}},
                "skills": {"stealth": {"base": 6}},
                "traits": {"size": {"value": "sm"}, "rarity": "common", "value": ["goblin", "humanoid"]},
            },
            "items": [
                {
                    "name": "Dogslicer",
                    "type": "melee",
                    "system": {
                        "bonus": {"value": 8},
                        "damageRolls": {"a": {"damage": "1d6", "damageType": "slashing"}},
                        "traits": {"value": ["agile", "finesse"]},
                    },
                }
            ],
        }
        out = convert_pf2e_monster(sample)
        self.assertIsNotNone(out)
        assert out is not None
        self.assertEqual(out["id"], "pf2e:goblin-warrior")
        self.assertEqual(out["hp"], 6)
        self.assertEqual(out["ac"], 16)
        self.assertEqual(out["initiativeBonus"], 2)
        self.assertEqual(out["challenge"], {"label": "-1", "numeric": -1.0})
        self.assertEqual(out["statBlock"]["strikes"][0]["bonus"], 8)
        self.assertEqual(out["statBlock"]["strikes"][0]["damage"], ["1d6 slashing"])

    def test_wrap_pack_includes_version_and_metadata(self) -> None:
        packed = wrap_pack("dnd_5e", "D&D 5e SRD", "dnd5e", [{"name": "Goblin"}])
        self.assertEqual(packed["format"], PACK_FORMAT)
        self.assertEqual(packed["schemaVersion"], SCHEMA_VERSION)
        self.assertEqual(packed["packId"], "dnd_5e")
        self.assertEqual(packed["count"], 1)
        self.assertIn("generatedAt", packed)
        self.assertEqual(len(packed["entries"]), 1)

    def test_image_candidates_and_enrichment(self) -> None:
        cands = _candidate_wiki_titles("Adamantine Dragon (Adult, Spellcaster)")
        self.assertIn("Adamantine Dragon", cands)
        entries = [{"name": "Aboleth"}, {"name": "Goblin Warrior"}]
        hits = apply_images(
            entries,
            {"goblin warrior": "https://pathfinderwiki.com/goblin.webp"},
            fallback_map={"aboleth": "https://www.dnd5eapi.co/api/images/monsters/aboleth.png"},
        )
        self.assertEqual(hits, 2)
        self.assertEqual(
            entries[0]["imageUrl"],
            "https://www.dnd5eapi.co/api/images/monsters/aboleth.png",
        )
        self.assertEqual(entries[1]["imageUrl"], "https://pathfinderwiki.com/goblin.webp")

    def test_5e_spellcasting_parser_and_aliases(self) -> None:
        self.assertEqual(normalize_spell_slug("Melf's acid arrow"), "acid-arrow")
        self.assertEqual(normalize_spell_slug("mage armor*"), "mage-armor")
        self.assertEqual(normalize_spell_slug("dimension door (self only)"), "dimension-door")

        raw_desc = (
            "The mage is a 9th-level spellcaster.\n\n"
            "• Cantrips (at will): fire bolt, light\n"
            "• 1st level (4 slots): mage armor*, magic missile\n"
            "At will: thunderwave 3/day each: create food and water (can create wine)\n"
            "* Cast before combat."
        )
        parsed = parse_5e_spellcasting_trait("Spellcasting", raw_desc)
        self.assertIsNotNone(parsed)
        assert parsed is not None
        self.assertEqual(len(parsed["groups"]), 4)
        self.assertEqual(parsed["groups"][1]["spells"][0]["slug"], "mage-armor")
        self.assertEqual(parsed["groups"][3]["spells"][0]["slug"], "create-food-and-water")
        self.assertEqual(parsed["footer"], "* Cast before combat.")


if __name__ == "__main__":
    unittest.main()
