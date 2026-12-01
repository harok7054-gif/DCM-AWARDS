from pathlib import Path
import os

HERE = Path(__file__).resolve().parent
GALLERY = HERE.parents[1] / 'gallery'
INPUTS = HERE / 'inputs'
OUTPUT = HERE / 'output'
OUTPUT.mkdir(parents=True, exist_ok=True)
font_dir = Path(os.environ.get('DCM_FONT_DIR', '/usr/share/fonts/opentype/noto'))
