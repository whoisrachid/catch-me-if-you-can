"""Portraits des skins : /tmp/skins/<id>.png (fond transparent) -> src/client/assets/menu/s-<id>.webp"""
import glob, os
from PIL import Image
import numpy as np
for f in glob.glob('/tmp/skins/*.png'):
    im = Image.open(f).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()); n = os.path.basename(f)[:-4]; w, h = im.size
    s = int(max({'gbaka': .74, 'poulet': .66, 'roi': .66}.get(n, .6) * h, 0)); A = np.asarray(im.getchannel('A'))[:int(h * .35)].sum(0); cx = w // 2 if n in ('supporter', 'gbaka') else int((A * np.arange(w)).sum() / A.sum())
    c = Image.new('RGBA', (s, s)); c.paste(im, (s // 2 - cx, int(s * .04))); c.resize((240, 240), Image.LANCZOS).save(f'src/client/assets/menu/s-{n}.webp', quality=82)
