import datetime as dt, json, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bot"))
import edit, run

ideas, live = run.load("bot/ideas.json"), run.load("bot/config.json")
cfg = {**live, "mode": "draft", "made_for_kids": None, "tiktok_consent": False, "slots": {"youtube": ["12:05", "18:05", "21:05"], "tiktok": ["12:05", "19:05"]}}   # the tests must not depend on what the owner switched on


class Bot(unittest.TestCase):
    def test_names(self):
        self.assertEqual(run.parse_name("x/larp.mp4"), ("larp", None))
        self.assertEqual(run.parse_name("larp-2@10.8.MP4"), ("larp", 10.8))
        self.assertEqual(run.parse_name("my clip.mp4"), (None, None))

    def test_slots_never_repeat(self):
        now, used = dt.datetime(2026, 12, 26, 4, 0, tzinfo=dt.timezone.utc), {"youtube": [], "tiktok": []}   # 12:00 in Singapore: 12:05 is too soon
        got = []
        for _ in range(3): got.append(run.free_slot(cfg, "youtube", used, now, 48)); used["youtube"].append(run.moment(got[-1]))
        self.assertEqual(got, ["2026-12-26T10:05:00Z", "2026-12-26T13:05:00Z", "2026-12-27T04:05:00Z"])

    def test_planned_by_hand_wins(self):
        now = dt.datetime(2026, 12, 26, 1, 0, tzinfo=dt.timezone.utc)   # 09:00 in Singapore
        hand = [run.moment("2026-12-26T04:30:00Z"), run.moment("2026-12-26T09:00:00Z")]   # 12:30 and 17:00
        self.assertEqual(run.free_slot(cfg, "youtube", {"youtube": hand}, now, 24), "2026-12-26T13:05:00Z")
        full = hand + [run.moment("2026-12-26T07:00:00Z")]   # three on that day: enough, wherever they are
        self.assertIsNone(run.free_slot(cfg, "youtube", {"youtube": full}, now, 13))
        self.assertIsNone(run.free_slot(cfg, "tiktok", {"tiktok": []}, now, 2))   # too far away: leave it open for a better video

    def test_each_platform_has_its_own_time(self):
        b = run.post_body(ideas["larp"], "u", "k", {**cfg, "made_for_kids": False}, {"youtube": "2026-12-26T10:05:00Z"})
        self.assertEqual([(p["platform"], p["scheduledFor"]) for p in b["platforms"]], [("youtube", "2026-12-26T10:05:00Z")])
        self.assertNotIn("isDraft", b); self.assertNotIn("publishNow", b)

    def test_calendar_reads_every_page(self):
        pages = [{"data": [{"status": "scheduled", "scheduledFor": "2026-12-26T04:05:00Z", "platforms": [{"platform": "youtube"}, {"platform": "tiktok", "scheduledFor": "2026-12-26T11:05:00Z"}]}], "pagination": {"hasMore": True, "nextCursor": "a b"}},
                 {"data": [{"status": "draft", "scheduledFor": "2026-12-26T04:05:00Z", "platforms": [{"platform": "youtube"}]}], "pagination": {"hasMore": False}}]
        asked, old = [], run.call
        run.call = lambda m, p: (asked.append(p), pages[len(asked) - 1])[1]
        try: used = run.agenda(cfg, {"x": {"scheduledFor": None}, "y": {"scheduledFor": {"youtube": "2026-12-25T04:05:00Z"}}})
        finally: run.call = old
        self.assertEqual(len(asked), 2); self.assertEqual([len(used["youtube"]), len(used["tiktok"])], [2, 1])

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
