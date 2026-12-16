#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Scraper de precios de competidores para eLights.
Fuentes: PowerEnergy (fichas de producto: datos estructurados JSON-LD),
Megabright (WC API), TecnoIluminacion (HTML).

Modos de ejecucion:
  SCRAPER_MODE=auto  -> Solo PowerEnergy (usado en GitHub Actions)
  SCRAPER_MODE=all   -> Todos los competidores (ejecucion manual)

PE_MAX_PRODUCTS=N limita las fichas de PowerEnergy que se leen (pruebas locales).

Al terminar, compara los precios con el catalogo de eLIGHTS (scripts/comparar_precios.py):
comparacion_precios.md y comparacion_precios.csv, junto al reporte.
"""
from __future__ import annotations

import json
import logging
import os
import re
import sys
import time
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from html import unescape
from pathlib import Path
from typing import Dict, List, Optional
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
JSON_OUTPUT = DATA_DIR / "precios_competencia.json"
MD_OUTPUT  = DATA_DIR / "reporte_precios.md"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "es-CL,es;q=0.9,en-US;q=0.8,en;q=0.7",
    "Accept-Encoding": "gzip, deflate",
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
    "Cache-Control": "max-age=0",
    "sec-ch-ua": '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": '"Windows"',
    "sec-fetch-dest": "document",
    "sec-fetch-mode": "navigate",
    "sec-fetch-site": "none",
    "sec-fetch-user": "?1",
}
TIMEOUT = 30

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s | %(levelname)s | %(message)s",
                    stream=sys.stdout)
logger = logging.getLogger(__name__)


@dataclass
class ProductPrice:
    competitor: str
    category:   str
    name:       str
    price_clp:  Optional[int]
    price_raw:  str
    url:        str
    scraped_at: str
    availability: str = ""

# -- Modo de ejecucion ------------------------------------------------------
# "auto" = solo PowerEnergy (GitHub Actions cron quincenal)
# "all"  = todos los competidores (ejecucion manual desde IP residencial)
SCRAPER_MODE = os.environ.get("SCRAPER_MODE", "all").lower()

# -- PowerEnergy -------------------------------------------------------------
# En 2026 PowerEnergy dejo WooCommerce (ya no existe /wp-json). Sus fichas de
# producto traen datos estructurados para buscadores (JSON-LD: Product con precio
# y BreadcrumbList con la categoria), y su robots.txt permite /producto/.
# Se leen las fichas listadas en el sitemap, de a una y con pausa.
PE_SITEMAP = "https://powerenergy.cl/sitemap.xml"
# Categoria principal (2do nivel del breadcrumb, por slug) -> categoria del reporte
PE_TOP_CATEGORIES = {
    "proyectores-de-area-led": "Proyectores LED",
    "panel-led":               "Paneles LED",
    "campanas-led-ufo":        "Campanas LED",
    "tubos-led":               "Tubos LED",
}
# Subcategorias que no son luminarias comparables (accesorios, marcos, estancos)
PE_EXCLUDED_SUBCATEGORIES = {
    "accesorios-para-panel-led",
    "marcos-panel-led",
    "accesorios-tubo",
    "estancos-para-tubo-t8",
    "accesorios-para-campanas",
}
# Packs (precio por varias unidades): no son comparables con un precio unitario
PE_PACK_PATTERN = re.compile(r"(-pck$|(^|-)pack(-|$)|-x-\d+-und)", re.I)
# Accesorios y equipos que PowerEnergy cuelga de estas categorias (atriles, perfiles,
# estancos): distorsionan el minimo/maximo de la categoria
PE_EXCLUDED_NAME_PATTERN = re.compile(r"\b(soporte|atril|perfil|marco|accesorio|repuesto|estanco)", re.I)
PE_DELAY = 1.0
PE_MIN_PRICE = 100              # un precio menor es un error de lectura
PE_MAX_CONSECUTIVE_FAILURES = 20  # bloqueo del sitio: cortar en vez de esperar 45 min
PE_MAX_FAILURE_RATIO = 0.10       # mas fallas que esto hacen fallar la ejecucion
PE_MAX_PRODUCTS = int(os.environ.get("PE_MAX_PRODUCTS", "0") or 0)

MB_API_BASE = "https://www.megabright.cl/wp-json/wc/store/v1/products"
MB_CATEGORIES = {
    "Proyectores LED": 599,
    "Paneles LED":     457,
    "Campanas LED":    635,
    "Tubos LED":       472,
}

TECNO_CATEGORIES = {
    "Proyectores LED": "https://tecnoiluminacion.cl/54-proyector-led",
    "Paneles LED":     "https://tecnoiluminacion.cl/25-panel-led",
    "Campanas LED":    "https://tecnoiluminacion.cl/53-campana-led",
    "Tubos LED":       "https://tecnoiluminacion.cl/84-tubo-led",
}
TECNO_MAX_PAGES = 5

def ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def scrape_wc_api(competitor: str, api_base: str, categories: dict) -> Dict[str, List[ProductPrice]]:
    """Scrape products using WooCommerce Store API v1."""
    grouped: Dict[str, List[ProductPrice]] = {}
    scraped_at = datetime.now(timezone.utc).isoformat()
    session = requests.Session()
    session.headers.update({"Accept": "application/json", "User-Agent": HEADERS["User-Agent"]})

    for category, cat_id in categories.items():
        key = f"{competitor}::{category}"
        products: List[ProductPrice] = []
        page = 1
        while True:
            try:
                url = f"{api_base}?category={cat_id}&per_page=50&page={page}"
                logger.info("%s API: %s page %s", competitor, category, page)
                r = session.get(url, timeout=TIMEOUT)
                if r.status_code == 403:
                    logger.warning("%s API %s: 403 Forbidden (WAF block)", competitor, category)
                    break
                r.raise_for_status()
                data = r.json()
                if not data:
                    break
                for item in data:
                    name = unescape(item.get("name", "").strip())
                    price_val = int(item.get("prices", {}).get("price", 0) or 0)
                    link = item.get("permalink", "")
                    if not price_val or not name:
                        continue
                    products.append(ProductPrice(
                        competitor=competitor,
                        category=category,
                        name=name,
                        price_clp=price_val,
                        price_raw=f"${price_val:,}".replace(",", "."),
                        url=link,
                        scraped_at=scraped_at,
                    ))
                if len(data) < 50:
                    break
                page += 1
                time.sleep(0.5)
            except requests.exceptions.HTTPError:
                logger.warning("%s API %s p%s: HTTP error", competitor, category, page)
                break
            except Exception as exc:
                logger.exception("%s API %s p%s: %s", competitor, category, page, exc)
                break
        grouped[key] = products
        logger.info("%s %s: %s productos", competitor, category, len(products))
        time.sleep(0.5)
    return grouped

def clean_text(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def extract_price_clp(price_text: str) -> Optional[int]:
    if not price_text:
        return None
    match = re.search(r"(\d[\d\.]*)", price_text)
    if not match:
        return None
    try:
        return int(match.group(1).replace(".", ""))
    except ValueError:
        return None


def slug_of(url) -> str:
    if isinstance(url, dict):  # schema.org tambien permite {"@id": url}
        url = url.get("@id", "")
    return str(url or "").rstrip("/").rsplit("/", 1)[-1]


def parse_price(value) -> int:
    """'11290', 11290, '11290.00' -> 11290; '11.290' / '11,290' (miles) -> 11290."""
    text = str(value if value is not None else "").strip()
    if re.fullmatch(r"\d{1,3}([.,]\d{3})+", text):
        text = re.sub(r"[.,]", "", text)
    try:
        return int(round(float(text.replace(",", "."))))
    except ValueError:
        return 0


def parse_product_jsonld(html: str) -> Optional[dict]:
    """Nombre, precio, disponibilidad y categorias desde el JSON-LD de una ficha."""
    product = None
    crumbs: List[dict] = []
    for raw in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', html, re.S):
        try:
            data = json.loads(raw)
        except ValueError:
            continue
        nodes = data.get("@graph", [data]) if isinstance(data, dict) else data
        for node in nodes if isinstance(nodes, list) else []:
            if not isinstance(node, dict):
                continue
            if node.get("@type") == "Product" and product is None:
                product = node
            elif node.get("@type") == "BreadcrumbList":
                crumbs = sorted(node.get("itemListElement", []), key=lambda i: i.get("position", 0))
    if not product:
        return None
    offers = product.get("offers") or {}
    if isinstance(offers, list):
        offers = offers[0] if offers else {}
    price = parse_price(offers.get("price") or offers.get("lowPrice"))
    # Breadcrumb: [inicio, categoria principal, subcategoria..., producto]
    cats = [slug_of(c.get("item", "")) for c in crumbs[1:-1] if isinstance(c, dict)]
    return {
        "name": clean_text(unescape(str(product.get("name", "")))),
        "price": price,
        "availability": slug_of(str(offers.get("availability", ""))),
        "top": cats[0] if cats else "",
        "subs": cats[1:],
    }


def scrape_powerenergy() -> tuple:
    """PowerEnergy: fichas del sitemap; precio y categoria desde su JSON-LD.

    Devuelve (productos por categoria, incidencias, ok). ok=False si el sitio no
    respondio bien: sitemap caido, bloqueo o demasiadas fichas sin leer.
    """
    grouped: Dict[str, List[ProductPrice]] = {f"PowerEnergy::{c}": [] for c in PE_TOP_CATEGORIES.values()}
    issues: List[dict] = []
    scraped_at = datetime.now(timezone.utc).isoformat()
    session = requests.Session()
    session.headers.update(HEADERS)
    try:
        resp = session.get(PE_SITEMAP, timeout=TIMEOUT)
        resp.raise_for_status()
    except Exception as exc:
        logger.error("PowerEnergy sitemap: %s", exc)
        issues.append({"competitor": "PowerEnergy", "category": "sitemap", "error": f"No se pudo leer el sitemap: {exc}"})
        return grouped, issues, False
    urls = re.findall(r"<loc>(https://powerenergy\.cl/producto/[^<]+)</loc>", resp.text)
    if PE_MAX_PRODUCTS:
        urls = urls[:PE_MAX_PRODUCTS]
    logger.info("PowerEnergy: %s fichas en el sitemap", len(urls))
    failures = consecutive = packs = unmapped = 0
    stopped = False
    for n, url in enumerate(urls, 1):
        if n % 100 == 0:
            logger.info("PowerEnergy: %s/%s fichas", n, len(urls))
        if PE_PACK_PATTERN.search(slug_of(url)):
            packs += 1
            continue
        time.sleep(PE_DELAY)
        try:
            resp = session.get(url, timeout=TIMEOUT)
            if resp.status_code != 200:
                raise RuntimeError(f"HTTP {resp.status_code}")
            info = parse_product_jsonld(resp.text)
            consecutive = 0
        except Exception as exc:
            logger.warning("PowerEnergy %s: %s", url, exc)
            failures += 1
            consecutive += 1
            if consecutive >= PE_MAX_CONSECUTIVE_FAILURES:
                stopped = True
                logger.error("PowerEnergy: %s fallas seguidas, se detiene (posible bloqueo).", consecutive)
                break
            continue
        if not info or not info["name"] or info["price"] < PE_MIN_PRICE:
            continue
        category = PE_TOP_CATEGORIES.get(info["top"])
        if not category:
            unmapped += 1
            continue
        if (PE_EXCLUDED_SUBCATEGORIES.intersection(info["subs"])
                or PE_PACK_PATTERN.search(info["name"])
                or PE_EXCLUDED_NAME_PATTERN.search(info["name"])):
            continue
        grouped[f"PowerEnergy::{category}"].append(ProductPrice(
            competitor="PowerEnergy",
            category=category,
            name=info["name"],
            price_clp=info["price"],
            price_raw=format_clp(info["price"]),
            url=url,
            scraped_at=scraped_at,
            availability=info["availability"],
        ))
    for key, products in grouped.items():
        logger.info("%s: %s productos", key.replace("::", " "), len(products))
    logger.info("PowerEnergy: %s packs omitidos, %s fichas de otras categorias", packs, unmapped)
    ok = not stopped and failures <= len(urls) * PE_MAX_FAILURE_RATIO
    if failures:
        logger.warning("PowerEnergy: %s de %s fichas no se pudieron leer", failures, len(urls))
        detail = " (se detuvo por fallas seguidas: posible bloqueo)" if stopped else ""
        issues.append({"competitor": "PowerEnergy", "category": "fichas",
                       "error": f"{failures} de {len(urls)} fichas no se pudieron leer{detail}"})
    return grouped, issues, ok


def scrape_tecnoiluminacion() -> Dict[str, List[ProductPrice]]:
    """Scrape TecnoIluminacion category pages (PrestaShop)."""
    grouped: Dict[str, List[ProductPrice]] = {}
    scraped_at = datetime.now(timezone.utc).isoformat()
    session = requests.Session()
    session.headers.update(HEADERS)

    # Warm up session with homepage to get cookies
    try:
        logger.info("Tecno: warming up session...")
        home_resp = session.get("https://tecnoiluminacion.cl/", timeout=TIMEOUT)
        logger.info("Tecno homepage: status=%s len=%s", home_resp.status_code, len(home_resp.text))
    except Exception as exc:
        logger.warning("Tecno homepage warmup failed: %s", exc)

    for category, base_url in TECNO_CATEGORIES.items():
        key = f"TecnoIluminacion::{category}"
        products: List[ProductPrice] = []
        seen_names: set = set()
        for page in range(1, TECNO_MAX_PAGES + 1):
            url = base_url if page == 1 else f"{base_url}?page={page}"
            try:
                time.sleep(1.5)
                logger.info("Tecno: GET %s", url)
                resp = session.get(url, timeout=TIMEOUT)
                logger.info("Tecno %s p%s: status=%s len=%s", category, page, resp.status_code, len(resp.text))
                if resp.status_code != 200:
                    break
                soup = BeautifulSoup(resp.text, "html.parser")
                items = soup.select(".product-miniature")
                if not items:
                    items = soup.select("article[data-id-product]")
                if not items:
                    items = soup.select(".js-product-miniature")
                if not items:
                    logger.info("Tecno %s p%s: no products found.", category, page)
                    break
                for item in items:
                    name_el = item.select_one(".product-title a, h3.h3 a, h2 a")
                    name = clean_text(name_el.get_text(" ", strip=True)) if name_el else ""
                    if not name or name in seen_names:
                        continue
                    price_el = item.select_one(".price, .product-price-and-shipping .price")
                    price_raw = clean_text(price_el.get_text(" ", strip=True)) if price_el else ""
                    price_clp = extract_price_clp(price_raw)
                    if not price_clp:
                        continue
                    link_el = item.select_one("a[href]")
                    prod_url = link_el["href"] if link_el and link_el.get("href") else base_url
                    if not prod_url.startswith("http"):
                        prod_url = urljoin(base_url, prod_url)
                    seen_names.add(name)
                    products.append(ProductPrice(
                        competitor="TecnoIluminacion",
                        category=category,
                        name=name,
                        price_clp=price_clp,
                        price_raw=price_raw,
                        url=prod_url,
                        scraped_at=scraped_at,
                    ))
                logger.info("Tecno %s p%s: %s items, %s total", category, page, len(items), len(products))
                next_link = soup.select_one('a.next, a[rel="next"], li.pagination_next a')
                if not next_link:
                    break
            except Exception as exc:
                logger.exception("Tecno %s p%s error: %s", category, page, exc)
                break
        grouped[key] = products
        logger.info("TecnoIluminacion %s: %s productos", category, len(products))
    return grouped

def scrape_all() -> tuple:
    """Devuelve (productos por competidor::categoria, incidencias, PowerEnergy ok)."""
    grouped: Dict[str, List[ProductPrice]] = {}
    logger.info("Modo de ejecucion: %s", SCRAPER_MODE)

    # PowerEnergy siempre se ejecuta
    pe_grouped, issues, pe_ok = scrape_powerenergy()
    grouped.update(pe_grouped)

    if SCRAPER_MODE == "all":
        # Megabright y TecnoIluminacion solo en modo manual
        grouped.update(scrape_wc_api("Megabright", MB_API_BASE, MB_CATEGORIES))
        grouped.update(scrape_tecnoiluminacion())
    else:
        logger.info("Modo auto: omitiendo Megabright y TecnoIluminacion (requieren IP residencial)")
        # Crear entradas vacias para que aparezcan en el reporte
        scraped_at = datetime.now(timezone.utc).isoformat()
        for cat in ["Proyectores LED", "Paneles LED", "Campanas LED", "Tubos LED"]:
            grouped[f"Megabright::{cat}"] = []
            grouped[f"TecnoIluminacion::{cat}"] = []

    return grouped, issues, pe_ok

def build_json_payload(grouped: Dict[str, List[ProductPrice]], issues: Optional[List[dict]] = None) -> dict:
    generated_at = datetime.now(timezone.utc).isoformat()
    competitors_summary: Dict = {}
    errors: List = list(issues or [])
    for key, products in grouped.items():
        competitor, category = key.split("::", 1)
        if not products:
            errors.append({"competitor": competitor, "category": category, "error": "Sin resultados"})
            continue
        for item in products:
            competitors_summary.setdefault(item.competitor, {})
            competitors_summary[item.competitor].setdefault(item.category, [])
            competitors_summary[item.competitor][item.category].append(asdict(item))
    return {
        "generated_at": generated_at,
        "currency": "CLP",
        "scraper_mode": SCRAPER_MODE,
        "competitors": competitors_summary,
        "errors": errors,
    }

def format_clp(value: Optional[int]) -> str:
    if value is None:
        return "N/D"
    return f"${value:,}".replace(",", ".")


def generate_markdown(payload: dict) -> str:
    generated_at = payload.get("generated_at", "")
    mode = payload.get("scraper_mode", "all")
    cd = payload.get("competitors", {})
    errors = payload.get("errors", [])

    comps = ["PowerEnergy", "Megabright", "TecnoIluminacion"]
    cats = ["Proyectores LED", "Paneles LED", "Campanas LED", "Tubos LED"]

    md = [
        "# Reporte comparativo de precios - Competencia",
        f"\nGenerado: {generated_at}\n",
    ]

    # -- Nota sobre competidores bloqueados --
    md.append("## Nota importante\n")
    md.append("> **Megabright** y **TecnoIluminacion** bloquean conexiones desde IPs de data center")
    md.append("> (Cloudflare WAF y bloqueo TCP respectivamente). Sus datos solo se actualizan")
    md.append("> mediante ejecucion manual del scraper desde una IP residencial:")
    md.append("> ")
    md.append('> ```bash')
    md.append("> SCRAPER_MODE=all python scripts/scraper_precios.py")
    md.append('> ```')
    md.append("> ")
    md.append("> La ejecucion automatica quincenal (GitHub Actions) solo captura datos de **PowerEnergy**.\n")

    md.append("## Resumen\n")
    md.append("| Categoria | Competidor | Min | Max | Productos |")
    md.append("|---|---|---:|---:|---:|")
    for cat in cats:
        for comp in comps:
            items = cd.get(comp, {}).get(cat, [])
            prices = [i["price_clp"] for i in items if i.get("price_clp")]
            lo = format_clp(min(prices)) if prices else "N/D"
            hi = format_clp(max(prices)) if prices else "N/D"
            md.append(f"| {cat} | {comp} | {lo} | {hi} | {len(items)} |")

    md.append("\n## Detalle\n")
    for comp in comps:
        if comp not in cd:
            continue
        md.append(f"### {comp}\n")
        md.append("| Categoria | Producto | Precio |")
        md.append("|---|---|---:|")
        for cat in cats:
            for item in cd[comp].get(cat, []):
                md.append(f"| {item['category']} | {item['name'][:60]} | {format_clp(item['price_clp'])} |")
        md.append("")

    md.append("\n## Incidencias\n")
    if errors:
        for e in errors:
            md.append(f"- **{e['competitor']}** / {e['category']}: {e['error']}")
    else:
        md.append("- Sin incidencias.")

    return "\n".join(md)

def main() -> None:
    ensure_data_dir()
    grouped, issues, pe_ok = scrape_all()
    payload = build_json_payload(grouped, issues)

    with JSON_OUTPUT.open("w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    report = generate_markdown(payload)
    with MD_OUTPUT.open("w", encoding="utf-8") as f:
        f.write(report)

    # La comparacion con eLIGHTS no debe impedir el reporte de precios: si falla, se
    # informa y la ejecucion termina con error despues de escribir el reporte.
    comparison_ok = True
    try:
        sys.path.insert(0, str(BASE_DIR))
        import comparar_precios
        comp = comparar_precios.run(payload, DATA_DIR)
        logger.info("Comparacion con eLIGHTS: %s emparejados, %s sin equivalente, %s inconsistencias",
                    len(comp.matches), len(comp.unmatched), len(comp.inconsistencies))
    except Exception:
        comparison_ok = False
        logger.exception("No se pudo comparar con el catalogo de eLIGHTS")

    total = sum(len(v) for v in grouped.values())
    logger.info("Scraping finalizado. Total: %s productos (modo: %s)", total, SCRAPER_MODE)
    logger.info("JSON: %s", JSON_OUTPUT)
    logger.info("Markdown: %s", MD_OUTPUT)

    # PowerEnergy es la unica fuente automatica: si no trae nada o el sitio fallo
    # (bloqueo, muchas fichas sin leer), falla en vez de mandar un reporte vacio o
    # incompleto (GitHub avisa por correo cuando un workflow falla).
    pe_total = sum(len(v) for k, v in grouped.items() if k.startswith("PowerEnergy::"))
    if pe_total == 0 or not pe_ok:
        logger.error("PowerEnergy: %s productos, lectura %s. Revisar si cambio o bloquea su sitio.",
                     pe_total, "OK" if pe_ok else "con fallas")
        sys.exit(1)
    if not comparison_ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
