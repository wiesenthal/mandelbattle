"""Bundle the offline game or build a static site with --site."""
import argparse
from pathlib import Path
import re
import shutil

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--site", action="store_true", help="Write the website to dist/")
args = parser.parse_args()
here = Path(__file__).resolve().parent
out = here / "dist" if args.site else here.parent / "output" / "Mandelbattle"
out.mkdir(parents=True, exist_ok=True)
src = here / "src"
html = (src / "index.html").read_text()
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + (src / 'style.css').read_text() + '\n</style>')
html = re.sub(r' src="([a-z]+\.js)"></script>',
              lambda m: '>\n' + (src / m[1]).read_text() + '\n</script>', html)
if args.site:
    shutil.copyfile(here / "mac" / "Mandelbattle.png", out / "icon.png")
    shutil.copyfile(here / "docs" / "mandelbattle.jpg", out / "mandelbattle.jpg")
    html = html.replace('</head>', '''<meta name="description" content="Dive into the Mandelbrot set. Parry bolts, break shields and throw monsters into the fractal in this endless arcade battler.">
<meta property="og:title" content="Mandelbattle">
<meta property="og:description" content="Battle along the edge of the Mandelbrot set. How deep can you go?">
<meta property="og:image" content="https://battle.fractaldiver.com/mandelbattle.jpg">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/icon.png">
<link rel="apple-touch-icon" href="/icon.png">
</head>''')
(out / ("index.html" if args.site else "Mandelbattle.html")).write_text(html)
