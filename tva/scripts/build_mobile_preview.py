#!/usr/bin/env python3
"""Build a standalone offline HTML preview of TVA 財經日報 (daily.html).

Inlines fonts (WOFF2), stylesheets (preserving media queries), CSS url() images,
HTML <img> assets, ES modules (recursively inlined as base64 data: URLs), and
tva/data/*.json snapshots via a lightweight window.fetch shim.

Does not modify any existing PC preview files.
"""
from __future__ import annotations

import argparse
import base64
import json
import mimetypes
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

MIME_OVERRIDES = {
    ".woff2": "font/woff2",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
}


def to_data_uri(path: Path) -> str:
    ext = path.suffix.lower()
    mime = MIME_OVERRIDES.get(ext) or mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def inline_css_urls(css_text: str, css_path: Path) -> str:
    def replace_url(match: re.Match[str]) -> str:
        raw = match.group(1).strip().strip("\"'")
        if not raw or raw.startswith(("data:", "http://", "https://", "#")):
            return match.group(0)
        rel = raw.split("?", 1)[0].split("#", 1)[0]
        asset = (css_path.parent / rel).resolve()
        if not asset.is_file():
            return match.group(0)
        return f'url("{to_data_uri(asset)}")'

    return re.sub(r"url\(([^)]+)\)", replace_url, css_text)


def build(output: str = "TVA-Daily-Mobile.html") -> Path:
    html = (ROOT / "daily.html").read_text(encoding="utf-8")

    # Collect and inline all local stylesheets while preserving media attributes.
    css_blocks: list[str] = []

    def strip_link(match: re.Match[str]) -> str:
        tag = match.group(0)
        rel_m = re.search(r'rel="([^"]+)"', tag)
        href_m = re.search(r'href="([^"]+)"', tag)
        if not rel_m or not href_m:
            return tag
        rel = rel_m.group(1)
        href = href_m.group(1)
        if rel == "icon":
            asset = (ROOT / href.split("?", 1)[0].lstrip("./")).resolve()
            if asset.is_file():
                return f'<link rel="icon" href="{to_data_uri(asset)}" type="image/svg+xml">'
            return tag
        if rel == "preload":
            return ""
        if rel == "stylesheet":
            clean_href = href.split("?", 1)[0].lstrip("./")
            css_path = (ROOT / clean_href).resolve()
            if not css_path.is_file():
                return tag
            css_text = inline_css_urls(css_path.read_text(encoding="utf-8"), css_path)
            media_m = re.search(r'media="([^"]+)"', tag)
            if media_m:
                css_blocks.append(f"@media {media_m.group(1)} {{\n{css_text}\n}}")
            else:
                css_blocks.append(css_text)
            return ""
        return tag

    html = re.sub(r"<link\b[^>]*>", strip_link, html)

    # Inline local <img src="./..."> and SVG <image href="./..."> assets inside daily.html.
    def inline_local_asset(match: re.Match[str]) -> str:
        prefix, src, suffix = match.group(1), match.group(2), match.group(3)
        if src.startswith(("data:", "http://", "https://")):
            return match.group(0)
        asset = (ROOT / src.split("?", 1)[0].lstrip("./")).resolve()
        if not asset.is_file():
            return match.group(0)
        return f"{prefix}{to_data_uri(asset)}{suffix}"

    html = re.sub(r'(<img\b[^>]*\bsrc=")([^"]+)(")', inline_local_asset, html)
    html = re.sub(r'(<image\b[^>]*\b(?:xlink:)?href=")([^"]+)(")', inline_local_asset, html)

    # Recursively inline ES module imports as base64 data: URLs.
    modules: dict[Path, str] = {}

    def bundle_module(path: Path) -> str:
        resolved = path.resolve()
        if resolved in modules:
            return modules[resolved]
        text = resolved.read_text(encoding="utf-8")

        def replace_dep(match: re.Match[str]) -> str:
            dep_rel = match.group(2).split("?", 1)[0]
            dep_path = (resolved.parent / dep_rel).resolve()
            if not dep_path.is_file():
                return match.group(0)
            return f"{match.group(1)}{bundle_module(dep_path)}{match.group(3)}"

        text = re.sub(r"""(from\s+['"])(\./[^'"]+)(['"])""", replace_dep, text)
        uri = "data:text/javascript;base64," + base64.b64encode(text.encode("utf-8")).decode("ascii")
        modules[resolved] = uri
        return uri

    # Collect all JSON files inside tva/data/.
    data_dir = ROOT / "tva" / "data"
    snapshots: dict[str, object] = {}
    for jf in sorted(data_dir.glob("*.json")):
        snapshots[jf.name] = json.loads(jf.read_text(encoding="utf-8"))

    payload = json.dumps(snapshots, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    bootstrap = (
        "<script>\n"
        f"const __TVA_SNAPSHOTS__ = {payload};\n"
        "const __origFetch = window.fetch.bind(window);\n"
        "window.fetch = (input, options) => {\n"
        "  try {\n"
        "    const raw = typeof input === 'string' ? input : input.url;\n"
        "    const clean = String(raw).split('?')[0].split('#')[0];\n"
        "    const name = decodeURIComponent(clean.split('/').pop() || '');\n"
        "    if (Object.prototype.hasOwnProperty.call(__TVA_SNAPSHOTS__, name)) {\n"
        "      return Promise.resolve(new Response(JSON.stringify(__TVA_SNAPSHOTS__[name]), {\n"
        "        status: 200, headers: { 'Content-Type': 'application/json' }\n"
        "      }));\n"
        "    }\n"
        "  } catch (e) {}\n"
        "  return __origFetch(input, options);\n"
        "};\n"
        "</script>"
    )

    # Inline stylesheet bundle right before </head>.
    style_tag = "<style>\n" + "\n\n".join(css_blocks) + "\n</style>"
    html = html.replace("</head>", f"{style_tag}\n{bootstrap}\n</head>", 1)

    # Inline local <script type="module" src="./..."> tags.
    def inline_module_script(match: re.Match[str]) -> str:
        src = match.group(1)
        clean_src = src.split("?", 1)[0].lstrip("./")
        mod_path = (ROOT / clean_src).resolve()
        if not mod_path.is_file():
            return match.group(0)
        return f'<script type="module" src="{bundle_module(mod_path)}"></script>'

    html = re.sub(r'<script type="module" src="(\./[^"]+)"></script>', inline_module_script, html)
    html = html.replace("<title>", "<title>離線預覽 / ", 1)

    dest = ROOT / "preview" / output
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(html, encoding="utf-8")

    # Verify no local media/script/stylesheet references remain un-inlined.
    leftover = sorted(set(re.findall(r'(?:src|href|url\()["\']?(\./(?:tva|assets)/[^"\')\s>]+)', html)))
    if leftover:
        raise RuntimeError(f"Un-inlined local asset references remain: {leftover}")

    size_mb = dest.stat().st_size / (1024 * 1024)
    print(f"Built {dest} ({size_mb:.2f} MB): {len(snapshots)} JSON files, {len(modules)} JS modules, {len(css_blocks)} CSS blocks")
    return dest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="TVA-Daily-Mobile.html")
    args = parser.parse_args()
    build(args.output)
