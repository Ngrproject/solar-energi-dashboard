"""
Generator Buku Panduan Lengkap Website Dashboard (PDF)
Solar Energy Monitoring System - BMKG Cilacap & UPB
"""

import re
import shutil
import base64
import tempfile
from pathlib import Path
from markdown_it import MarkdownIt
from playwright.sync_api import sync_playwright
from pypdf import PdfWriter

WORKSPACE = Path(r"d:\kulyeah\BMKG\solar energi dash")
MD_FILE = WORKSPACE / "DOKUMENTASI_WEBSITE.md"
OUT_PDF_FILE = WORKSPACE / "BUKU_PANDUAN_WEBSITE_DASHBOARD.pdf"
ALT_PDF_FILE = WORKSPACE / "BUKU_PANDUAN_WEBSITE_DASHBOARD_REVISI.pdf"
LOGO_FILE = WORKSPACE / "public" / "logo.png"
MERMAID_SRC = Path(r"D:\kulyeah\BMKG\solar logger bmkg\mermaid.min.js")


def get_base64_image(img_path: Path) -> str:
    if img_path.exists():
        b64 = base64.b64encode(img_path.read_bytes()).decode("utf-8")
        ext = img_path.suffix.lower().replace(".", "")
        mime = "image/png" if ext == "png" else f"image/{ext}"
        return f"data:{mime};base64,{b64}"
    return ""


def build_pdf():
    raw_md = MD_FILE.read_text(encoding="utf-8")

    # 1. Extract mermaid blocks
    mermaid_blocks = []

    def mermaid_extractor(match):
        idx = len(mermaid_blocks)
        mermaid_blocks.append(match.group(1).strip())
        return f"\n\n<!--MERMAID_PLACEHOLDER_{idx}-->\n\n"

    raw_md = re.sub(r"```mermaid\s*\n(.*?)```", mermaid_extractor, raw_md, flags=re.DOTALL)

    # 2. Extract code blocks before heading processing
    code_blocks = []

    def code_extractor(match):
        idx = len(code_blocks)
        code_blocks.append(match.group(0))
        return f"\n\n<!--CODE_BLOCK_PLACEHOLDER_{idx}-->\n\n"

    raw_md = re.sub(r"```(?:[a-zA-Z0-9_-]+)?\s*\n.*?```", code_extractor, raw_md, flags=re.DOTALL)

    md_inline = MarkdownIt("commonmark")

    # 3. GitHub-style alerts (> [!NOTE], > [!IMPORTANT], etc.)
    def alert_replacer(match):
        alert_type = match.group(1).upper()
        content = match.group(2).strip()
        content_lines = [re.sub(r"^\s*>\s?", "", l) for l in content.splitlines()]
        inner = md_inline.renderInline(" ".join(content_lines))
        return (
            f'\n\n<div class="alert alert-{alert_type.lower()}">'
            f'<div class="alert-title">{alert_type}</div>'
            f'<div class="alert-content">{inner}</div></div>\n\n'
        )

    raw_md = re.sub(
        r"^\s*>\s*\[!(NOTE|IMPORTANT|CAUTION|WARNING|TIP)\]\s*\n((?:[ \t]*>.*(?:\n|$))*)",
        alert_replacer,
        raw_md,
        flags=re.MULTILINE,
    )

    # 4. Dedicated Figure and Table captions
    def caption_replacer(match):
        caption_text = match.group(1).strip()
        if caption_text.startswith("Gambar"):
            return f'\n\n<div class="figure-caption">{caption_text}</div>\n\n'
        elif caption_text.startswith("Tabel"):
            return f'\n\n<div class="table-caption">{caption_text}</div>\n\n'
        return match.group(0)

    raw_md = re.sub(r"^\*([GT][a-z]+ \d+\.\d+:.*?)\*$", caption_replacer, raw_md, flags=re.MULTILINE)

    # 5. Headings with page break classes
    def heading_processor(match):
        hashes = match.group(1)
        title = match.group(2).strip()
        slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
        level = len(hashes)
        if level == 1:
            if "BAB" in title.upper():
                return f'\n\n<h1 id="{slug}" class="chapter-title">{title}</h1>\n\n'
            return f'\n\n<h1 id="{slug}" class="main-doc-title">{title}</h1>\n\n'
        elif level == 2:
            is_prelim = any(
                k in title.upper()
                for k in [
                    "LEMBAR IDENTITAS",
                    "KATA PENGANTAR",
                    "DAFTAR ISI",
                    "DAFTAR GAMBAR",
                    "DAFTAR TABEL",
                    "DAFTAR SINGKATAN",
                ]
            )
            cls = "prelim-title" if is_prelim else "section-title"
            return f'\n\n<h2 id="{slug}" class="{cls}">{title}</h2>\n\n'
        elif level == 3:
            return f'\n\n<h3 id="{slug}" class="subsection-title">{title}</h3>\n\n'
        return match.group(0)

    raw_md = re.sub(r"^(#{1,3})\s+(.*?)$", heading_processor, raw_md, flags=re.MULTILINE)

    # 6. Restore code blocks
    for idx, code in enumerate(code_blocks):
        raw_md = raw_md.replace(f"<!--CODE_BLOCK_PLACEHOLDER_{idx}-->", code)

    # 7. Render Markdown -> HTML
    md = MarkdownIt("commonmark").enable("table")
    html_content = md.render(raw_md)

    # Wrap Daftar Isi in .toc-container
    def wrap_toc(match):
        return f'{match.group(1)}\n<div class="toc-container">\n{match.group(2)}\n</div>'

    html_content = re.sub(
        r'(<h2 id="daftar-isi"[^>]*>DAFTAR ISI</h2>\s*)(<ul>(?:(?!<h2|<hr).)*?</ul>\s*(?=<hr|<h2))',
        wrap_toc,
        html_content,
        flags=re.DOTALL,
    )

    # Restore mermaid blocks
    for idx, code in enumerate(mermaid_blocks):
        clean_code = code.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        html_content = html_content.replace(
            f"&lt;!--MERMAID_PLACEHOLDER_{idx}--&gt;",
            f'<div class="mermaid">{clean_code}</div>',
        )
        html_content = html_content.replace(
            f"<!--MERMAID_PLACEHOLDER_{idx}-->",
            f'<div class="mermaid">{clean_code}</div>',
        )

    logo_b64 = get_base64_image(LOGO_FILE)

    cover_html = f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>Cover - Buku Panduan Website Solar Energy Dashboard</title>
<style>
@page {{
  size: A4 portrait;
  margin: 0;
}}
* {{ box-sizing: border-box; }}
body {{
  margin: 0;
  padding: 0;
  font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
  color: #0f172a;
  background-color: #ffffff;
}}
.cover-container {{
  width: 210mm;
  height: 297mm;
  padding: 18mm 18mm 16mm 22mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  border-left: 12mm solid #0d3b66;
  background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);
}}
.top-header {{
  border-bottom: 2px solid #0d3b66;
  padding-bottom: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}}
.institution-title {{
  font-size: 11pt;
  font-weight: 800;
  color: #0d3b66;
  letter-spacing: 1.4px;
  text-transform: uppercase;
  margin: 0 0 4px 0;
}}
.institution-sub {{
  font-size: 9pt;
  font-weight: 600;
  color: #64748b;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  margin: 0;
}}
.logo-badge {{
  width: 52px;
  height: 52px;
  object-fit: contain;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  padding: 4px;
}}
.main-title-block {{
  margin-top: 8mm;
}}
.doc-badge {{
  display: inline-block;
  background-color: #0d3b66;
  color: #ffffff;
  font-size: 8.5pt;
  font-weight: 700;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  padding: 6px 14px;
  border-radius: 4px;
  margin-bottom: 14px;
}}
.system-title {{
  font-size: 24pt;
  font-weight: 900;
  color: #0d3b66;
  line-height: 1.18;
  margin: 0 0 12px 0;
}}
.system-subtitle {{
  font-size: 11pt;
  font-weight: 500;
  color: #334155;
  line-height: 1.5;
  margin: 0 0 16px 0;
  max-width: 94%;
}}
.title-accent-bar {{
  width: 96px;
  height: 5px;
  background: linear-gradient(90deg, #f59e0b 0%, #d97706 100%);
  border-radius: 2px;
  margin-bottom: 18px;
}}
.feature-grid {{
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 6mm 0;
}}
.feature-card {{
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-top: 3px solid #2563eb;
  border-radius: 6px;
  padding: 10px 12px;
}}
.feature-card h4 {{
  margin: 0 0 4px 0;
  font-size: 9pt;
  color: #0d3b66;
}}
.feature-card p {{
  margin: 0;
  font-size: 7.8pt;
  color: #475569;
  line-height: 1.4;
}}
.bottom-meta-box {{
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-left: 4px solid #f59e0b;
  border-radius: 6px;
  padding: 12px 16px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
}}
.meta-grid {{
  display: grid;
  grid-template-columns: 145px 1fr;
  row-gap: 5px;
  font-size: 8.5pt;
}}
.meta-lbl {{ font-weight: 700; color: #475569; }}
.meta-val {{ font-weight: 600; color: #0f172a; }}
.cover-footer-note {{
  font-size: 7.5pt;
  color: #94a3b8;
  text-align: center;
  margin-top: 8px;
}}
</style>
</head>
<body>
<div class="cover-container">
  <div class="top-header">
    <div>
      <div class="institution-title">BADAN METEOROLOGI, KLIMATOLOGI, DAN GEOFISIKA</div>
      <div class="institution-sub">STASIUN METEOROLOGI CILACAP &bull; UNIVERSITAS PUTRA BANGSA (UPB)</div>
    </div>
    {f'<img src="{logo_b64}" class="logo-badge" alt="Logo">' if logo_b64 else ''}
  </div>

  <div class="main-title-block">
    <div class="doc-badge">BUKU PANDUAN TEKNIS WEBSITE & CLOUD ANALYTICS</div>
    <div class="system-title">SOLAR ENERGY MONITORING SYSTEM WEB DASHBOARD</div>
    <div class="title-accent-bar"></div>
    <div class="system-subtitle">
      Dokumentasi Lengkap Arsitektur Frontend React + Vite + Apache ECharts, Mekanisme Komunikasi Google Sheets (GViz & CSV Export), Komparasi Satelit ERA5-Land, & Validasi Pyranometer AWS BMKG
    </div>
  </div>

  <div class="feature-grid">
    <div class="feature-card">
      <h4>1. Komunikasi Google Sheets Real-Time</h4>
      <p>Koneksi client-side via GViz/CSV Export tanpa API key, validasi bulan anti-false-fallback, konversi UTC ke WIB, auto-polling 10 detik, & fallback mock 24 jam.</p>
    </div>
    <div class="feature-card">
      <h4>2. Tab Dashboard & Data Energi</h4>
      <p>Panel diagnostik 3-status ESP32, 4 kartu ringkasan telemetri, 7 grafik interaktif ECharts, tabel 17 kolom, dan ekspor CSV/Excel (.xlsx) mode WIB & UTC.</p>
    </div>
    <div class="feature-card">
      <h4>3. Komparasi Satelit ERA5-Land (GEE)</h4>
      <p>Otomatisasi cloud harian via GitHub Actions (03:00 WIB), bridge Flask opsional, koreksi time-shift fisik T-1, serta analisis Pearson r & R².</p>
    </div>
    <div class="feature-card">
      <h4>4. Validasi Pyranometer AWS BMKG</h4>
      <p>Auto-load sampel Excel AWS Stamet Cilacap, sinkronisasi otomatis Google Sheets bulanan (AUTO_AWS), serta penyelarasan 10-menit presisi & per jam.</p>
    </div>
  </div>

  <div class="bottom-meta-box">
    <div class="meta-grid">
      <div class="meta-lbl">Nomor Dokumen</div>
      <div class="meta-val">: DOC-WEB-BMKG-UPB-2026-v1.0</div>
      <div class="meta-lbl">Edisi / Tanggal</div>
      <div class="meta-val">: Edisi Lengkap v1.0 &bull; 9 Desember 2026</div>
      <div class="meta-lbl">Direktori Aplikasi</div>
      <div class="meta-val">: solar energi dash (React 18 + Vite 5 + Vercel)</div>
      <div class="meta-lbl">Instansi Pengelola</div>
      <div class="meta-val">: Stasiun Meteorologi BMKG Cilacap & Universitas Putra Bangsa</div>
      <div class="meta-lbl">Pengembang Sistem</div>
      <div class="meta-val">: NGR Media Engineering</div>
      <div class="meta-lbl">URL Produksi Live</div>
      <div class="meta-val">: https://solar-energi-dashboard.vercel.app/</div>
    </div>
  </div>

  <div class="cover-footer-note">
    Dokumentasi Resmi Arsitektur Website & Integrasi Google Sheets &bull; Hak Cipta &copy; 2026 BMKG Cilacap & UPB
  </div>
</div>
</body>
</html>
"""

    mermaid_script_tag = (
        '<script src="mermaid.min.js"></script>'
        if MERMAID_SRC.exists()
        else '<script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>'
    )

    body_html = f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>Buku Panduan Website - Solar Energy Monitoring System</title>
{mermaid_script_tag}
<script>
mermaid.initialize({{
  startOnLoad: true,
  theme: 'neutral',
  securityLevel: 'loose',
  flowchart: {{
    useMaxWidth: true,
    htmlLabels: true,
    curve: 'basis',
    nodeSpacing: 22,
    rankSpacing: 28
  }},
  sequence: {{
    useMaxWidth: true,
    diagramMarginX: 20,
    diagramMarginY: 12,
    actorMargin: 45,
    messageMargin: 28,
    boxMargin: 8,
    mirrorActors: false
  }}
}});
</script>
<style>
@page {{
  size: A4 portrait;
  margin-top: 22mm;
  margin-bottom: 22mm;
  margin-left: 25mm;
  margin-right: 18mm;
}}
* {{ box-sizing: border-box; }}
body {{
  font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
  color: #1e293b;
  line-height: 1.55;
  font-size: 9.5pt;
  margin: 0;
  padding: 0;
}}
.content > .main-doc-title,
.content > h2:first-of-type,
.content > p:first-of-type,
.content > hr:first-of-type {{
  display: none;
}}
.chapter-title {{
  color: #0d3b66;
  font-size: 15pt;
  font-weight: 800;
  border-bottom: 2.5px solid #0d3b66;
  padding-bottom: 5px;
  margin-top: 0;
  margin-bottom: 12pt;
  page-break-before: always;
  break-before: page;
  page-break-after: avoid;
  break-after: avoid;
  letter-spacing: 0.4px;
}}
.prelim-title {{
  color: #0d3b66;
  font-size: 14pt;
  font-weight: 800;
  border-bottom: 2px solid #0d3b66;
  padding-bottom: 4px;
  margin-top: 0;
  margin-bottom: 12pt;
  page-break-before: always;
  break-before: page;
  page-break-after: avoid;
  break-after: avoid;
}}
#lembar-identitas-dokumen-pengesahan {{
  page-break-before: avoid !important;
  break-before: avoid !important;
}}
.section-title, h2 {{
  color: #1e3a8a;
  font-size: 11.5pt;
  font-weight: 700;
  border-bottom: 1px solid #cbd5e1;
  padding-bottom: 3px;
  margin-top: 14pt;
  margin-bottom: 8pt;
  page-break-after: avoid;
  break-after: avoid;
}}
.subsection-title, h3 {{
  color: #0f172a;
  font-size: 10.5pt;
  font-weight: 700;
  margin-top: 11pt;
  margin-bottom: 5pt;
  page-break-after: avoid;
  break-after: avoid;
}}
p {{
  margin: 0 0 7pt 0;
  text-align: justify;
  text-justify: inter-word;
}}
ul, ol {{
  margin: 0 0 8pt 0;
  padding-left: 18px;
}}
li {{
  margin-bottom: 3pt;
  text-align: justify;
}}
table {{
  width: 100%;
  border-collapse: collapse;
  margin: 6pt 0 12pt 0;
  font-size: 8pt;
  page-break-inside: avoid;
  break-inside: avoid;
}}
th {{
  background-color: #0d3b66;
  color: #ffffff;
  font-weight: 700;
  text-align: left;
  padding: 5px 7px;
  border: 1px solid #0d3b66;
}}
td {{
  padding: 4.5px 7px;
  border: 1px solid #cbd5e1;
  vertical-align: top;
}}
tr:nth-child(even) {{
  background-color: #f8fafc;
}}
pre {{
  background-color: #0f172a;
  color: #f1f5f9;
  padding: 8px 12px;
  border-radius: 5px;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 7.5pt;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
  margin: 6pt 0 9pt 0;
  page-break-inside: avoid;
  break-inside: avoid;
}}
code {{
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 8pt;
  background-color: #f1f5f9;
  color: #0f172a;
  padding: 1px 4px;
  border-radius: 3px;
  border: 1px solid #e2e8f0;
}}
pre code {{
  background-color: transparent;
  color: inherit;
  border: none;
  padding: 0;
}}
.figure-caption {{
  display: block;
  text-align: center;
  font-size: 8pt;
  font-style: italic;
  color: #475569;
  margin-top: 2pt;
  margin-bottom: 9pt;
  page-break-before: avoid;
  break-before: avoid;
}}
.table-caption {{
  display: block;
  text-align: left;
  font-size: 8.5pt;
  font-weight: 700;
  color: #0d3b66;
  margin-top: 10pt;
  margin-bottom: 3pt;
  page-break-after: avoid;
  break-after: avoid;
}}
.toc-container {{ margin-top: 6pt; margin-bottom: 12pt; }}
.toc-container ul {{ list-style-type: none; padding-left: 0; margin: 0; }}
.toc-container > ul > li {{
  font-weight: 700;
  font-size: 8.2pt;
  color: #0d3b66;
  margin-top: 4px;
  margin-bottom: 2px;
  border-bottom: 1px dotted #cbd5e1;
  padding-bottom: 1.5px;
  page-break-inside: avoid;
}}
.toc-container > ul > li > ul {{ padding-left: 12px; margin-top: 1px; margin-bottom: 2px; }}
.toc-container > ul > li > ul > li {{
  font-weight: 400;
  font-size: 7.6pt;
  color: #334155;
  margin-top: 1px;
  margin-bottom: 1px;
  border-bottom: none;
}}
.toc-container a {{ text-decoration: none; color: inherit; }}
.mermaid {{
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 6pt auto;
  padding: 6pt 8pt;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 5px;
  max-width: 96%;
  page-break-inside: avoid;
  break-inside: avoid;
}}
.mermaid svg {{
  max-width: 100% !important;
  max-height: 410px !important;
  width: auto !important;
  height: auto !important;
}}
.mermaid .node rect, .mermaid .node circle, .mermaid .node polygon {{
  rx: 4px !important;
  ry: 4px !important;
}}
.mermaid .node .label {{
  font-size: 8pt !important;
  line-height: 1.25 !important;
}}
.alert {{
  border-left: 4px solid #3b82f6;
  background-color: #eff6ff;
  border-radius: 4px;
  padding: 7px 11px;
  margin: 8pt 0;
  font-size: 8.5pt;
  page-break-inside: avoid;
  break-inside: avoid;
}}
.alert-title {{
  font-weight: 700;
  margin-bottom: 3px;
  text-transform: uppercase;
  font-size: 7.5pt;
  letter-spacing: 0.5px;
  color: #1d4ed8;
}}
hr {{ display: none; }}
</style>
</head>
<body>
<div class="content">
{html_content}
</div>
</body>
</html>
"""

    with tempfile.TemporaryDirectory() as tmpdir_str:
        tmpdir = Path(tmpdir_str)
        if MERMAID_SRC.exists():
            shutil.copy2(MERMAID_SRC, tmpdir / "mermaid.min.js")

        cover_html_path = tmpdir / "cover.html"
        body_html_path = tmpdir / "body.html"
        cover_pdf_path = tmpdir / "cover.pdf"
        body_pdf_path = tmpdir / "body.pdf"

        cover_html_path.write_text(cover_html, encoding="utf-8")
        body_html_path.write_text(body_html, encoding="utf-8")

        print("Launching Chromium via Playwright...")
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe"
            )

            print("Rendering Cover Page...")
            page_cover = browser.new_page()
            page_cover.goto(cover_html_path.as_uri(), wait_until="load", timeout=30000)
            page_cover.wait_for_timeout(800)
            cover_pdf_path.write_bytes(
                page_cover.pdf(
                    format="A4",
                    print_background=True,
                    display_header_footer=False,
                    margin={"top": "0mm", "bottom": "0mm", "left": "0mm", "right": "0mm"},
                )
            )
            page_cover.close()

            print("Rendering Body Content...")
            page_body = browser.new_page()
            page_body.goto(body_html_path.as_uri(), wait_until="load", timeout=30000)
            try:
                page_body.wait_for_selector(".mermaid svg", timeout=12000)
            except Exception as e:
                print("Mermaid wait note:", e)
            page_body.wait_for_timeout(1500)

            header_template = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 7.5pt; color: #64748b; width: 100%; border-bottom: 1px solid #cbd5e1; padding: 0 18mm 3px 25mm; display: flex; justify-content: space-between; align-items: center; box-sizing: border-box;">
              <span style="font-weight: 700; color: #0d3b66;">BUKU PANDUAN WEBSITE &bull; SOLAR ENERGY MONITORING SYSTEM</span>
              <span>BMKG CILACAP &times; UNIVERSITAS PUTRA BANGSA</span>
            </div>
            """

            footer_template = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 7.5pt; color: #64748b; width: 100%; border-top: 1px solid #cbd5e1; padding: 3px 18mm 0 25mm; display: flex; justify-content: space-between; align-items: center; box-sizing: border-box;">
              <span>Dokumen No: DOC-WEB-BMKG-UPB-2026-v1.0 &bull; NGR Media</span>
              <span>Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></span>
            </div>
            """

            body_pdf_path.write_bytes(
                page_body.pdf(
                    format="A4",
                    print_background=True,
                    display_header_footer=True,
                    header_template=header_template,
                    footer_template=footer_template,
                    margin={"top": "22mm", "bottom": "22mm", "left": "25mm", "right": "18mm"},
                )
            )
            page_body.close()
            browser.close()

        writer = PdfWriter()
        writer.append(str(cover_pdf_path))
        writer.append(str(body_pdf_path))

        try:
            with open(OUT_PDF_FILE, "wb") as f_out:
                writer.write(f_out)
            print(f"SUCCESS: Generated {OUT_PDF_FILE}")
        except PermissionError:
            with open(ALT_PDF_FILE, "wb") as f_out:
                writer.write(f_out)
            print(f"SUCCESS: Generated alternative {ALT_PDF_FILE}")
        writer.close()


if __name__ == "__main__":
    build_pdf()
