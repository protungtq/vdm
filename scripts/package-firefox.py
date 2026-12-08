"""Build the Firefox add-on ZIP using only the Python standard library."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
source = root / "extension"
manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
manifest["version"] = "0.2.8"
manifest["permissions"].append("nativeMessaging")
manifest.pop("key", None)
manifest.pop("update_url", None)
manifest["background"] = {"scripts": [manifest["background"]["service_worker"]]}
manifest["options_ui"] = {"page": manifest.pop("options_page")}
manifest["browser_specific_settings"] = {
    "gecko": {
        "id": "vdm@vuivui.org",
        "strict_min_version": "140.0",
        "data_collection_permissions": {
            "required": ["browsingActivity", "websiteContent", "websiteActivity"],
        },
    },
    "gecko_android": {"strict_min_version": "142.0"},
}

output = root / "dist" / f"vdm-firefox-{manifest['version']}.zip"
output.parent.mkdir(exist_ok=True)
with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
    archive.writestr("manifest.json", json.dumps(manifest, indent=2) + "\n")
    for path in sorted(source.rglob("*")):
        if path.is_file() and path.name != "manifest.json":
            archive.write(path, path.relative_to(source).as_posix())
    archive.write(root / "LICENSE", "LICENSE")
print(output)
