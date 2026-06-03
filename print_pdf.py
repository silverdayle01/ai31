#!/usr/bin/env python3
"""
Pixel-Perfect A4 Regulatory Food Compliance PDF Generator
Uses Playwright (Python) to render and save vector-perfect regulatory labels.

PREREQUISITES:
    pip install playwright
    playwright install chromium

USAGE:
    python print_pdf.py input_label.html output_compliance_label.pdf
"""

import sys
import os
import asyncio

try:
    from playwright.async_api import async_playwright
except ImportError:
    print("[ERROR] Playwright library not found. Please run: pip install playwright && playwright install chromium")
    sys.exit(1)


async def generate_pdf(html_path: str, pdf_path: str):
    """
    Renders the compliance HTML label and exports to A4 format using Playwright.
    Enforces background graphics, CSS page size, and complete layout loading.
    """
    script_dir = os.path.dirname(os.path.abspath(__file__))
    absolute_html_path = os.path.abspath(os.path.join(script_dir, html_path))

    if not os.path.exists(absolute_html_path):
        print(f"[ERROR] HTML source file not found at: {absolute_html_path}")
        sys.exit(1)

    print(f"🔄 Launching headless browser for PDF rendering...")
    async with async_playwright() as p:
        # Launch lightweight headless Chromium with sandbox constraints handled
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()

        # Load the HTML document
        file_url = f"file://{absolute_html_path}"
        print(f"📖 Loading source label template: {file_url}")
        await page.goto(file_url, wait_until="networkidle")

        # Explicitly hide the web developer buttons during PDF export
        await page.evaluate("""
            const helper = document.querySelector('.print-btn-helper');
            if (helper) helper.style.display = 'none';
        """)

        # Execute high-fidelity print to PDF with explicit layout retention
        print("🖨️  Converting to vector PDF...")
        await page.pdf(
            path=pdf_path,
            print_background=True,         # Ensures Red/Green warning fills are printed
            prefer_css_page_size=True,     # Keeps the specs from the `@page` rule
            display_header_footer=False,   # Removes default browser headers (URL, Date)
            scale=1.0,                     # Maintain 100% system scale
            margin={
                "top": "0mm",
                "right": "0mm",
                "bottom": "0mm",
                "left": "0mm"
            }
        )

        await browser.close()
        print(f"✨ Compliance label PDF successfully generated at: {pdf_path}")


def main():
    if len(sys.argv) < 3:
        print("❌ Invalid arguments.")
        print("Usage: python print_pdf.py <input_template.html> <output_target.pdf>")
        sys.exit(1)

    html_file = sys.argv[1]
    pdf_file = sys.argv[2]

    # Run the asynchronous generation task
    asyncio.run(generate_pdf(html_file, pdf_file))


if __name__ == "__main__":
    main()
