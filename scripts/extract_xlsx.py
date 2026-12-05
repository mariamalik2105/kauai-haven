import sys, openpyxl
p=sys.argv[1]
wb=openpyxl.load_workbook(p, data_only=False)
for ws in wb.worksheets:
    print(f"=== SHEET {ws.title} dims={ws.dimensions} state={ws.sheet_state}")
    for row in ws.iter_rows():
        for c in row:
            if c.value is not None:
                fill = c.fill.fgColor.rgb if c.fill and c.fill.fill_type else None
                print(f"{c.coordinate}: {c.value!r}" + (f" fill={fill}" if fill and fill!='00000000' else ""))
    if ws.merged_cells.ranges: print("merged:", ws.merged_cells.ranges)
    imgs = getattr(ws,'_images',[])
    print("images:", len(imgs))
