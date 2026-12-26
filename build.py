"""Build the local WebView2 bundle from the checked-in sources and atlases."""
from pathlib import Path
import sys, shutil

root = Path(__file__).resolve().parent
src = root / "scene"
assets = root / "assets"
dest = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "dist" / "scene"
dest.mkdir(exist_ok=True, parents=True)

def read(name):
    return (src / name).read_text(encoding="utf-8-sig")

js = read("interactive.js")
for token, name in [("/*SHADER*/", "lighting.glsl"), ("/*DOTS*/", "points.glsl")]:
    js = js.replace(token, read(name))
for key in ["route", "hit"]:
    js = js.replace("__" + ("HITS" if key == "hit" else "ROUTE") + "__",
                    (assets / (key + ".json")).read_text(encoding="utf8"))
page = read("index.html")
for token, code in [("PLAYER", read("cinema.js")), ("SPARKS", read("sparks.js")),
                    ("FX", js), ("BRIDGE", read("bridge.js"))]:
    page = page.replace("/*" + token + "*/", code)
(dest / "cinema.html").write_text(page, encoding="utf8")
files = ["flow.webp", "light.webp", "climb.webp", "shade.bin", "bounce.bin",
         "spray.bin", "cinders.bin"]
files += [f"sky/{i}.webp" for i in range(174)]
files += [f"plates/{i}.webp" for i in range(1, 15)]
for name in files:
    target = dest / name
    target.parent.mkdir(exist_ok=True, parents=True)
    if not target.exists() or target.read_bytes() != (assets / name).read_bytes():
        shutil.copyfile(assets / name, target)
print(f"Built {len(files)} scene assets and cinema.html")
