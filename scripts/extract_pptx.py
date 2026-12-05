import sys, os
from pptx import Presentation
from pptx.util import Emu
from pptx.enum.shapes import MSO_SHAPE_TYPE
outdir = sys.argv[2]; os.makedirs(outdir, exist_ok=True)
p = Presentation(sys.argv[1])
print("slide size", p.slide_width, p.slide_height)
n=0
def walk(shapes, si, depth=0):
    global n
    for s in shapes:
        pre="  "*depth
        if s.shape_type == MSO_SHAPE_TYPE.GROUP:
            print(pre+f"[group {s.name}]"); walk(s.shapes, si, depth+1); continue
        if s.shape_type == MSO_SHAPE_TYPE.PICTURE or hasattr(s,'image'):
            try:
                img=s.image; n+=1
                fn=f"s{si:02d}_{n:03d}_{s.name.replace(' ','_')}.{img.ext}"
                open(os.path.join(outdir,fn),'wb').write(img.blob)
                print(pre+f"[picture {fn} {img.size} pos=({s.left},{s.top}) size=({s.width},{s.height})]")
            except Exception as e: print(pre+"[pic err]",e)
        if s.has_text_frame and s.text_frame.text.strip():
            print(pre+f"[text {s.name}] "+s.text_frame.text.replace('\n',' / '))
        if getattr(s,'has_table',False) and s.has_table:
            for r in s.table.rows: print(pre+" | ".join(c.text for c in r.cells))
for i, sl in enumerate(p.slides, 1):
    print(f"===== SLIDE {i} layout={sl.slide_layout.name}")
    walk(sl.shapes, i)
    if sl.has_notes_slide and sl.notes_slide.notes_text_frame.text.strip():
        print("NOTES:", sl.notes_slide.notes_text_frame.text)
