"""Záběry zblízka pro rozhovory. Pořadí odpovídá PPTvorove.portrait."""
import subprocess
from pathlib import Path
import tempfile

folder=Path(__file__).resolve().parent
assets=folder.parents[1]/'hra'/'rez'
with tempfile.TemporaryDirectory() as tmp:
    files=[]
    for druh in 'zena tulak lecitel hlidka kupec mechanik rosa postacka technik hostinsky'.split():
        subprocess.run(['blender','-b','-t','3','--python-exit-code','1','-P',str(folder/'fauna.py'),'--',tmp,druh,'--portrait'],check=True)
        files.append(str(Path(tmp)/druh/'portret.png'))
    subprocess.run(['montage',*files,'-background','none','-tile','5x2','-geometry','+0+0',
                    '-quality','92',str(assets/'les-tvare.webp')],check=True)
