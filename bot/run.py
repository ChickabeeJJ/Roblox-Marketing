"""Finds new clips in bot/clips, edits them, and hands them to Zernio for TikTok and YouTube.

    python bot/run.py            edit and send
    python bot/run.py --dry-run  edit only, videos land in bot/out
    python bot/run.py --made     send the skits that studio/make.mjs just filmed into bot/out

File name = idea name: larp.mp4, larp-2.mp4 (second clip), larp@10.8.mp4 (joke lands at 10.8 s).
Put your own on-screen line in a text file next to it (larp-2.txt) to replace the default one.
"""
import datetime as dt, glob, hashlib, json, os, re, sys, time, urllib.error, urllib.request, uuid
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
API = "https://api.zernio.com/v2"
STATE = os.path.join(HERE, "state.json")
load = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


def parse_name(path):
    m = re.fullmatch(r"([a-z]+)(?:-\w+)?(?:@(\d+(?:\.\d+)?))?\.(?:mp4|mov|webm)", os.path.basename(path).lower())
    return (m[1], float(m[2]) if m[2] else None) if m else (None, None)


def next_slot(cfg, taken, now):
    tz = ZoneInfo(cfg["timezone"]); day = now.astimezone(tz).date()
    for d in range(400):
        for t in sorted(cfg["post_times"]):
            h, m = map(int, t.split(":"))
            s = dt.datetime.combine(day + dt.timedelta(days=d), dt.time(h, m), tz)
            iso = s.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            if s > now + dt.timedelta(minutes=30) and iso not in taken: return iso
    raise RuntimeError("No free posting time in the next year")


def missing(cfg):
    """What only the account owner can answer before anything may go public."""
    out = []
    if cfg["mode"] != "inbox" and cfg["made_for_kids"] is None: out.append('"made_for_kids": true or false (YouTube requires the owner to answer)')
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
    return {
        "content": text, "externalId": f"element-rag:{key}",
        "mediaItems": [{"type": "video", "url": url}],
        "platforms": [
            {"platform": "tiktok", "accountId": cfg["accounts"]["tiktok"], "customContent": text, "platformOptions": tiktok},
            {"platform": "youtube", "accountId": cfg["accounts"]["youtube"], "customContent": text + link, "platformOptions": youtube},
        ],
        **({"scheduledFor": when} if when else {"isDraft": True}),   # no time at all in draft mode, so it cannot go out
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
    print(f"{'Scheduled for ' + when if when else 'Sent to your TikTok inbox' if cfg['mode'] == 'inbox' else 'Saved as a draft in Zernio'}: {name}")


def ready(cfg, dry):
    """Checks the settings. Returns True when nothing may be sent."""
    if cfg["mode"] not in ("draft", "inbox", "auto", "off"): sys.exit('config.json: "mode" must be draft, inbox, auto or off')
    if cfg["mode"] in ("auto", "inbox") and not dry and missing(cfg):
        sys.exit("This mode needs these in bot/config.json first:\n- " + "\n- ".join(missing(cfg)))
    if cfg["mode"] == "off": print("The bot is off: nothing is sent."); return True
    if not dry and not os.environ.get("ZERNIO_API_KEY", "").strip(): print("No ZERNIO_API_KEY secret yet: nothing is sent, the video is on the run page."); return True
    return dry


def made(dry):
    """Sends the new skits. They go out about 15 minutes later in auto mode, and wait as drafts otherwise."""
    cfg, state, failed = load(f"{HERE}/config.json"), load(STATE, {}), 0; dry = ready(cfg, dry)
    for note in sorted(glob.glob(f"{HERE}/out/*-*.json")):
        path = note[:-5] + ".mp4"; name = os.path.basename(path); key = hashlib.sha256(open(path, "rb").read()).hexdigest()[:16]
        if key not in state: card(name, load(note))
        if key in state or dry: continue
        when = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=15)).strftime("%Y-%m-%dT%H:%M:%SZ") if cfg["mode"] == "auto" else None
        try: send(name, load(note), path, key, cfg, state, when)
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
            when = next_slot(cfg, {v.get("scheduledFor") for v in state.values()}, dt.datetime.now(dt.timezone.utc)) if cfg["mode"] == "auto" else None
            send(name, idea, out, key, cfg, state, when)
        except (Exception, SystemExit) as e:
            print(f"FAILED {name}: {e}"); failed += 1; continue
    if failed: sys.exit(1)


if __name__ == "__main__":
    (made if "--made" in sys.argv else main)("--dry-run" in sys.argv)
