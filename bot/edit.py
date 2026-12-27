"""Turns a raw gameplay clip into a finished 1080x1920 short in one of the trend styles.

    python bot/edit.py larp clip.mp4 out.mp4 [--twist 10.8]

--twist is the second where the joke lands (default: 3.5 s before the end, like the reference video).
Layout numbers are fractions of the 1080x1920 frame, measured from the top-100 stills (see bot/TRENDS.md).
"""
import argparse, json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS, SR = 1080, 1920, 30, 44100
COLORS = dict(white="#ffffff", red="#ff2d2d", yellow="#ffe11a", green="#3dff5a", purple="#b45cff")
FONTS = dict(bold="TikTokSans-Bold.ttf", black="TikTokSans-Black.ttf", mont="Montserrat-Black.ttf")
EMOJI = next((p for p in ("/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf",) if os.path.exists(p)), None)
IS_EMOJI = re.compile("([\U0001F000-\U0001FAFF\u2600-\u27BF])")
NBSP = "\u00a0"
SAFE = 0.80   # widest text: keeps clear of the buttons on the right edge of both apps


def font(name, size):
    return ImageFont.truetype(os.path.join(HERE, "fonts", FONTS[name]), size)


def emoji(ch, size):
    f = ImageFont.truetype(EMOJI, 109)
    im = Image.new("RGBA", (136, 128))
    ImageDraw.Draw(im).text((0, 0), ch, font=f, embedded_color=True)
    return im.crop(im.getbbox()).resize((size, size), Image.LANCZOS)


def runs(text, color):
    """'{red:FUNNIEST} moment 😭' -> [(word, colour)], split so lines can wrap."""
    out = []
    for m in re.finditer(r"\{(\w+):([^}]*)\}|([^{]+)", text.replace("\ufe0f", "")):
        c, t = (COLORS[m[1]], m[2]) if m[1] else (color, m[3])
        for w in t.split():
            if out and not IS_EMOJI.sub("", w):          # an emoji never sits alone on a new line
                out[-1] = (out[-1][0] + NBSP + w, out[-1][1])
            else: out.append((w, c))
    return out


def text_layer(text, y, size, face="bold", color="#ffffff", stroke=None, glow=None, x=0.5, align="center", width=SAFE):
    """Draws wrapped text centred on height y. Emoji are drawn in colour without the outline."""
    stroke = round(size * 0.11) if stroke is None else stroke
    layer = Image.new("RGBA", (W, H))
    f, d = font(face, size), ImageDraw.Draw(layer)
    esize, gap = round(size * 1.08), f.getlength(" ")
    piece = lambda s: esize if IS_EMOJI.fullmatch(s) else f.getlength(s)
    words = [([p for p in IS_EMOJI.split(w) if p], c) for w, c in runs(text, color)]
    wide = lambda ps: sum(map(piece, ps))
    lines, cur, cw = [], [], 0
    for ps, c in words:
        w = wide(ps)
        if cur and cw + gap + w > W * width:
            lines.append((cur, cw)); cur, cw = [], 0
        cw += (gap if cur else 0) + w
        cur.append((ps, c))
    lines.append((cur, cw))
    if max(l[1] for l in lines) > W * width and size > 30:
        return text_layer(text, y, int(size * .92), face, color, None, glow, x, align, width)
    lh = size * 1.18
    top = y * H - lh * len(lines) / 2
    jobs = []
    for i, (line, lw) in enumerate(lines):
        px, py = (x * W - lw / 2 if align == "center" else x * W), top + i * lh
        for ps, c in line:
            for p in ps:
                jobs.append((px, py, p, c)); px += piece(p)
            px += gap
    if glow:
        from PIL import ImageFilter
        g = Image.new("RGBA", (W, H)); gd = ImageDraw.Draw(g)
        for px, py, p, c in jobs:
            if not IS_EMOJI.fullmatch(p): gd.text((px, py), p, font=f, fill=glow)
        for r in (34, 14): layer.alpha_composite(g.filter(ImageFilter.GaussianBlur(r)))
    if stroke:   # every outline first, so no letter's outline covers its neighbour
        for px, py, p, c in jobs:
            if not IS_EMOJI.fullmatch(p): d.text((px, py), p, font=f, fill="black", stroke_width=stroke, stroke_fill="black")
    for px, py, p, c in jobs:
        if IS_EMOJI.fullmatch(p): layer.alpha_composite(emoji(p, esize), (round(px), round(py + size * .1)))
        else: d.text((px, py), p, font=f, fill=c)
    return layer


def bubble(text, y):
    """Rounded white speech bubble, like in-game chat."""
    f = font("bold", 46); tw = f.getlength(text)
    layer = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(layer)
    x0, x1, cy = W/2 - tw/2 - 34, W/2 + tw/2 + 34, y * H
    d.rounded_rectangle((x0, cy - 46, x1, cy + 46), 30, fill=(255, 255, 255, 240))
    d.polygon([(W/2 - 16, cy + 44), (W/2 + 16, cy + 44), (W/2, cy + 68)], fill=(255, 255, 255, 240))
    d.text((W/2, cy), text, font=f, fill="#1b1b1f", anchor="mm")
    return layer


def pill(text, y):
    f = font("mont", 58); tw = f.getlength(text)
    layer = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(layer)
    d.rounded_rectangle((W/2 - tw/2 - 50, y*H - 52, W/2 + tw/2 + 50, y*H + 52), 52, fill="#e8182d", outline="black", width=7)
    d.text((W/2, y*H), text, font=f, fill="white", anchor="mm", stroke_width=5, stroke_fill="black")
    return layer


def top_bar(h):
    layer = Image.new("RGBA", (W, H)); ImageDraw.Draw(layer).rectangle((0, 0, W, h * H), fill="black"); return layer


def layers(idea, total, twist):
    """[(image, from, to)] in finished-video seconds. This is where font and placement per trend live."""
    s, t = idea["style"], idea["text"]
    items = idea.get("items", [])
    if s == "larp":      # small lowercase line just above the character's head, gone when the joke lands
        out = [(text_layer(t, .47, 62), 0, twist)]
        if idea.get("bubble"): out.append((bubble(idea["bubble"], .40), max(0, twist - 1.8), twist + .6))
        return out
    if s == "brag":      # deadpan lowercase line in the upper third, on screen the whole time
        return [(text_layer(t, .27, 60), 0, total)]
    if s == "oneword":   # one glowing red word on a black bar
        return [(top_bar(.17), 0, total), (text_layer(t, .115, 122, "mont", COLORS["red"], 0, "#ff1010", width=.9), 0, total)]
    if s == "quote":     # calm sentence on a black bar
        return [(top_bar(.17), 0, total), (text_layer(t, .115, 54, "bold", stroke=0), 0, total)]
    if s == "ranking":   # heavy colour title on top, numbers down the left, names revealed one by one
        out = [(text_layer(t, .14, 88, "mont"), 0, total)]
        part = total / max(1, len(items))
        cols = [COLORS[c] for c in ("yellow", "green", "red", "purple", "white")]
        for i, name in enumerate(items):
            n, y = len(items) - i, .26 + .055 * (len(items) - i - 1)
            out.append((text_layer(f"{n}.", y, 66, "mont", cols[(n - 1) % 5], x=.05, align="left"), 0, total))
            out.append((text_layer(name, y, 52, "black", x=.135, align="left", width=.6), i * part + .4, total))
        return out
    if s == "versus":    # big two-colour title, label swaps halfway
        out = [(text_layer(t, .13, 88, "mont"), 0, total)]
        for i, name in enumerate(items[:2]):
            out.append((text_layer(name, .235, 66, "black", COLORS["white" if i == 0 else "green"]), i * total / 2, (i + 1) * total / 2))
        return out
    if s == "pov":       # POV line on top, red warning pill pops in
        return [(text_layer(t, .15, 64, "black"), 0, total), (pill(idea.get("pill", "RUN!!"), .27), total * .35, total)]
    raise SystemExit(f"Unknown style: {s}")


def probe(path):
    r = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type:format=duration", "-of", "json", path]))
    return float(r["format"]["duration"]), any(s["codec_type"] == "audio" for s in r["streams"])


def beat(n, stop):
    """An original drum-and-bell loop, made here, so there is no music licence to worry about."""
    rng, out, step = np.random.default_rng(7), np.zeros(n), 60 / 140 / 4
    def add(t, x):
        i = int(t * SR); x = x[:max(0, n - i)]; out[i:i + len(x)] += x
    tt = lambda d: np.arange(int(d * SR)) / SR
    k = tt(.34); kick = np.tanh(5 * np.sin(2*np.pi*(48*k + 9*(1 - np.exp(-k*28)))) * np.exp(-k*9)) * .55
    c = tt(.16); clap = rng.normal(size=c.size) * np.exp(-c*26) * .22
    h = tt(.04); hat = np.diff(rng.normal(size=h.size + 1)) * np.exp(-h*95) * .07
    notes = [57, 57, 60, 57, 64, 62, 60, 55, 57, 57, 60, 57, 65, 64, 62, 60]
    for i in range(int(n / SR / step) + 1):
        t = i * step
        if i % 16 in (0, 3, 6, 10): add(t, kick)
        if i % 8 == 4: add(t, clap)
        if i % 2 == 0: add(t, hat)
        if i % 4 in (0, 3):
            b, fr = tt(.22), 440 * 2 ** ((notes[(i // 2) % 16] - 57) / 12)
            add(t, (np.sign(np.sin(2*np.pi*fr*b)) + np.sign(np.sin(2*np.pi*fr*1.48*b))) * np.exp(-b*15) * .06)
    out[int(stop * SR):] = 0
    return out


def render(idea, src, dst, twist=None):
    dur, has_audio = probe(src)
    if dur < 4: raise SystemExit("The clip is shorter than 4 seconds. Record at least 8.")
    dur = min(dur, 58)
    drama = idea["style"] in ("larp", "brag")
    # source time for every finished frame
    if drama:
        twist = min(max(twist if twist else dur - 3.5, 1), dur - 1.5)
        slow = min(.9, (dur - twist) * .35)              # source seconds played at 0.4x
        end = min(1.9, dur - twist - slow)
        t = np.concatenate([np.arange(0, twist, 1/FPS), np.arange(twist, twist + slow, .4/FPS), np.arange(dur - end, dur, 1/FPS)])
        flash = twist + slow / .4
        stop = flash + min(.6, end / 2)                  # music dies on the body, then silence
    else:
        t = np.arange(0, dur, 1/FPS); twist = twist or dur; flash = None; stop = len(t) / FPS
    total = len(t) / FPS
    lay = [(im.crop(im.getbbox()), im.getbbox()[:2], a, b) for im, a, b in layers(idea, total, twist)]

    vf = f"fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}"
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-t", str(dur), "-vf", vf, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    size, idx, cur = W * H * 3, -1, None

    n = int(total * SR); mix = np.zeros((n, 2))
    if has_audio:
        raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", src, "-t", str(dur), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"])
        a = np.frombuffer(raw, np.float32).reshape(-1, 2)
        if len(a):
            pos = np.interp(np.arange(n) / SR, np.arange(len(t)) / FPS, t) * SR
            for ch in (0, 1): mix[:, ch] = np.interp(pos, np.arange(len(a)), a[:, ch])
    if idea.get("music", True): mix += (beat(n, stop) * (.5 if has_audio else .9))[:, None]
    mix = np.tanh(mix) * .89
    wav = dst + ".wav"
    import wave
    with wave.open(wav, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())

    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", wav,
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", dst], stdin=subprocess.PIPE)
    for i, st in enumerate(t):
        while idx < round(st * FPS):
            b = dec.stdout.read(size)
            if len(b) < size: break
            idx, cur = idx + 1, b
        im, now = Image.frombytes("RGB", (W, H), cur), i / FPS
        if drama and twist <= now < flash:
            p = (now - twist) / (flash - twist); e = 1 - (1 - p) ** 3
            z = 1 + .38 * e; cw, ch = W / z, H / z
            im = im.resize((W, H), Image.BILINEAR, box=((W-cw)/2, (H-ch)/2, (W+cw)/2, (H+ch)/2))
            bar = int(H * .15 * e); im.paste((0, 0, 0), (0, 0, W, bar)); im.paste((0, 0, 0), (0, H - bar, W, H))
        for l, at, a, b in lay:
            if a <= now < b: im.paste(l, at, l)
        if flash and flash <= now < flash + .2:
            im = Image.blend(im, Image.new("RGB", (W, H), "white"), 1 - (now - flash) / .2)
        enc.stdin.write(im.tobytes())
    enc.stdin.close(); dec.stdout.close(); dec.wait()
    if enc.wait(): raise SystemExit("ffmpeg could not write the video")
    os.remove(wav)
    return total


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("idea"); ap.add_argument("clip"); ap.add_argument("out"); ap.add_argument("--twist", type=float)
    a = ap.parse_args()
    ideas = json.load(open(os.path.join(HERE, "ideas.json")))
    if a.idea not in ideas: sys.exit(f"Unknown idea. Choose from: {', '.join(ideas)}")
    print(f"{render(ideas[a.idea], a.clip, a.out, a.twist):.1f} s -> {a.out}")
