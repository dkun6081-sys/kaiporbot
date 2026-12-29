#!/usr/bin/env bash
set -euo pipefail

site_dir="$(cd -- "$(dirname -- "$0")" && pwd)"
artifact_source="${1:?用法：$0 /path/to/KaiporBot-installer.dmg}"
if [[ ! -f "$artifact_source" ]]; then
  printf '找不到安装包：%s\n' "$artifact_source" >&2
  exit 1
fi
artifact_name="$(basename -- "$artifact_source")"
python3 - "$site_dir/RELEASE-MANIFEST.json" "$artifact_name" <<'PYMANIFEST'
import json, pathlib, sys
manifest = pathlib.Path(sys.argv[1])
name = sys.argv[2]
data = json.loads(manifest.read_text())
if not any(item.get("artifact") == name for item in data.get("platforms", [])):
    raise SystemExit(f"发布清单中没有登记安装包：{name}")
PYMANIFEST
mkdir -p "$site_dir/downloads"
cp "$artifact_source" "$site_dir/downloads/$artifact_name"
python3 - "$site_dir/RELEASE-MANIFEST.json" "$site_dir/downloads/$artifact_name" "$artifact_name" <<'PYHASH'
import hashlib, json, pathlib, sys
manifest_path = pathlib.Path(sys.argv[1])
artifact_path = pathlib.Path(sys.argv[2])
name = sys.argv[3]
data = json.loads(manifest_path.read_text())
digest = hashlib.sha256(artifact_path.read_bytes()).hexdigest()
matched = [item for item in data.get("platforms", []) if item.get("artifact") == name]
if not matched:
    raise SystemExit(f"发布清单中没有登记安装包：{name}")
for item in matched:
    item["sha256"] = digest
manifest_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
print(f"已暂存：{artifact_path}\nSHA-256：{digest}")
PYHASH
