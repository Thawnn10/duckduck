import os
import shutil
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

SOURCE_IMG = r"C:\Users\Thanhh\.gemini\antigravity\brain\8fe7f858-3199-4ee0-91be-f81086bdf5cf\.user_uploaded\media_1795783300574_cfe59c84.jpg"
OUT_UI = r"d:\code\duckduck\public\assets\ui"
OUT_FX = r"d:\code\duckduck\public\assets\effects"
CONTACT_SHEET = r"C:\Users\Thanhh\.gemini\antigravity\brain\8fe7f858-3199-4ee0-91be-f81086bdf5cf\scratch\ui_contact_sheet.png"

os.makedirs(OUT_UI, exist_ok=True)
os.makedirs(OUT_FX, exist_ok=True)
os.makedirs(os.path.dirname(CONTACT_SHEET), exist_ok=True)

shutil.copyfile(SOURCE_IMG, os.path.join(OUT_UI, "ui-sheet-source.jpg"))
src = np.array(Image.open(SOURCE_IMG).convert("RGB"))


def estimate_border_bg(crop: np.ndarray) -> np.ndarray:
    top = crop[0, :, :]
    bot = crop[-1, :, :]
    left = crop[:, 0, :]
    right = crop[:, -1, :]
    border = np.concatenate([top, bot, left, right], axis=0)
    return np.median(border, axis=0)


def flood_fill_bg(crop: np.ndarray, tol: float = 34.0, bg_override=None, pad: int = 1) -> Image.Image:
    h, w, _ = crop.shape
    bg = np.array(bg_override, dtype=float) if bg_override is not None else estimate_border_bg(crop)
    dist = np.sqrt(np.sum((crop.astype(float) - bg) ** 2, axis=2))

    is_bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if dist[y, x] < tol and not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if dist[y, x] < tol and not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not is_bg[ny, nx] and dist[ny, nx] < tol:
                is_bg[ny, nx] = True
                q.append((nx, ny))

    alpha = np.where(is_bg, 0, 255).astype(np.uint8)
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if not is_bg[y, x]:
                if is_bg[y - 1, x] or is_bg[y + 1, x] or is_bg[y, x - 1] or is_bg[y, x + 1]:
                    if dist[y, x] < tol * 1.45:
                        alpha[y, x] = int(min(255, max(90, (dist[y, x] / (tol * 1.45)) * 255)))

    rgba = np.dstack([crop, alpha])
    return trim_rgba(rgba, pad=pad)


def trim_rgba(rgba: np.ndarray, pad: int = 1) -> Image.Image:
    alpha = rgba[:, :, 3]
    ys = np.where(np.any(alpha > 15, axis=1))[0]
    xs = np.where(np.any(alpha > 15, axis=0))[0]
    if len(ys) == 0 or len(xs) == 0:
        return Image.fromarray(rgba)
    y0 = max(0, int(ys[0]) - pad)
    y1 = min(rgba.shape[0], int(ys[-1]) + 1 + pad)
    x0 = max(0, int(xs[0]) - pad)
    x1 = min(rgba.shape[1], int(xs[-1]) + 1 + pad)
    return Image.fromarray(rgba[y0:y1, x0:x1])


def extract_logo(box=(142, 2, 374, 130)) -> Image.Image:
    x0, y0, x1, y1 = box
    crop = src[y0:y1, x0:x1]
    h, w, _ = crop.shape
    r = crop[:, :, 0].astype(float)
    g = crop[:, :, 1].astype(float)
    b = crop[:, :, 2].astype(float)

    # Sky background is pale blue/white-cloud (r > 85, b-r < 105); vivid splash droplets have b-r >= 105 & lower r
    is_sky = (b > 145) & (g > 135) & (r > 82) & ((b - r) < 105)
    is_bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_sky[y, x] and not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if is_sky[y, x] and not is_bg[y, x]:
                is_bg[y, x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not is_bg[ny, nx] and is_sky[ny, nx]:
                is_bg[ny, nx] = True
                q.append((nx, ny))

    # Feather 1px boundary into pale sky fringe
    fringe = np.zeros((h, w), dtype=bool)
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if not is_bg[y, x] and (is_bg[y - 1, x] or is_bg[y + 1, x] or is_bg[y, x - 1] or is_bg[y, x + 1]):
                if b[y, x] > 155 and r[y, x] > 90 and (b[y, x] - r[y, x]) < 110:
                    fringe[y, x] = True

    alpha = np.where(is_bg, 0, 255).astype(np.uint8)
    alpha[fringe] = 100
    rgba = np.dstack([crop, alpha])
    return trim_rgba(rgba, pad=2)


def make_blank_button_mirrored(orig_img: Image.Image, target_w: int = 220) -> Image.Image:
    """Use the completely text-free right cap & a smooth 1px vertical slice."""
    arr = np.array(orig_img)
    h, w, _ = arr.shape
    right_cap = arr[:, w - 10 :, :]
    left_cap = np.fliplr(right_cap)
    clean_col = arr[:, w - 11 : w - 10, :]
    mid_needed = max(16, target_w - left_cap.shape[1] - right_cap.shape[1])
    mid = np.tile(clean_col, (1, mid_needed, 1))
    out = np.concatenate([left_cap, mid, right_cap], axis=1)
    return Image.fromarray(out)


def make_blank_yellow_from_play_icon(play_icon_img: Image.Image, target_w: int = 220) -> Image.Image:
    arr = np.array(play_icon_img)
    h, w, _ = arr.shape
    left_cap = arr[:, :16, :]
    right_cap = arr[:, w - 16 :, :]
    clean_col = arr[:, 22:23, :]
    mid_needed = max(16, target_w - left_cap.shape[1] - right_cap.shape[1])
    mid = np.tile(clean_col, (1, mid_needed, 1))
    out = np.concatenate([left_cap, mid, right_cap], axis=1)
    return Image.fromarray(out)


def make_blank_hud_pill(orig_img: Image.Image, target_w: int = 138) -> Image.Image:
    arr = np.array(orig_img)
    h, w, _ = arr.shape
    right_cap = arr[:, w - 10 :, :]
    left_cap = np.fliplr(right_cap)
    clean_col = arr[:, w - 10 : w - 9, :]
    mid_needed = max(12, target_w - left_cap.shape[1] - right_cap.shape[1])
    mid = np.tile(clean_col, (1, mid_needed, 1))
    out = np.concatenate([left_cap, mid, right_cap], axis=1)
    return Image.fromarray(out)


def save_sprite(name: str, img: Image.Image, also_fx: bool = False):
    img.save(os.path.join(OUT_UI, f"{name}.png"), "PNG")
    if also_fx:
        img.save(os.path.join(OUT_FX, f"{name}.png"), "PNG")


saved = []

# 1. Logo
logo = extract_logo()
save_sprite("logo", logo)
saved.append(("logo", logo))

# 2. Play icon (completely clean left/right yellow button)
play_icon = flood_fill_bg(src[466:507, 36:158], tol=38)
save_sprite("btn-play-icon", play_icon)
saved.append(("btn-play-icon", play_icon))

blank_yellow = make_blank_yellow_from_play_icon(play_icon, target_w=220)
save_sprite("btn-yellow-blank", blank_yellow)
saved.append(("btn-yellow-blank", blank_yellow))

# 3. Wide menu buttons (Card 2) + spotless blank buttons
wide_defs = [
    ("btn-play-orig", (200, 376, 346, 419), None, 32),
    ("btn-rank-orig", (201, 417, 346, 455), "btn-blue-blank", 32),
    ("btn-guide-orig", (201, 452, 346, 490), "btn-purple-blank", 32),
    ("btn-exit-orig", (201, 487, 346, 526), "btn-green-blank", 32),
]
for orig_name, (x0, y0, x1, y1), blank_name, tol in wide_defs:
    im = flood_fill_bg(src[y0:y1, x0:x1], tol=tol)
    save_sprite(orig_name, im)
    saved.append((orig_name, im))
    if blank_name:
        blank = make_blank_button_mirrored(im, target_w=220)
        save_sprite(blank_name, blank)
        saved.append((blank_name, blank))

# 4. Round icon buttons & small icons
icon_defs = [
    ("icon-btn-pause", (360, 373, 405, 418), 34),
    ("icon-btn-sound", (411, 373, 456, 418), 34),
    ("icon-btn-music", (461, 373, 506, 418), 34),
    ("icon-btn-settings", (361, 419, 405, 465), 34),
    ("icon-btn-home", (411, 419, 456, 465), 34),
    ("icon-btn-back", (461, 419, 506, 465), 34),
    ("icon-star", (355, 480, 392, 516), 34),
    ("icon-coin", (392, 481, 428, 517), 34),
    ("icon-heart", (429, 482, 466, 516), 34),
    ("icon-duck", (466, 475, 510, 520), 34),
]
for name, (x0, y0, x1, y1), tol in icon_defs:
    im = flood_fill_bg(src[y0:y1, x0:x1], tol=tol)
    save_sprite(name, im)
    saved.append((name, im))

# 5. HUD assets (Bottom-Right Card)
hud_defs = [
    ("hud-minimap-frame", (766, 558, 847, 635), 30),
    ("hud-pill-duck-orig", (851, 561, 941, 594), 30),
    ("hud-pill-timer-orig", (851, 591, 934, 624), 30),
    ("hud-stability-bar", (770, 630, 925, 666), 30),
    ("hud-icon-warning", (924, 631, 959, 665), 30),
]
for name, (x0, y0, x1, y1), tol in hud_defs:
    im = flood_fill_bg(src[y0:y1, x0:x1], tol=tol)
    save_sprite(name, im)
    saved.append((name, im))
    if name == "hud-pill-duck-orig":
        pill_blank = make_blank_hud_pill(im, target_w=146)
        save_sprite("hud-pill-blank", pill_blank)
        saved.append(("hud-pill-blank", pill_blank))
    if name == "hud-pill-timer-orig":
        clock_im = flood_fill_bg(src[591:624, 851:882], tol=30)
        save_sprite("icon-clock", clock_im)
        saved.append(("icon-clock", clock_im))

# Net button: mask out bottom-left triangle corner where warning icon touches (x<958, y>630)
net_crop = src[567:647, 944:1019].copy()
net_crop[63:80, 0:15] = [212, 220, 241]
net_im = flood_fill_bg(net_crop, tol=28, bg_override=[212, 220, 241])
save_sprite("hud-btn-net", net_im)
saved.append(("hud-btn-net", net_im))

# 6. Toast Cards (Bottom-Middle Card — start y=611 to exclude ripple pixels above)
toast_defs = [
    ("card-toast-green", (536, 610, 616, 666), 30),
    ("card-toast-red", (618, 610, 688, 666), 30),
    ("card-toast-yellow", (689, 610, 749, 666), 30),
]
for name, (x0, y0, x1, y1), tol in toast_defs:
    im = flood_fill_bg(src[y0:y1, x0:x1], tol=tol, bg_override=[218, 224, 242])
    save_sprite(name, im)
    saved.append((name, im))

# 7. Effects (Bottom-Middle Card)
fx_defs = [
    ("fx-splash", (544, 571, 591, 607), 28),
    ("fx-ripple", (600, 573, 664, 609), 28),
    ("fx-sparkle", (702, 557, 748, 592), 28),
]
for name, (x0, y0, x1, y1), tol in fx_defs:
    im = flood_fill_bg(src[y0:y1, x0:x1], tol=tol, bg_override=[205, 218, 240])
    save_sprite(name, im, also_fx=True)
    saved.append((name, im))

# 8. Ducks & Props (Middle-Right Card)
duck_item_defs = [
    ("duck-portrait-classic", (859, 384, 904, 437), 30),
    ("duck-portrait-cool", (904, 384, 943, 437), 30),
    ("duck-portrait-mini", (942, 384, 978, 437), 30),
    ("duck-portrait-king", (977, 376, 1015, 437), 30),
    ("item-star", (858, 449, 895, 490), 30),
    ("item-buoy", (894, 447, 930, 500), 30),
    ("item-mystery", (929, 447, 971, 500), 30),
    ("item-barrel", (974, 447, 1015, 500), 30),
]
for name, (x0, y0, x1, y1), tol in duck_item_defs:
    im = flood_fill_bg(src[y0:y1, x0:x1], tol=tol, bg_override=[215, 221, 242])
    save_sprite(name, im)
    saved.append((name, im))

# Re-render contact sheet
cols = 6
cell_w, cell_h = 210, 125
rows = (len(saved) + cols - 1) // cols
sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (42, 46, 58, 255))
draw = ImageDraw.Draw(sheet)

for r in range(rows):
    for c in range(cols):
        x0, y0 = c * cell_w, r * cell_h
        for ty in range(y0 + 4, y0 + cell_h - 24, 12):
            for tx in range(x0 + 4, x0 + cell_w - 4, 12):
                col = (72, 78, 96, 255) if ((tx // 12 + ty // 12) % 2 == 0) else (54, 60, 74, 255)
                draw.rectangle([tx, ty, min(x0 + cell_w - 4, tx + 11), min(y0 + cell_h - 24, ty + 11)], fill=col)

for idx, (name, im) in enumerate(saved):
    r = idx // cols
    c = idx % cols
    x0, y0 = c * cell_w, r * cell_h
    max_w, max_h = cell_w - 16, cell_h - 32
    scale = min(max_w / max(1, im.width), max_h / max(1, im.height), 1.6)
    nw, nh = max(1, int(im.width * scale)), max(1, int(im.height * scale))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    px = x0 + (cell_w - nw) // 2
    py = y0 + 4 + (max_h - nh) // 2
    sheet.alpha_composite(resized, (px, py))
    draw.rectangle([x0, y0 + cell_h - 22, x0 + cell_w, y0 + cell_h], fill=(24, 27, 34, 255))
    draw.text((x0 + 6, y0 + cell_h - 18), f"{name} ({im.width}x{im.height})", fill=(235, 240, 255, 255))

sheet.convert("RGB").save(CONTACT_SHEET, "PNG")
print(f"Re-extracted {len(saved)} clean sprites")
