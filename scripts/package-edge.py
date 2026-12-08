"""Build Edge Add-ons and unpacked smoke-test packages."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
source = root / "extension"
manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
manifest["version"] = "0.2.9"
manifest["permissions"].append("nativeMessaging")
dist = root / "dist"
dist.mkdir(exist_ok=True)
for target in ("test", "store"):
    if target == "store":
        manifest.pop("key", None)
    output = dist / f"VDM-Edge-0.2.9-{target}.zip"
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, indent=2) + "\n")
        for path in sorted(source.rglob("*")):
            if path.is_file() and path.name != "manifest.json":
                archive.write(path, path.relative_to(source).as_posix())
        archive.write(root / "LICENSE", "LICENSE")
    print(output)
