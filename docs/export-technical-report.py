from pathlib import Path
import re

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
    Flowable,
    Image as ReportImage,
)
from reportlab.pdfbase.pdfmetrics import stringWidth


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "technical-report.md"
OUTPUT = ROOT / "technical-report.pdf"


class ArchitectureDiagram(Flowable):
    def __init__(self, width, height):
        super().__init__()
        self.width = width
        self.height = height

    def draw(self):
        c = self.canv
        red = colors.HexColor("#741f35")
        dark = colors.HexColor("#292826")
        light = colors.HexColor("#f3f0e8")
        c.setFillColor(light)
        c.rect(0, 0, self.width, self.height, fill=1, stroke=0)

        boxes = [
            (8, 55, 85, 55, "Users", "Customer / Staff / Admin"),
            (112, 55, 95, 55, "React Frontend", "Vite / Zustand"),
            (230, 55, 95, 55, "Express API", "TypeScript / Zod"),
            (348, 55, 105, 55, "Neon PostgreSQL", "Prisma ORM"),
        ]
        for x, y, w, h, title, subtitle in boxes:
            c.setFillColor(colors.white)
            c.setStrokeColor(red)
            c.roundRect(x, y, w, h, 5, fill=1, stroke=1)
            c.setFillColor(dark)
            c.setFont("Helvetica-Bold", 8)
            c.drawCentredString(x + w / 2, y + h - 18, title)
            c.setFont("Helvetica", 7)
            c.drawCentredString(x + w / 2, y + 16, subtitle)

        c.setStrokeColor(red)
        c.setFillColor(red)
        for x1, x2 in [(93, 112), (207, 230), (325, 348)]:
            c.line(x1, 82, x2 - 5, 82)
            c.line(x2 - 5, 82, x2 - 10, 85)
            c.line(x2 - 5, 82, x2 - 10, 79)

        extras = [
            (112, 125, 95, 38, "Socket.IO", "Local only"),
            (230, 125, 95, 38, "Vercel Cron", "Daily report"),
            (112, 5, 95, 38, "Stripe", "Checkout / webhook"),
            (230, 5, 95, 38, "GitHub Actions", "Test / lint / build"),
        ]
        for x, y, w, h, title, subtitle in extras:
            c.setFillColor(colors.white)
            c.setStrokeColor(red)
            c.roundRect(x, y, w, h, 5, fill=1, stroke=1)
            c.setFillColor(dark)
            c.setFont("Helvetica-Bold", 8)
            c.drawCentredString(x + w / 2, y + h - 16, title)
            c.setFont("Helvetica", 7)
            c.drawCentredString(x + w / 2, y + 10, subtitle)


def clean_inline(text):
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", text)
    return text


def page_number(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#70695f"))
    canvas.drawRightString(A4[0] - 16 * mm, 10 * mm, f"Page {doc.page}")
    canvas.restoreState()


styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="ReportTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=22,
                          leading=26, textColor=colors.HexColor("#741f35"), alignment=TA_CENTER, spaceAfter=18))
styles.add(ParagraphStyle(name="ReportH1", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=16,
                          leading=20, textColor=colors.HexColor("#741f35"), spaceBefore=14, spaceAfter=7,
                          keepWithNext=True))
styles.add(ParagraphStyle(name="ReportH2", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=12,
                          leading=15, textColor=colors.HexColor("#625d55"), spaceBefore=9, spaceAfter=5,
                          keepWithNext=True))
styles.add(ParagraphStyle(name="ReportBody", parent=styles["BodyText"], fontName="Helvetica", fontSize=9.5,
                          leading=13, textColor=colors.HexColor("#292826"), spaceAfter=6))
styles.add(ParagraphStyle(name="ReportTableHeader", parent=styles["ReportBody"], fontName="Helvetica-Bold",
                          textColor=colors.white))
styles.add(ParagraphStyle(name="ReportBullet", parent=styles["BodyText"], fontName="Helvetica", fontSize=9.5,
                          leading=13, leftIndent=14, firstLineIndent=-8, bulletIndent=5, spaceAfter=3))


story = []
story.append(Paragraph("Savoria Restaurant Platform", styles["ReportTitle"]))
story.append(Paragraph("Final Architectural Technical Report", styles["ReportH1"]))
story.append(Spacer(1, 8 * mm))

lines = SOURCE.read_text(encoding="utf-8").splitlines()
lines = lines[1:] if lines and lines[0].startswith("# ") else lines

i = 0
while i < len(lines):
    line = lines[i].rstrip()
    if not line:
        i += 1
        continue
    if line.startswith("# "):
        story.append(PageBreak())
        story.append(Paragraph(clean_inline(line[2:].strip()), styles["ReportTitle"]))
    elif line.startswith("## "):
        story.append(Paragraph(clean_inline(line[3:].strip()), styles["ReportH1"]))
    elif line.startswith("### "):
        story.append(Paragraph(clean_inline(line[4:].strip()), styles["ReportH2"]))
    elif line.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[-:\s|]+\|$", lines[i + 1]):
        rows = []
        while i < len(lines) and lines[i].startswith("|"):
            row_line = lines[i]
            if re.match(r"^\|[-:\s|]+\|$", row_line):
                i += 1
                continue
            cells = [clean_inline(cell.strip()) for cell in row_line.strip("|").split("|")]
            rows.append(cells)
            i += 1
        if rows:
            table_rows = [
                [Paragraph(c, styles["ReportTableHeader"] if row_index == 0 else styles["ReportBody"]) for c in row]
                for row_index, row in enumerate(rows)
            ]
            table = Table(table_rows, repeatRows=1, hAlign="LEFT")
            table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#741f35")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#d8d1c4")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(table)
            story.append(Spacer(1, 5))
        continue
    elif line.startswith("- "):
        story.append(Paragraph("- " + clean_inline(line[2:].strip()), styles["ReportBullet"]))
    elif line.startswith("1. ") or re.match(r"^\d+\.\s", line):
        story.append(Paragraph(clean_inline(line), styles["ReportBullet"]))
    elif line.startswith("![Savoria system architecture]"):
        story.append(Spacer(1, 4))
        story.append(ArchitectureDiagram(470, 170))
        story.append(Spacer(1, 5))
    elif line.startswith("!["):
        match = re.fullmatch(r"!\[([^\]]+)\]\(([^)]+)\)", line)
        if not match:
            raise ValueError(f"Invalid report image reference: {line}")
        image_path = (ROOT / match.group(2)).resolve()
        if ROOT not in image_path.parents or not image_path.is_file():
            raise FileNotFoundError(f"Report image is missing or outside docs/: {image_path}")
        image = ReportImage(str(image_path))
        max_width = A4[0] - 32 * mm
        max_height = A4[1] - 60 * mm
        scale = min(max_width / image.imageWidth, max_height / image.imageHeight)
        image.drawWidth = image.imageWidth * scale
        image.drawHeight = image.imageHeight * scale
        image.hAlign = "CENTER"
        story.append(image)
        story.append(Spacer(1, 2 * mm))
        story.append(Paragraph(clean_inline(match.group(1)), styles["ReportBody"]))
    else:
        story.append(Paragraph(clean_inline(line), styles["ReportBody"]))
    i += 1


doc = SimpleDocTemplate(str(OUTPUT), pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm,
                        topMargin=16 * mm, bottomMargin=16 * mm, title="Savoria Restaurant Platform Technical Report",
                        author="Savoria Project Team")
doc.build(story, onFirstPage=page_number, onLaterPages=page_number)
print(OUTPUT)
