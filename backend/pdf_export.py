from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from routes.helpers import DAY_ORDER


def build_timetable_pdf(title, subtitle, slots, entries, view_mode="semester"):
    """Build a landscape PDF timetable grid using ReportLab."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        leftMargin=24,
        rightMargin=24,
        topMargin=24,
        bottomMargin=24,
    )

    styles = getSampleStyleSheet()
    cell_style = ParagraphStyle(
        "CellText",
        parent=styles["Normal"],
        fontSize=8,
        leading=10,
    )
    header_style = ParagraphStyle(
        "HeaderText",
        parent=styles["Normal"],
        fontSize=9,
        leading=11,
        textColor=colors.white,
        fontName="Helvetica-Bold",
    )

    days = sorted({s.day for s in slots}, key=lambda d: DAY_ORDER.get(d, 99))
    periods = sorted({(s.start_time, s.end_time) for s in slots})
    slot_lookup = {(s.day, s.start_time, s.end_time): s.slot_id for s in slots}
    entry_by_slot = {}
    for item in entries:
        entry_by_slot.setdefault(item["slot_id"], []).append(item)

    elements = [
        Paragraph(f"<b>{title}</b>", styles["Title"]),
        Paragraph(subtitle, styles["Normal"]),
        Spacer(1, 12),
    ]

    if not days or not periods:
        elements.append(Paragraph("No time slots configured.", styles["Normal"]))
        doc.build(elements)
        buffer.seek(0)
        return buffer

    table_data = [[Paragraph("Time", header_style)] + [Paragraph(d, header_style) for d in days]]

    for start_t, end_t in periods:
        row = [Paragraph(f"<b>{start_t} - {end_t}</b>", cell_style)]
        for day in days:
            slot_id = slot_lookup.get((day, start_t, end_t))
            cell_entries = entry_by_slot.get(slot_id, []) if slot_id else []
            if not cell_entries:
                row.append(Paragraph("-", cell_style))
            else:
                lines = []
                for e in cell_entries:
                    secondary = (
                        e["semester_label"]
                        if view_mode in ("teacher", "room")
                        else e["teacher_name"]
                    )
                    lines.append(
                        f"<b>{e['subject_code']}</b> {e['subject_name']}<br/>"
                        f"{secondary}<br/>Room: {e['room_name']}"
                    )
                row.append(Paragraph("<br/><br/>".join(lines), cell_style))
        table_data.append(row)

    usable_width = landscape(A4)[0] - 48
    time_col_w = 78
    day_col_w = (usable_width - time_col_w) / max(len(days), 1)
    col_widths = [time_col_w] + [day_col_w] * len(days)

    table = Table(table_data, colWidths=col_widths, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#212529")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#adb5bd")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8f9fa")]),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(table)

    doc.build(elements)
    buffer.seek(0)
    return buffer
