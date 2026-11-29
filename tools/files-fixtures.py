#!/usr/bin/env python3
"""Makes the test pictures for tools/files-test.py in /tmp/fx/ (needs Pillow): a logo, a 3000x2000 photo with camera name + GPS metadata, small pictures, a fake JPG (text), an SVG and a file over 5 MB."""
import os
from PIL import Image, ImageDraw
os.makedirs('/tmp/fx', exist_ok=True); os.chdir('/tmp/fx')
im = Image.new('RGBA', (400, 200), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rectangle([10, 10, 190, 190], fill=(220, 30, 40, 255)); d.ellipse([210, 10, 390, 190], fill=(20, 60, 200, 255)); im.save('logo.png')
ph = Image.effect_noise((3000, 2000), 80).convert('RGB'); ex = Image.Exif(); ex[0x010F] = 'SecretCamera'; g = ex.get_ifd(0x8825); g[1] = 'N'; g[2] = (30.0, 3.0, 4.0); g[3] = 'E'; g[4] = (31.0, 5.0, 6.0); ph.save('big.jpg', quality=92, exif=ex)
Image.new('RGB', (800, 600), (10, 120, 60)).save('small.jpg'); Image.new('RGB', (500, 500), (200, 150, 20)).save('p3.webp'); Image.new('RGB', (300, 300), (90, 90, 90)).save('p4.png')
open('fake.jpg', 'w').write('this is just text pretending to be a picture' * 5)
open('vector.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>')
open('huge.jpg', 'wb').write(b'\xff\xd8\xff' + bytes(5 * 1024 * 1024 + 10)); print('fixtures in /tmp/fx')
