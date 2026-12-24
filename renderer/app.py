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

CHANNEL_THEMES = {
    "sisiteduh": {
        "bg_top": (18, 24, 38),
        "bg_bottom": (38, 32, 46),
        "accent": (251, 191, 36),
        "badge_bg": (45, 38, 24),
        "watermark": "Sisi Teduh",
        "prompt_prefix": (
            "2D lofi anime illustration of a quiet Indonesian neighborhood street at twilight, "
            "warm glowing streetlamp light, muted navy and warm amber palette, cinematic depth, NO text, NO letters"
        ),
    },
    "wae": {
        "bg_top": (6, 28, 22),
        "bg_bottom": (10, 46, 34),
        "accent": (16, 185, 129),
        "badge_bg": (16, 62, 45),
        "watermark": "@wae_ku",
        "prompt_prefix": (
            "Clean dark forest-green 3D tech motion-graphics background with subtle glowing emerald grid "
            "and minimalist floating UI cards, studio lighting, NO text, NO letters"
        ),
    },
    "ngonten": {
        "bg_top": (20, 16, 14),
        "bg_bottom": (36, 24, 18),
        "accent": (249, 115, 22),
        "badge_bg": (64, 32, 16),
        "watermark": "@ngonten.ai",
        "prompt_prefix": (
            "Dark espresso wooden studio desk with vertical slatted wood backdrop, warm orange-red neon rim light, "
            "minimalist 3D tech render atmosphere, NO text, NO letters"
        ),
    },
}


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


def pick_theme(channel_name: str, channel_handle: str) -> dict:
    tag = f"{channel_name} {channel_handle}".lower()
    if "teduh" in tag:
        return CHANNEL_THEMES["sisiteduh"]
    if "wae" in tag:
        return CHANNEL_THEMES["wae"]
    return CHANNEL_THEMES["ngonten"]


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


def composite_scene_frame(bg_img: Image.Image, scene: dict, theme: dict, out_path: Path) -> None:
    """Overlay kinetic headline, badge, subtext, watermark, and safe-zone subtitle."""
    base = bg_img.convert("RGBA").resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Darken middle/bottom slightly for guaranteed text contrast
    draw.rectangle([(0, 0), (WIDTH, HEIGHT)], fill=(0, 0, 0, 88))

    font_wm = load_font(30, bold=True)
    font_badge = load_font(28, bold=True)
    font_head = load_font(68, bold=True)
    font_sub = load_font(34, bold=False)
    font_cap = load_font(38, bold=True)

    # Top-right watermark pill
    wm = theme["watermark"]
    draw.rounded_rectangle([(WIDTH - 290, 90), (WIDTH - 56, 146)], radius=28, fill=(15, 23, 42, 185))
    draw.text((WIDTH - 262, 102), wm, font=font_wm, fill=(255, 255, 255, 235))

    # Badge pill
    badge = str(scene.get("badge") or "01 / SCENE").upper()
    draw.rounded_rectangle([(72, 320), (360, 378)], radius=18, fill=(*theme["badge_bg"], 225))
    draw.text((96, 333), badge, font=font_badge, fill=(*theme["accent"], 255))

    # Center-upper Headline (wrapped)
    headline = str(scene.get("headline") or "").upper()
    head_lines = textwrap.wrap(headline, width=18)[:3]
    y_cursor = 420
    for line in head_lines:
        draw.text((74, y_cursor + 4), line, font=font_head, fill=(0, 0, 0, 170))
        draw.text((72, y_cursor), line, font=font_head, fill=(255, 255, 255, 255))
        y_cursor += 84

    # Supporting subtext card
    subtext = str(scene.get("subtext") or "")
    if subtext:
        sub_lines = textwrap.wrap(subtext, width=36)[:3]
        card_h = 44 + len(sub_lines) * 44
        draw.rounded_rectangle([(72, y_cursor + 24), (WIDTH - 72, y_cursor + 24 + card_h)], radius=22, fill=(15, 23, 42, 185))
        sy = y_cursor + 46
        for sl in sub_lines:
            draw.text((100, sy), sl, font=font_sub, fill=(226, 232, 240, 245))
            sy += 44

    # Safe-zone subtitle pill (y ~ 1280..1480, above Shorts/Reels/TikTok bottom UI)
    caption = str(scene.get("caption") or "").strip()
    if caption:
        cap_lines = textwrap.wrap(caption, width=34)[:3]
        box_h = 40 + len(cap_lines) * 48
        box_y = 1280
        draw.rounded_rectangle([(64, box_y), (WIDTH - 64, box_y + box_h)], radius=22, fill=(10, 10, 15, 215))
        cy = box_y + 22
        for cl in cap_lines:
            bbox = draw.textbbox((0, 0), cl, font=font_cap)
            tw = bbox[2] - bbox[0]
            draw.text(((WIDTH - tw) // 2, cy), cl, font=font_cap, fill=(255, 255, 255, 255))
            cy += 48

    final_img = Image.alpha_composite(base, overlay).convert("RGB")
    final_img.save(out_path, format="PNG")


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

    theme = pick_theme(channel_name, channel_handle)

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
                bg_img = Image.open(raw_bg_path)
            else:
                bg_img = draw_fallback_bg(theme, idx)

            composite_scene_frame(bg_img, sc, theme, comp_path)

            # Animate each still frame with smooth Ken Burns zoompan
            frames = int(per_scene * FPS)
            motion = str(sc.get("motionDirection") or "kenBurnsZoomIn")
            if motion == "panLeftToRight":
                zp = f"zoompan=z='1.08':x='(iw-iw/zoom)*(on/{frames})':y='(ih-ih/zoom)/2':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS}"
            else:
                zp = f"zoompan=z='min(zoom+0.0012,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS}"

            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-loop",
                    "1",
                    "-i",
                    str(comp_path),
                    "-vf",
                    zp,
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
