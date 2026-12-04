"""Build the ESM worker and a portable source ZIP. Requires only Python's standard library."""
from pathlib import Path
import base64
import hashlib
import io
import json
import struct
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
OUT = ROOT / "dist"
DOWNLOAD = WEB / "downloads" / "DCM_Awards_Demo.zip"
MIME = {".js":"text/javascript; charset=utf-8",".html":"text/html; charset=utf-8",
        ".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",
        ".txt":"text/plain; charset=utf-8",".woff":"font/woff",".webp":"image/webp",".png":"image/png",".mp3":"audio/mpeg"}
BINARY = {".webp", ".woff", ".png", ".mp3"}
def b64(data):
    return base64.b64encode(data).decode("ascii")

def main():
    public = {}
    for f in sorted(WEB.rglob("*")):
        if not f.is_file() or "downloads" in f.relative_to(WEB).parts:
            continue
        data = f.read_bytes()
        url = "/" + f.relative_to(WEB).as_posix()
        public[url] = [MIME[f.suffix], b64(data), len(data), hashlib.sha256(data).hexdigest()]
    subprocess.run(["node",str(ROOT/"scripts/source-zip.mjs"),str(DOWNLOAD)],check=True)
    raw=DOWNLOAD.read_bytes()
    # Binary images already in the asset index are referenced in place, even in the ZIP.
    parts=[]
    last=0
    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        for f in zf.infolist():
            if not f.filename.startswith("web/") or Path(f.filename).suffix not in BINARY:
                continue
            name_len,extra_len=struct.unpack_from("<HH",raw,f.header_offset+26)
            start=f.header_offset+30+name_len+extra_len
            if start>last:
                parts.append({"data":b64(raw[last:start])})
            parts.append({"ref":f.filename[3:]})
            last=start+f.file_size
    if last<len(raw):
        parts.append({"data":b64(raw[last:])})
    defs="const FILES="+json.dumps(public,separators=(",",":"))+";\n"
    defs+="const ZIP_PARTS="+json.dumps(parts,separators=(",",":"))+";\nconst ZIP_SIZE="+str(len(raw))+";\n"
    defs+="const BUNDLED_CATALOG="+(WEB/"exhibition.json").read_text()+";\n"
    code=[]
    for src in ["web/venue-layout.js","web/venue-settings.js","web/layout.js","web/placements.js","web/nicknames.js","web/content-model.js","server/http-helpers.js","server/capacity.js","web/snow-time.js","server/snow-tracks.js","server/chat-policy.js","server/presence.js","server/room.js","server/award-rules.js","server/voting-codes.js","server/awards.js","server/admin-auth.js","server/audio.js","server/static-assets.js","server/management.js"]:
        code.append("\n".join(line.removeprefix("export ") for line in (ROOT/src).read_text().splitlines() if not line.startswith("import ")))
    code.append((ROOT/"server/hosting.js").read_text())
    (OUT/"server").mkdir(parents=True,exist_ok=True)
    (OUT/".openai").mkdir(parents=True,exist_ok=True)
    (OUT/"server/index.js").write_text(defs+"\n".join(code))
    (OUT/".openai/hosting.json").write_bytes((ROOT/".openai/hosting.json").read_bytes())
    print(f"Built {len(public)} web assets · {len(raw):,} bytes in the portable source ZIP.")
if __name__=="__main__":
    main()

