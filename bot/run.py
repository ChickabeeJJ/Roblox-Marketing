"""Finds new clips in bot/clips, edits them, and hands them to Zernio for TikTok and YouTube.

    python bot/run.py            edit and send
    python bot/run.py --dry-run  edit only, videos land in bot/out
    python bot/run.py --due      says true when a posting time is free soon
    python bot/run.py --made     send the skits that studio/make.mjs just filmed into bot/out

File name = idea name: larp.mp4, larp-2.mp4 (second clip), larp@10.8.mp4 (joke lands at 10.8 s).
Put your own on-screen line in a text file next to it (larp-2.txt) to replace the default one.
"""
import datetime as dt, glob, hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, uuid
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
API = "https://api.zernio.com/v2"
STATE = os.path.join(HERE, "state.json")
load = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


def parse_name(path):
    m = re.fullmatch(r"([a-z]+)(?:-\w+)?(?:@(\d+(?:\.\d+)?))?\.(?:mp4|mov|webm)", os.path.basename(path).lower())
    return (m[1], float(m[2]) if m[2] else None) if m else (None, None)


def moment(text): return dt.datetime.fromisoformat(text.replace("Z", "+00:00"))


def agenda(cfg, state):
    """Every time that is already used, per platform: the bot's own posts and everything planned by hand in Zernio.
    If Zernio does not answer this raises, and then nothing is posted: better no video than two at once."""
    used = {p: [] for p in cfg["slots"]}
    for v in state.values():
        w = v.get("scheduledFor")
        for p, t in (w if isinstance(w, dict) else {k: w for k in used} if w else {}).items():
            if t and p in used: used[p].append(moment(t))
    cursor = ""
    for _ in range(5):
        r = call("GET", "/posts?sort=scheduled-desc&limit=50" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else ""))
        for post in r["data"]:
            if post.get("status") in ("draft", "failed", "cancelled"): continue
            for leg in post.get("platforms") or []:
                t = leg.get("scheduledFor") or post.get("scheduledFor")
                if t and leg.get("platform") in used: used[leg["platform"]].append(moment(t))
        page = r.get("pagination") or {}; cursor = page.get("nextCursor")
        if not page.get("hasMore") or not cursor: break
    return used


def free_slot(cfg, platform, used, now, ahead):
    """The next posting time of this platform that nobody has taken, or None. ahead = hours to look into the future."""
    tz = ZoneInfo(cfg["timezone"]); times = cfg["slots"][platform]; day = now.astimezone(tz).date()
    for d in range(int(ahead // 24) + 2):
        for t in sorted(times):
            s = dt.datetime.combine(day + dt.timedelta(days=d), dt.time(*map(int, t.split(":"))), tz)
            if not now + dt.timedelta(minutes=20) < s <= now + dt.timedelta(hours=ahead): continue
            same_day = {u for u in used[platform] if u.astimezone(tz).date() == s.date()}
            if len(same_day) >= len(times) or any(abs(u - s) < dt.timedelta(minutes=75) for u in same_day): continue
            return s.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return None


def free_slots(cfg, used, now, ahead): return {p: t for p in cfg["slots"] if (t := free_slot(cfg, p, used, now, ahead))}


def missing(cfg):
    """What only the account owner can answer before anything may go public."""
    out = []
    if cfg["mode"] != "inbox" and "youtube" in cfg["slots"] and cfg["made_for_kids"] is None: out.append('"made_for_kids": true or false (YouTube requires the owner to answer)')
    if not cfg["tiktok_consent"]: out.append('"tiktok_consent": true (TikTok requires your OK to post for you)')
    return out


def post_body(idea, url, key, cfg, when):
    tags = " ".join("#" + t for t in idea["tags"])
    text = f"{idea['caption']}\nGame name: Element rag\n{tags}"
    title = f"{idea['caption']} | Element Rag #roblox #shorts"
    tiktok = {"privacyLevel": "PUBLIC_TO_EVERYONE", "allowComment": True, "allowDuet": True, "allowStitch": True, "commercialContentType": "brand_organic"}
    if cfg["tiktok_consent"]: tiktok.update(contentPreviewConfirmed=True, expressConsentGiven=True)
    youtube = {"title": title[:100], "visibility": "public", "categoryId": "20"}
    if cfg["made_for_kids"] is not None: youtube["madeForKids"] = cfg["made_for_kids"]
    link = f"\n\nPlay: {cfg['game_link']}" if cfg["game_link"] else ""
    legs = [
        {"platform": "tiktok", "accountId": cfg["accounts"]["tiktok"], "customContent": text, "platformOptions": tiktok},
        {"platform": "youtube", "accountId": cfg["accounts"]["youtube"], "customContent": text + link, "platformOptions": youtube},
    ]
    if when: legs = [{**leg, "scheduledFor": when[leg["platform"]]} for leg in legs if when.get(leg["platform"])]   # every platform has its own time
    return {
        "content": text, "externalId": f"element-rag:{key}",
        "mediaItems": [{"type": "video", "url": url}],
        "platforms": legs,
        **({} if when else {"isDraft": True}),   # no time at all in draft mode, so it cannot go out
    }


def inbox_body(idea, url, key, cfg):
    """TikTok inbox: nothing goes public. The owner opens it in the TikTok app, adds the song and posts it."""
    return {
        "content": f"{idea['caption']}\nGame name: Element rag", "externalId": f"element-rag:{key}", "publishNow": True,
        "mediaItems": [{"type": "video", "url": url}],
        "platforms": [{"platform": "tiktok", "accountId": cfg["accounts"]["tiktok"], "platformOptions": {"draft": True, "contentPreviewConfirmed": True, "expressConsentGiven": True}}],
    }


def card(name, idea):
    """The song and the text to paste, shown on the GitHub run page."""
    s = idea.get("song"); song = f"Song to add: {s['title']} by {s['artist']}\n\n" if s else ""
    out = f"### {name}\n\n{song}```\n{idea['caption']}\nGame name: Element rag\n{' '.join('#' + t for t in idea['tags'])}\n```\n"
    page = os.environ.get("GITHUB_STEP_SUMMARY")
    if page:
        with open(page, "a", encoding="utf-8") as f: f.write(out)
    return out


def call(method, path, body=None, idem=None):
    h = {"Authorization": f"Bearer {os.environ['ZERNIO_API_KEY'].strip()}", "Content-Type": "application/json", "User-Agent": "element-rag-bot/1.0"}
    if method == "POST": h["Idempotency-Key"] = idem or str(uuid.uuid4())     # Zernio refuses uploads and posts without one
    r = urllib.request.Request(API + path, json.dumps(body).encode() if body is not None else (b"" if method == "POST" else None), h, method=method)
    try:
        with urllib.request.urlopen(r, timeout=120) as res: return json.loads(res.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Zernio said {e.code}: {e.read().decode(errors='replace')[:400]}") from None


def upload(path):
    up = call("POST", "/media/uploads", {"filename": os.path.basename(path), "contentType": "video/mp4"})
    with open(path, "rb") as f:
        r = urllib.request.Request(up["uploadUrl"], f.read(), {"Content-Type": "video/mp4"}, method="PUT")
    urllib.request.urlopen(r, timeout=600).close()
    return call("POST", f"/media/uploads/{up['id']}/complete").get("url") or up["url"]


def landed(post, tries=30, pause=10):
    """Zernio says yes before TikTok does, so wait for TikTok's own answer."""
    for _ in range(tries):
        job = call("GET", f"/jobs/job_post_{post}")
        if job.get("status") == "succeeded": return
        if job.get("status") == "failed": raise RuntimeError("TikTok did not take it: " + "; ".join(str(e.get("message") if isinstance(e, dict) else e) for e in job.get("errors") or ["no reason given"]))
        time.sleep(pause)
    print("TikTok is still working on it. Look in the TikTok inbox later.")


def send(name, idea, path, key, cfg, state, when):
    url = upload(path); r = call("POST", "/posts", inbox_body(idea, url, key, cfg) if cfg["mode"] == "inbox" else post_body(idea, url, key, cfg, when), idem=f"element-rag-{key}")
    state[key] = {"clip": name, "post": r.get("id"), "status": r.get("status"), "scheduledFor": when}
    with open(STATE, "w", encoding="utf-8") as f: json.dump(state, f, indent=2)     # saved after every post, so nothing is ever sent twice
    if cfg["mode"] == "inbox": landed(r.get("id"))
    print(f"{'Scheduled: ' + ', '.join(f'{p} {t}' for p, t in when.items()) if when else 'Sent to your TikTok inbox' if cfg['mode'] == 'inbox' else 'Saved as a draft in Zernio'}: {name}")


def ready(cfg, dry):
    """Checks the settings. Returns True when nothing may be sent."""
    if cfg["mode"] not in ("draft", "inbox", "auto", "off"): sys.exit('config.json: "mode" must be draft, inbox, auto or off')
    if cfg["mode"] in ("auto", "inbox") and not dry and missing(cfg):
        sys.exit("This mode needs these in bot/config.json first:\n- " + "\n- ".join(missing(cfg)))
    if cfg["mode"] == "off": print("The bot is off: nothing is sent."); return True
    if not dry and not os.environ.get("ZERNIO_API_KEY", "").strip(): print("No ZERNIO_API_KEY secret yet: nothing is sent, the video is on the run page."); return True
    return dry


def made(dry):
    """Sends the new skits. In auto mode they fill the next free posting times; otherwise they wait as drafts."""
    cfg, state, failed = load(f"{HERE}/config.json"), load(STATE, {}), 0; dry = ready(cfg, dry)
    for note in sorted(glob.glob(f"{HERE}/out/*-*.json")):
        path = note[:-5] + ".mp4"; name = os.path.basename(path); key = hashlib.sha256(open(path, "rb").read()).hexdigest()[:16]
        if key not in state: card(name, load(note))
        if key in state or dry: continue
        try:
            when = None
            if cfg["mode"] == "auto":
                when = free_slots(cfg, agenda(cfg, state), dt.datetime.now(dt.timezone.utc), cfg["fill_hours_ahead"])
                if not when: print(f"No free posting time in the next hours, {name} stays on the run page."); continue
            send(name, load(note), path, key, cfg, state, when)
        except Exception as e: print(f"FAILED {name}: {e}"); failed += 1
    if failed: sys.exit(1)


def main(dry):
    from edit import render
    cfg, ideas, state = load(f"{HERE}/config.json"), load(f"{HERE}/ideas.json"), load(STATE, {})
    if cfg["mode"] == "off" and not dry: return print("The bot is off.")
    dry = ready(cfg, dry)
    os.makedirs(f"{HERE}/out", exist_ok=True); failed = 0
    for clip in sorted(f for f in glob.glob(f"{HERE}/clips/*") if f.lower().endswith((".mp4", ".mov", ".webm"))):
        name = os.path.basename(clip); key = hashlib.sha256(open(clip, "rb").read()).hexdigest()[:16]
        if key in state: continue
        which, twist = parse_name(clip)
        if which not in ideas:
            print(f"SKIPPED {name}: start the file name with one of {', '.join(ideas)}"); failed += 1; continue
        idea = dict(ideas[which]); own = os.path.splitext(clip)[0] + ".txt"
        if os.path.exists(own): idea["text"] = open(own, encoding="utf-8").read().strip()
        out = f"{HERE}/out/{os.path.splitext(name)[0]}.mp4"
        try:
            secs = render(idea, clip, out, twist)
            print(f"Edited {name} ({secs:.0f} s)")
            if dry: continue
            when = free_slots(cfg, agenda(cfg, state), dt.datetime.now(dt.timezone.utc), 24 * 14) if cfg["mode"] == "auto" else None
            if when == {}: print(f"No free posting time in two weeks, {name} stays on the run page."); continue
            send(name, idea, out, key, cfg, state, when)
        except (Exception, SystemExit) as e:
            print(f"FAILED {name}: {e}"); failed += 1; continue
    if failed: sys.exit(1)


def due():
    """Prints true when a new video is worth making now: auto mode with a free posting time soon, or any other mode."""
    cfg = load(f"{HERE}/config.json")
    if cfg["mode"] != "auto" or not os.environ.get("ZERNIO_API_KEY", "").strip(): return cfg["mode"] != "off"
    return bool(free_slots(cfg, agenda(cfg, load(STATE, {})), dt.datetime.now(dt.timezone.utc), cfg["fill_hours_ahead"]))


if __name__ == "__main__":
    if "--due" in sys.argv: print(str(due()).lower()); sys.exit()
    (made if "--made" in sys.argv else main)("--dry-run" in sys.argv)
