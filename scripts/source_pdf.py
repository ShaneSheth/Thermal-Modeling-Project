"""Generate a searchable, line-numbered listing of the complete final source."""
from pathlib import Path
import math
import os
import subprocess
import textwrap
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "Aircraft_Propulsion_Workshop_Full_Source_Code.pdf"
RELEASE = "release-20261212-r2"
files = [ROOT / "README.md", ROOT / "docs/index.html"]
files += sorted((ROOT / "docs" / RELEASE).glob("*"))
files += sorted((ROOT / "tests").glob("*.mjs"))
files += [ROOT / "tests/reference/propulsion.py", ROOT / "scripts/source_pdf.py",
          ROOT / ".github/workflows/validate-web.yml", ROOT / "docs/.nojekyll",
          ROOT / ".gitignore"]
assert all(p.is_file() for p in files)
font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
pdfmetrics.registerFont(TTFont("Code", font_path))
W, H = letter
M = 36
FONT = 8.3
LEADING = 11
X = 78
MAX_COLS = int((W-M-X-3) / pdfmetrics.stringWidth("M", "Code", FONT))
ROWS = 59
ink = HexColor("#203327")
muted = HexColor("#657367")
rule = HexColor("#CCD4C8")
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
entries = []
page_num = 2
for path in files:
    lines = path.read_text(encoding="utf-8").splitlines()
    wrapped = []
    for number, line in enumerate(lines, 1):
        line = line.expandtabs(4)
        pieces = [line[i:i+MAX_COLS] for i in range(0,len(line),MAX_COLS)] or [""]
        wrapped.extend((str(number) if i == 0 else ">", piece) for i,piece in enumerate(pieces))
    wrapped = wrapped or [("1", "")]
    n = math.ceil(len(wrapped)/ROWS)
    entries.append((path, lines, wrapped, page_num, n))
    page_num += n
c = canvas.Canvas(str(OUT), pagesize=letter, pageCompression=1)
c.setTitle("Aircraft Propulsion Workshop and Simulator - Full Source Code")
c.setAuthor("Shane Sheth")
def footer(n):
    c.setStrokeColor(rule); c.line(M,37,W-M,37)
    c.setFillColor(muted); c.setFont("Helvetica",8)
    c.drawString(M,24,"Final submission  |  "+commit[:12])
    c.drawRightString(W-M,24,f"{n} / {page_num-1}")
c.setFillColor(ink); c.setFont("Helvetica-Bold",23)
c.drawString(M,H-70,"Aircraft Propulsion Workshop")
c.drawString(M,H-98,"and Simulator")
c.setFont("Helvetica",15); c.drawString(M,H-126,"Full source code")
c.setFont("Helvetica",10); c.drawString(M,H-151,"Shane Sheth  |  December 12, 2026")
c.setFillColor(muted); c.setFont("Helvetica",9)
c.drawString(M,H-174,"Exact repository snapshot: "+commit[:16])
c.drawString(M,H-189,"github.com/ShaneSheth/Thermal-Modeling-Project")
c.linkURL("https://github.com/ShaneSheth/Thermal-Modeling-Project", (M,H-194,W-M,H-178), relative=0)
c.drawString(M,H-211,"Long lines wrap; > identifies a continuation of the preceding line.")
c.drawString(M,H-224,"All application files, verification files, and build configuration are included.")
y=H-252
c.setFillColor(ink); c.setFont("Helvetica-Bold",11); c.drawString(M,y,"Contents")
c.drawRightString(W-M,y,"Page")
y-=18
for path,lines,wrapped,start,n in entries:
    c.setFont("Code",8.5); c.setFillColor(ink)
    c.drawString(M,y,str(path.relative_to(ROOT)))
    c.setFont("Helvetica",9); c.drawRightString(W-M,y,str(start))
    c.linkRect("",str(path.relative_to(ROOT)),(M,y-3,W-M,y+9),relative=0,thickness=0)
    y-=17
footer(1); c.showPage()
for path,lines,wrapped,start,n in entries:
    label=str(path.relative_to(ROOT))
    for p in range(n):
        number=start+p
        if p==0:
            c.bookmarkPage(label); c.addOutlineEntry(label,label,level=0)
        c.setFillColor(ink); c.setFont("Helvetica-Bold",11)
        c.drawString(M,H-33,label)
        c.setFillColor(muted); c.setFont("Helvetica",8)
        c.drawRightString(W-M,H-47,f"Listing {p+1} of {n}  |  {len(lines)} source lines")
        c.setStrokeColor(rule); c.line(M,H-52,W-M,H-52)
        c.setFont("Code",FONT)
        for i,(line_number,code) in enumerate(wrapped[p*ROWS:(p+1)*ROWS]):
            y=H-67-i*LEADING
            c.setFillColor(muted); c.drawRightString(X-10,y,line_number)
            c.setFillColor(ink); c.drawString(X,y,code)
            assert pdfmetrics.stringWidth(code,"Code",FONT) <= W-M-X+0.1
        footer(number); c.showPage()
c.save()
print(f"Created {OUT.name}: {page_num-1} pages, {len(entries)} files; source commit {commit}")
