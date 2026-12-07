#!/usr/bin/env python3
"""生成晒图评价清单 xlsx：文字信息 + 图片文件超链接（点击打开本地图片）。

用法:
  python3 build_review_sheet.py <material.json> <output.xlsx> <品牌> <平台> <标题>

图片文件列保留文件名文本，其后按该批最大图片数追加「图片1..N」列，
每格为超链接，指向 xlsx 同目录下的本地图片（相对路径，整体移动文件夹仍可用）。
"""
import json
import sys
from datetime import datetime
from pathlib import Path

try:
    import openpyxl
except ImportError:
    import subprocess, sys
    subprocess.check_call([sys.executable, "-m", "pip", "install", "--quiet", "openpyxl>=3.1.0"])
    import openpyxl

from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


def xl_color(css_hex: str) -> str:
    value = css_hex.removeprefix("#").upper()
    if len(value) != 6:
        raise ValueError(f"Expected #RRGGBB, got: {css_hex}")
    return "FF" + value


XL_HEADER_BG = xl_color("#4472C4")
XL_HEADER_FG = xl_color("#FFFFFF")
XL_BORDER = xl_color("#BFBFBF")
XL_ALT_BG = xl_color("#F7F9FC")
XL_LINK = xl_color("#0563C1")

thin = Side(style="thin", color=XL_BORDER)
border = Border(left=thin, right=thin, top=thin, bottom=thin)


def build(material, output, brand, platform, title):
    rows = json.loads(Path(material).read_text(encoding="utf-8"))
    max_imgs = max((len(r.get("files", [])) for r in rows), default=0)

    wb = openpyxl.Workbook()
    wb.properties.title = title
    ws = wb.active
    ws.title = "评价清单"

    base_headers = ["序号", "品牌", "平台", "评价时间", "账号ID", "订单号", "评价文字", "商品信息", "图片文件"]
    img_headers = [f"图片{i}" for i in range(1, max_imgs + 1)]
    headers = base_headers + img_headers
    ws.append(headers)

    for idx, r in enumerate(rows, start=1):
        try:
            dt = datetime.strptime(r["time"], "%Y-%m-%d %H:%M:%S")
        except Exception:
            dt = r["time"]
        product = (r.get("product", "") or "").replace("\n", " | ")
        files = r.get("files", [])
        ws.append([
            idx, brand, platform, dt,
            r.get("account", ""), r.get("order", ""), (r.get("text", "") or "").strip(),
            product, ", ".join(files),
        ] + files + [""] * (max_imgs - len(files)))

    last_row = 1 + len(rows)
    ncol = len(headers)

    for c in range(1, ncol + 1):
        cell = ws.cell(row=1, column=c)
        cell.fill = PatternFill("solid", fgColor=XL_HEADER_BG)
        cell.font = Font(bold=True, color=XL_HEADER_FG)
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = border

    widths = [6, 8, 8, 20, 22, 22, 60, 50, 46] + [34] * max_imgs
    for i, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = width

    link_font = Font(color=XL_LINK, underline="single")
    for row in ws.iter_rows(min_row=2, max_row=last_row, max_col=ncol):
        for cell in row:
            cell.border = border
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if cell.row % 2 == 0:
                cell.fill = PatternFill("solid", fgColor=XL_ALT_BG)
        row[0].alignment = Alignment(horizontal="center", vertical="top")
        row[1].alignment = Alignment(horizontal="center", vertical="top")
        row[2].alignment = Alignment(horizontal="center", vertical="top")
        row[3].number_format = "yyyy-mm-dd hh:mm:ss"
        row[5].number_format = "@"
        for i in range(max_imgs):
            cell = row[len(base_headers) + i]
            if cell.value:
                cell.hyperlink = str(cell.value)  # 相对路径：与 xlsx 同目录
                cell.font = link_font
                cell.alignment = Alignment(vertical="top", wrap_text=False)

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(ncol)}{last_row}"
    wb.save(output)
    print(f"saved: {output} rows={len(rows)} img_cols={max_imgs}")


if __name__ == "__main__":
    if len(sys.argv) != 6:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    build(*sys.argv[1:])
