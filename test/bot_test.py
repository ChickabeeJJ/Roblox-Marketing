import datetime as dt, json, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bot"))
import edit, run

ideas, live = run.load("bot/ideas.json"), run.load("bot/config.json")
cfg = {**live, "mode": "draft", "made_for_kids": None, "tiktok_consent": False}   # the tests must not depend on what the owner switched on


class Bot(unittest.TestCase):
    def test_names(self):
        self.assertEqual(run.parse_name("x/larp.mp4"), ("larp", None))
        self.assertEqual(run.parse_name("larp-2@10.8.MP4"), ("larp", 10.8))
        self.assertEqual(run.parse_name("my clip.mp4"), (None, None))

    def test_slots_never_repeat(self):
        now, taken = dt.datetime(2026, 12, 26, 4, 0, tzinfo=dt.timezone.utc), set()   # 12:00 in Singapore: 12:07 is too soon
        for _ in range(3): taken.add(run.next_slot(cfg, taken, now))
        self.assertEqual(sorted(taken), ["2026-12-26T11:11:00Z", "2026-12-27T04:07:00Z", "2026-12-27T11:11:00Z"])

    def test_draft_cannot_go_out(self):
        b = run.post_body(ideas["larp"], "https://x/v.mp4", "k", cfg, None)
        self.assertTrue(b["isDraft"]); self.assertNotIn("scheduledFor", b); self.assertNotIn("publishNow", b)
        self.assertNotIn("expressConsentGiven", b["platforms"][0]["platformOptions"])

    def test_auto_needs_owner(self):
        self.assertEqual(len(run.missing({**cfg, "mode": "auto"})), 2)
        self.assertEqual(run.missing({**cfg, "made_for_kids": False, "tiktok_consent": True}), [])

    def test_inbox_goes_to_tiktok_only_and_stays_private(self):
        b = run.inbox_body(ideas["larp"], "u", "k", cfg); self.assertEqual([p["platform"] for p in b["platforms"]], ["tiktok"]); self.assertIs(b["platforms"][0]["platformOptions"]["draft"], True)
        self.assertEqual(len(run.missing({**cfg, "mode": "inbox"})), 1)

    def test_live_settings_are_complete(self): self.assertEqual(run.missing(live), [])

    def test_every_post_names_the_game(self):
        for p in run.post_body(ideas["larp"], "u", "k", cfg, None)["platforms"]:
            self.assertIn("Game name: Element rag", p["customContent"]); self.assertIn("#elementrag", p["customContent"])

    def test_every_idea_draws_inside_the_safe_area(self):
        for name, idea in ideas.items():
            self.assertLessEqual(len(run.post_body(idea, "u", "k", cfg, None)["platforms"][1]["platformOptions"]["title"]), 100)
            for im, a, b in edit.layers(idea, 12, 9):
                x0, y0, x1, y1 = im.getbbox()
                self.assertLess(a, b, name)
                if x1 - x0 < edit.W:   # not a full-width bar
                    self.assertTrue(x0 >= 30 and x1 <= edit.W - 30 and y0 >= 90 and y1 <= edit.H * .8, (name, im.getbbox()))


if __name__ == "__main__": unittest.main()
