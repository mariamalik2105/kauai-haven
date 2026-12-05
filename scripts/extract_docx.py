import sys, docx, os
from docx.document import Document
from docx.table import Table
from docx.text.paragraph import Paragraph
def iter_block(doc):
    body = doc.element.body
    for child in body.iterchildren():
        tag = child.tag.split('}')[1]
        if tag == 'p': yield Paragraph(child, doc)
        elif tag == 'tbl': yield Table(child, doc)
for path in sys.argv[1:]:
    d = docx.Document(path)
    out = []
    for b in iter_block(d):
        if isinstance(b, Paragraph):
            t = b.text.strip()
            if t: out.append(f"[{b.style.name}] {t}")
        else:
            out.append("<TABLE>")
            for r in b.rows:
                out.append(" | ".join(c.text.strip().replace('\n',' / ') for c in r.cells))
            out.append("</TABLE>")
    imgs = [r for r in d.part.rels.values() if 'image' in r.reltype]
    out.append(f"<IMAGES: {len(imgs)}>")
    name = os.path.splitext(os.path.basename(path))[0]
    open(f"docs/extracted/{name}.txt","w",encoding="utf-8").write("\n".join(out))
    print(name, len(out), "images", len(imgs))
