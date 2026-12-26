"""Assemble a Windows release using an explicit allowlist, never runtime profiles."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, hashlib, subprocess, sys

root = Path(__file__).resolve().parent
portable = root / "portable"
out = root / "release"
out.mkdir(exist_ok=True)
subprocess.run([sys.executable, str(root / "build.py"), str(portable / "scene")], check=True)
project = json.loads((root / "src/obj/project.assets.json").read_text(encoding="utf8"))
packages = [Path(p) for p in project["packageFolders"]]
bundle = out / "Codex-Ember-win-x64.zip"

def dependency(name):
    rel = next((val["path"] for k, val in project["libraries"].items()
                if k.split("/")[0].lower() == name), None)
    if rel is None:
        framework = next(iter(project["project"]["frameworks"].values()))
        item = next(d for d in framework["downloadDependencies"] if d["name"].lower() == name)
        rel = name + "/" + item["version"].strip("[]").split(",")[0]
    return next(p / rel for p in packages if (p / rel).exists())

with ZipFile(bundle, "w", ZIP_DEFLATED, compresslevel=6) as archive:
    def add(path, name):
        archive.write(path, "Codex-Ember/" + name)
    for filename in ["README.md", "LICENSE", "NOTICE.md"]:
        add(root / filename, filename)
    add(portable / "Ember.exe", "Ember.exe")
    archive.writestr("Codex-Ember/Stop.cmd", '@echo off\r\n"%~dp0Ember.exe" --stop\r\n')
    for f in ("palette.png", "fire.webp", "switches.png", "performance.md"):
        add(root / "docs" / f, "docs/" + f)
    for f in (root / "assets").rglob("*"):
        if f.suffix not in {".bin", ".webp"}:
            continue
        name = "scene/" + f.relative_to(root / "assets").as_posix()
        add(portable / name, name)
    add(portable / "scene/cinema.html", "scene/cinema.html")
    for package, files in {
        "microsoft.web.webview2": ["LICENSE.txt", "NOTICE.txt"],
        "microsoft.netcore.app.runtime.win-x64": ["LICENSE.TXT", "THIRD-PARTY-NOTICES.TXT"],
        "microsoft.windowsdesktop.app.runtime.win-x64": ["LICENSE"],
    }.items():
        dep = dependency(package)
        for f in files:
            add(dep/f, f"licenses/{package}/{f}")
with ZipFile(bundle) as archive:
    assert archive.testzip() is None
    assert sum("/scene/" in n for n in archive.namelist()) == 196
    assert len(set(archive.namelist())) == len(archive.namelist())
with bundle.open("rb") as f:
    digest = hashlib.sha256()
    for block in iter(lambda: f.read(1 << 20), b""):
        digest.update(block)
(out / "SHA256SUMS.txt").write_text(f"{digest.hexdigest()}  {bundle.name}\n", encoding="ascii")
print(bundle, bundle.stat().st_size, digest.hexdigest())
