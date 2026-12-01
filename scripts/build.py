"""Build the ESM worker and a portable source ZIP. Requires only Python's standard library."""
from pathlib import Path
import base64
import io
import json
import struct
import zipfile

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
OUT = ROOT / "dist"
DOWNLOAD = WEB / "downloads" / "DCM_Awards_Demo.zip"
MIME = {".js":"text/javascript; charset=utf-8",".html":"text/html; charset=utf-8",
        ".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",
        ".txt":"text/plain; charset=utf-8",".woff":"font/woff",".webp":"image/webp",".png":"image/png"}
BINARY = {".webp", ".woff", ".png"}
def b64(data):
    return base64.b64encode(data).decode("ascii")

def main():
    entries = {}
    public = {}
    for f in sorted(WEB.rglob("*")):
        if not f.is_file() or "downloads" in f.relative_to(WEB).parts:
            continue
        data = f.read_bytes()
        url = "/" + f.relative_to(WEB).as_posix()
        public[url] = [MIME[f.suffix], b64(data), len(data)]
        entries["web" + url] = data
    for top in ["server", "scripts", "design", "drizzle"]:
        for f in sorted((ROOT/top).rglob("*")):
            if f.is_file() and "__pycache__" not in f.parts and f.suffix in {".md",".py",".js",".mjs",".sql",".json",".html",".txt"}:
                entries[f.relative_to(ROOT).as_posix()] = f.read_bytes()
    for name in ["README.md","package.json"]:
        entries[name] = (ROOT/name).read_bytes()
    entries[".openai/hosting.json"] = b'{"d1":"DB","r2":null}\n'
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w") as zf:
        for name,data in sorted(entries.items()):
            ent = zipfile.ZipInfo(name,(2026,12,1,0,0,0))
            ent.external_attr=0o100644<<16
            ent.compress_type=zipfile.ZIP_STORED if Path(name).suffix in BINARY else zipfile.ZIP_DEFLATED
            zf.writestr(ent,data)
    raw=archive.getvalue()
    DOWNLOAD.parent.mkdir(parents=True,exist_ok=True)
    DOWNLOAD.write_bytes(raw)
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
    code=[]
    for src in ["web/layout.js","server/room.js"]:
        code.append("\n".join(line.removeprefix("export ") for line in (ROOT/src).read_text().splitlines() if not line.startswith("import ")))
    code.append((ROOT/"server/hosting.js").read_text())
    (OUT/"server").mkdir(parents=True,exist_ok=True)
    (OUT/".openai").mkdir(parents=True,exist_ok=True)
    (OUT/"server/index.js").write_text(defs+"\n".join(code))
    (OUT/".openai/hosting.json").write_bytes((ROOT/".openai/hosting.json").read_bytes())
    print(f"Built {len(public)} web assets · {len(raw):,} bytes in the portable source ZIP.")
if __name__=="__main__":
    main()

