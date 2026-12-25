"""
SosmedFlow Hybrid 9:16 Video Renderer (1080x1920 H.264 MP4)
- Opsi B: Generate visual background per scene via Gemini Image API (v1beta)
- Auto-Fallback Opsi A: If Gemini quota/limit hits (429/403/timeout/error),
  automatically falls back to stylized Python Pillow + FFmpeg motion rendering.
"""
import base64
import json
import os
import subprocess
import tempfile
import textwrap
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import requests
from PIL import Image, ImageDraw, ImageFont

PORT = int(os.environ.get("RENDERER_PORT", "8788"))
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
GEMINI_IMAGE_MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-nano-banana-2.1")
SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()

WIDTH, HEIGHT = 1080, 1920
FPS = 30

THEMES_PATH = Path(os.environ.get("THEMES_PATH", Path(__file__).with_name("themes.json")))

DEFAULT_THEME = {
    "bg_top": (15, 23, 42),
    "bg_bottom": (30, 41, 59),
    "accent": (56, 189, 248),
    "badge_bg": (23, 37, 84),
    "ass_accent": "&H00F8BD38&",
    "watermark": "",
    "prompt_prefix": (
        "Modern minimalist 3D studio motion-graphics background with subtle depth and clean lighting, "
        "NO text, NO letters"
    ),
}


def rgb_to_ass_color(rgb: tuple[int, int, int]) -> str:
    r, g, b = rgb
    return f"&H00{b:02X}{g:02X}{r:02X}&"


def _normalize_theme(raw: dict, fallback_watermark: str = "") -> dict:
    bg_top = tuple(int(x) for x in raw.get("bg_top", DEFAULT_THEME["bg_top"]))
    bg_bottom = tuple(int(x) for x in raw.get("bg_bottom", DEFAULT_THEME["bg_bottom"]))
    accent = tuple(int(x) for x in raw.get("accent", DEFAULT_THEME["accent"]))
    badge_bg = tuple(int(x) for x in raw.get("badge_bg", DEFAULT_THEME["badge_bg"]))
    watermark = str(raw.get("watermark") or fallback_watermark or "Studio").strip()
    return {
        "bg_top": bg_top,
        "bg_bottom": bg_bottom,
        "accent": accent,
        "badge_bg": badge_bg,
        "ass_accent": str(raw.get("ass_accent") or rgb_to_ass_color(accent)),
        "watermark": watermark,
        "prompt_prefix": str(raw.get("prompt_prefix") or DEFAULT_THEME["prompt_prefix"]),
    }


def load_themes_config() -> dict:
    if not THEMES_PATH.exists():
        return {"default": DEFAULT_THEME, "channels": {}}
    try:
        data = json.loads(THEMES_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            return data
    except Exception as exc:
        print(f"[themes] Failed to load {THEMES_PATH}: {exc}")
    return {"default": DEFAULT_THEME, "channels": {}}


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "C:/Windows/Fonts/arial.ttf",
        ]
    )
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def pick_theme(channel_name: str, channel_handle: str, reference_style: str = "auto") -> dict:
    cfg = load_themes_config()
    channels = cfg.get("channels") or {}
    fallback_wm = (channel_handle or channel_name or "Studio").strip()
    ref = (reference_style or "auto").strip().lower()
    tag = f"{channel_name} {channel_handle}".lower()

    if ref and ref != "auto":
        for key, theme in channels.items():
            keywords = [str(k).lower() for k in (theme.get("match") or [])]
            if ref == str(key).lower() or ref in keywords:
                return _normalize_theme(theme, fallback_wm)

    for key, theme in channels.items():
        keywords = [str(k).lower() for k in (theme.get("match") or [])]
        if str(key).lower() in tag or any(kw and kw in tag for kw in keywords):
            return _normalize_theme(theme, fallback_wm)

    return _normalize_theme(cfg.get("default") or DEFAULT_THEME, fallback_wm)


def get_audio_duration(wav_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(wav_path),
    ]
    out = subprocess.check_output(cmd, text=True).strip()
    return max(3.0, float(out))


def generate_gemini_image(prompt: str, out_path: Path) -> tuple[bool, str]:
    """Opsi B: Call Gemini Image API (v1beta). Returns (ok, reason)."""
    if not GEMINI_API_KEY:
        return False, "missing_api_key"
    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    payload = {
        "model": GEMINI_IMAGE_MODEL,
        "store": False,
        "input": prompt,
        "response_modalities": ["image"],
        "response_format": {
            "type": "image",
            "aspect_ratio": "9:16",
            "image_size": "1K",
        },
    }
    try:
        res = requests.post(
            url,
            headers={
                "x-goog-api-key": GEMINI_API_KEY,
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=45,
        )
        if res.status_code in (402, 403, 429):
            return False, f"quota_or_limit_http_{res.status_code}"
        if not res.ok:
            return False, f"http_{res.status_code}"

        data = res.json()
        for step in data.get("steps", []):
            if step.get("type") != "model_output":
                continue
            for item in step.get("content", []):
                if item.get("type") == "image" and item.get("data"):
                    raw_bytes = base64.b64decode(item["data"])
                    out_path.write_bytes(raw_bytes)
                    return True, "ok"
        return False, "no_image_in_response"
    except Exception as exc:
        return False, f"exception_{type(exc).__name__}"


def draw_fallback_bg(theme: dict, scene_idx: int) -> Image.Image:
    """Opsi A: Stylized gradient + geometric studio card background via Pillow."""
    img = Image.new("RGB", (WIDTH, HEIGHT))
    draw = ImageDraw.Draw(img)
    top = theme["bg_top"]
    bot = theme["bg_bottom"]
    for y in range(HEIGHT):
        ratio = y / HEIGHT
        r = int(top[0] + (bot[0] - top[0]) * ratio)
        g = int(top[1] + (bot[1] - top[1]) * ratio)
        b = int(top[2] + (bot[2] - top[2]) * ratio)
        draw.line([(0, y), (WIDTH, y)], fill=(r, g, b))

    # Subtle accent glow band
    acc = theme["accent"]
    cx = WIDTH // 2 + ((scene_idx % 3) - 1) * 120
    cy = 640 + (scene_idx % 2) * 80
    for rad in range(280, 20, -25):
        alpha_blend = 0.08 * (1 - rad / 280)
        color = (
            int(bot[0] * (1 - alpha_blend) + acc[0] * alpha_blend),
            int(bot[1] * (1 - alpha_blend) + acc[1] * alpha_blend),
            int(bot[2] * (1 - alpha_blend) + acc[2] * alpha_blend),
        )
        draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=color)
    return img


def composite_scene_overlay(scene: dict, theme: dict, out_path: Path) -> None:
    """Create a transparent PNG overlay with watermark, badge, headline, and subtext (keeps text sharp while BG moves)."""
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Subtle top/bottom vignette for contrast without hiding animated background
    draw.rectangle([(0, 0), (WIDTH, 660)], fill=(0, 0, 0, 95))
    draw.rectangle([(0, 1180), (WIDTH, HEIGHT)], fill=(0, 0, 0, 120))

    font_wm = load_font(30, bold=True)
    font_badge = load_font(28, bold=True)
    font_head = load_font(66, bold=True)
    font_sub = load_font(34, bold=False)

    # Top-right watermark pill
    wm = theme["watermark"]
    draw.rounded_rectangle([(WIDTH - 290, 90), (WIDTH - 56, 146)], radius=28, fill=(15, 23, 42, 195))
    draw.text((WIDTH - 262, 102), wm, font=font_wm, fill=(255, 255, 255, 240))

    # Badge pill
    badge = str(scene.get("badge") or "01 / SCENE").upper()
    draw.rounded_rectangle([(72, 270), (380, 328)], radius=18, fill=(*theme["badge_bg"], 230))
    draw.text((96, 283), badge, font=font_badge, fill=(*theme["accent"], 255))

    # Upper Headline (crisp, non-scrolling)
    headline = str(scene.get("headline") or "").upper()
    head_lines = textwrap.wrap(headline, width=18)[:3]
    y_cursor = 365
    for line in head_lines:
        draw.text((74, y_cursor + 4), line, font=font_head, fill=(0, 0, 0, 190))
        draw.text((72, y_cursor), line, font=font_head, fill=(255, 255, 255, 255))
        y_cursor += 82

    # Supporting subtext card
    subtext = str(scene.get("subtext") or "")
    if subtext:
        sub_lines = textwrap.wrap(subtext, width=36)[:3]
        card_h = 44 + len(sub_lines) * 44
        draw.rounded_rectangle([(72, y_cursor + 20), (WIDTH - 72, y_cursor + 20 + card_h)], radius=22, fill=(15, 23, 42, 190))
        sy = y_cursor + 42
        for sl in sub_lines:
            draw.text((100, sy), sl, font=font_sub, fill=(226, 232, 240, 250))
            sy += 44

    overlay.save(out_path, format="PNG")


def fmt_ass_time(seconds: float) -> str:
    cs = max(0, int(round(seconds * 100)))
    h = cs // 360000
    m = (cs % 360000) // 6000
    s = (cs % 6000) // 100
    c = cs % 100
    return f"{h}:{m:02d}:{s:02d}.{c:02d}"


def build_animated_ass(scenes: list, per_scene: float, theme: dict, out_path: Path) -> None:
    """Generate rhythmic 2-4 word animated ASS subtitles synced across scenes in the safe zone."""
    accent = theme.get("ass_accent", "&H0024BFFB&")
    header = "\n".join([
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {WIDTH}",
        f"PlayResY: {HEIGHT}",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        f"Style: Default,DejaVu Sans,54,&H00FFFFFF,{accent},&H000F172A,&HB40A0A0F,-1,0,0,0,100,100,0,0,3,14,0,2,72,72,440,1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ])
    events = []
    for idx, sc in enumerate(scenes):
        start_t = idx * per_scene
        text = str(sc.get("caption") or sc.get("subtext") or sc.get("headline") or "").strip()
        words = text.split()
        if not words:
            continue
        # Group into 3-word rhythmic chunks so text updates every ~1.2-1.8s
        chunks = [" ".join(words[i:i + 3]) for i in range(0, len(words), 3)]
        chunk_dur = per_scene / len(chunks)
        for c_idx, chunk in enumerate(chunks):
            c_start = start_t + c_idx * chunk_dur
            c_end = start_t + (c_idx + 1) * chunk_dur
            safe_chunk = chunk.replace("{", "(").replace("}", ")")
            # Subtle pop-in animation + accent highlight on the last word of each chunk
            parts = safe_chunk.split(" ")
            if len(parts) > 1:
                styled = f"{' '.join(parts[:-1])} {{\\c{accent}}}{parts[-1]}{{\\c&H00FFFFFF&}}"
            else:
                styled = f"{{\\c{accent}}}{safe_chunk}{{\\c&H00FFFFFF&}}"
            anim = "{\\fscx92\\fscy92\\t(0,110,\\fscx100\\fscy100)}"
            events.append(f"Dialogue: 0,{fmt_ass_time(c_start)},{fmt_ass_time(c_end)},Default,,0,0,0,,{anim}{styled}")

    out_path.write_text(header + "\n" + "\n".join(events) + "\n", encoding="utf-8")


def render_video(payload: dict) -> dict:
    post_id = str(payload.get("postId") or "render")
    channel_name = str(payload.get("channelName") or "")
    channel_handle = str(payload.get("channelHandle") or "")
    audio_b64 = str(payload.get("audioBase64") or "")
    scenes = payload.get("scenes") or []

    if not audio_b64:
        return {"ok": False, "error": "audioBase64 is required"}
    if not scenes:
        scenes = [
            {
                "badge": "01 / STORY",
                "headline": str(payload.get("title") or "SosmedFlow")[:42],
                "subtext": "",
                "motionDirection": "kenBurnsZoomIn",
                "caption": str(payload.get("caption") or payload.get("title") or ""),
            }
        ]

    theme = pick_theme(channel_name, channel_handle, str(payload.get("referenceStyle") or "auto"))

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        wav_path = tmp_dir / "voice.wav"
        wav_path.write_bytes(base64.b64decode(audio_b64))
        total_dur = get_audio_duration(wav_path)
        per_scene = max(2.5, total_dur / len(scenes))

        gemini_exhausted = False
        used_gemini_count = 0
        clip_paths = []

        for idx, sc in enumerate(scenes):
            raw_bg_path = tmp_dir / f"raw_{idx}.png"
            comp_path = tmp_dir / f"comp_{idx}.png"
            clip_path = tmp_dir / f"clip_{idx}.mp4"

            bg_ok = False
            if not gemini_exhausted:
                scene_desc = f"{sc.get('headline', '')}. {sc.get('subtext', '')}".strip()
                prompt = f"{theme['prompt_prefix']}. Scene mood: {scene_desc}"
                bg_ok, _reason = generate_gemini_image(prompt, raw_bg_path)
                if bg_ok:
                    used_gemini_count += 1
                else:
                    gemini_exhausted = True

            if bg_ok and raw_bg_path.exists():
                bg_img = Image.open(raw_bg_path).convert("RGB").resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
                bg_img.save(raw_bg_path, format="PNG")
            else:
                bg_img = draw_fallback_bg(theme, idx)
                bg_img.save(raw_bg_path, format="PNG")

            ov_path = tmp_dir / f"ov_{idx}.png"
            composite_scene_overlay(sc, theme, ov_path)

            # Animate background with Ken Burns zoompan, keep crisp text overlay on top
            frames = int(per_scene * FPS)
            motion = str(sc.get("motionDirection") or "kenBurnsZoomIn")
            if motion == "panLeftToRight":
                zp = f"zoompan=z='1.08':x='(iw-iw/zoom)*(on/{frames})':y='(ih-ih/zoom)/2':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS}"
            else:
                zp = f"zoompan=z='min(zoom+0.0014,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS}"

            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-loop",
                    "1",
                    "-i",
                    str(raw_bg_path),
                    "-loop",
                    "1",
                    "-i",
                    str(ov_path),
                    "-filter_complex",
                    f"[0:v]{zp}[bg];[bg][1:v]overlay=0:0:shortest=1[v]",
                    "-map",
                    "[v]",
                    "-t",
                    f"{per_scene:.2f}",
                    "-c:v",
                    "libx264",
                    "-pix_fmt",
                    "yuv420p",
                    "-r",
                    str(FPS),
                    str(clip_path),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            clip_paths.append(clip_path)

        concat_file = tmp_dir / "concat.txt"
        concat_file.write_text(
            "\n".join(f"file '{p.as_posix()}'" for p in clip_paths), encoding="utf-8"
        )
        ass_path = tmp_dir / "subs.ass"
        build_animated_ass(scenes, per_scene, theme, ass_path)

        final_mp4 = tmp_dir / f"{post_id}.mp4"
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(concat_file),
                "-i",
                str(wav_path),
                "-vf",
                f"ass={ass_path.as_posix()}",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "26",
                "-movflags",
                "+faststart",
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-shortest",
                str(final_mp4),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        mp4_bytes = final_mp4.read_bytes()
        mode_used = (
            "gemini_ai"
            if used_gemini_count == len(scenes)
            else "hybrid_partial_fallback"
            if used_gemini_count > 0
            else "python_ffmpeg_fallback"
        )

        public_url = ""
        if SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
            upload_url = f"{SUPABASE_URL}/storage/v1/object/sosmedflow-media/videos/{post_id}.mp4"
            up_res = requests.post(
                upload_url,
                headers={
                    "apikey": SUPABASE_SERVICE_ROLE_KEY,
                    "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
                    "Content-Type": "video/mp4",
                    "x-upsert": "true",
                },
                data=mp4_bytes,
                timeout=120,
            )
            if not up_res.ok:
                return {
                    "ok": False,
                    "error": f"Supabase upload failed: HTTP {up_res.status_code} {up_res.text[:200]}",
                }
            public_url = f"{SUPABASE_URL}/storage/v1/object/public/sosmedflow-media/videos/{post_id}.mp4"

        res_obj = {
            "ok": True,
            "postId": post_id,
            "modeUsed": mode_used,
            "durationSec": round(total_dur, 2),
            "sizeBytes": len(mp4_bytes),
            "publicUrl": public_url,
        }
        if not public_url:
            res_obj["mp4Base64"] = base64.b64encode(mp4_bytes).decode("ascii")
        return res_obj


class Handler(BaseHTTPRequestHandler):
    def _send_json(self, code: int, obj: dict) -> None:
        raw = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(200, {"ok": True, "service": "sosmedflow-renderer"})
            return
        self._send_json(404, {"ok": False, "error": "Not found"})

    def do_POST(self) -> None:
        if self.path != "/render":
            self._send_json(404, {"ok": False, "error": "Not found"})
            return
        length = int(self.headers.get("Content-Length", "0"))
        body = json.loads(self.rfile.read(length) or b"{}")
        try:
            result = render_video(body)
            self._send_json(200 if result.get("ok") else 400, result)
        except Exception as exc:
            self._send_json(500, {"ok": False, "error": str(exc)})


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"SosmedFlow Renderer listening on :{PORT}")
    server.serve_forever()
