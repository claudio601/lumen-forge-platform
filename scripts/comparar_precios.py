#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Comparacion de precios: competencia frente al catalogo de eLIGHTS.

Lo usa scripts/scraper_precios.py despues de leer a la competencia, y tambien se
corre solo, sobre un JSON ya generado (por ejemplo, el de una ejecucion manual
con SCRAPER_MODE=all desde una IP residencial):

  python scripts/comparar_precios.py scripts/data/precios_competencia.json

Escribe en scripts/data/ (gitignored; se envia por correo y queda como artefacto):
  comparacion_precios.md   tabla de equivalencias, brechas e inconsistencias
  comparacion_precios.csv  la misma tabla para Excel (separador ';', UTF-8 con BOM)

Datos de eLIGHTS: el snapshot de Jumpseller del repo (precios CON IVA, el mismo que
usa el sitio), sin los productos de scripts/jumpseller/denylist.json. Se supone que
la competencia publica CON IVA (tiendas para publico final).

Como se empareja (por potencia y formato, NO por calidad, lumenes ni garantia):
  - mismo tipo (proyector, panel, campana, tubo) y mismas marcas especiales
    (RGB, sensor, estadio, antiexplosivo, emergencia, regulable, 3CCT, 12/24 V,
    equipo con base);
  - proyectores y campanas: misma potencia;
  - paneles: mismo formato (60x60, 120x30, 120x60, 120x15, 60x30);
  - tubos: misma familia (T5/T8) y largo (60, 120, 150 cm).
  Entre los productos de eLIGHTS que calzan se informa el mas barato ("desde") y
  cuantos calzan. Los solares no se comparan: los vatios declarados no son
  comparables entre marcas.
"""
from __future__ import annotations

import csv
import json
import re
import sys
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, FrozenSet, Iterable, List, Optional, Tuple

REPO_DIR = Path(__file__).resolve().parent.parent
SNAPSHOT_PATH = REPO_DIR / "src/data/catalog/jumpseller-snapshot.generated.ts"
DENYLIST_PATH = REPO_DIR / "scripts/jumpseller/denylist.json"
DS1_PATH = REPO_DIR / "src/data/catalog/ds1.ts"
DATA_DIR = REPO_DIR / "scripts/data"
MD_OUTPUT = DATA_DIR / "comparacion_precios.md"
CSV_OUTPUT = DATA_DIR / "comparacion_precios.csv"

# Categorias de Jumpseller que entran en la comparacion (el tipo sale del nombre).
ELIGHTS_CATEGORIES = {
    "proyectores-led", "paneles-led", "campanas-led", "tubos-led", "iluminacion-antiexplosiva",
}
COMPETITOR_TYPES = {
    "Proyectores LED": "proyector",
    "Paneles LED": "panel",
    "Campanas LED": "campana",
    "Tubos LED": "tubo",
}
# Diferencia (eLIGHTS frente al competidor) desde la que se destaca una fila.
ALERT_ABOVE = 0.10    # eLIGHTS mas de 10% mas caro: revisar
ALERT_BELOW = -0.30   # eLIGHTS mas de 30% mas barato: posible margen sin aprovechar
OTHER_TIER_BELOW = -0.60  # mas de 60% bajo el mas barato del competidor: probablemente otra gama
# Inconsistencias de precio dentro de una familia de eLIGHTS: mismo precio con distinta
# potencia solo se informa desde esta potencia (en los chicos es una decision normal).
SAME_PRICE_MIN_WATTS = 100


def normalize(text: str) -> str:
    """Minusculas, sin tildes y con espacios simples."""
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", text.lower()).strip()


# -- Rasgos de un producto ---------------------------------------------------------

FLAG_PATTERNS = {
    "rgb": r"\brgb\b",
    "sensor": r"sensor",
    "estadio": r"estadio|torre profesional",
    "antiexplosivo": r"antiexplosiv|prueba de explosion",
    "emergencia": r"emergencia",
    "regulable": r"regulable|dimerizable|dimeable",
    "3cct": r"\b3 ?cct\b",
    "bajo_voltaje": r"\b(12|24) ?v\b",
    "equipo": r"\b(batten|regleta|equipo)\b",
    "solar": r"\bsolar\b",
}
# Accesorios que Jumpseller cuelga de estas categorias: no son luminarias comparables.
ACCESSORY_PATTERN = re.compile(r"\b(marco|kit|tripode|canoa|soporte|atril|perfil|accesorio)\b")
# Rasgos que se informan pero no impiden el emparejamiento.
NOTE_PATTERNS = {
    "DS1": r"\bds1\b|\bds ?1\b",
    "Philips": r"philips",
    "Cree/Meanwell": r"cree|meanwell|mean well",
}


@dataclass(frozen=True)
class Features:
    kind: str
    watts: Optional[int]
    panel_size: Optional[Tuple[int, int]]
    tube: Optional[Tuple[str, int]]
    flags: FrozenSet[str]
    notes: Tuple[str, ...] = ()


def detect_kind(name: str, hint: Optional[str] = None) -> Optional[str]:
    n = normalize(name)
    if "proyector" in n or "reflector" in n:  # antes que campana: «Proyector Campana LED Torre»
        return "proyector"
    if "campana" in n or "ufo" in n or "high bay" in n:
        return "campana"
    if re.search(r"\b(tubo|batten|regleta)\b", n) or re.search(r"\bequipo flat\b", n):
        return "tubo"
    if "panel" in n:
        return "panel"
    return hint


def detect_watts(name: str) -> Optional[int]:
    m = re.search(r"(\d+(?:[.,]\d+)?)\s*w\b", normalize(name))
    return int(float(m.group(1).replace(",", "."))) if m else None


def detect_panel_size(name: str) -> Optional[Tuple[int, int]]:
    """'603 X 1203', '600x600 mm', '120X60 CM.', '60 X 120' -> (60, 120) ordenado, en cm."""
    n = normalize(name)
    m = re.search(r"(\d{2,4})\s*x\s*(\d{2,4})", n)
    if not m:
        return None
    dims = []
    for raw in m.groups():
        v = int(raw)
        cm = v / 10 if v >= 150 else v  # 603 mm -> 60 cm; 153 mm -> 15 cm
        dims.append(int(round(cm / 15.0) * 15))  # formatos de 15 en 15 cm
    a, b = sorted(dims)
    return (a, b) if a > 0 else None


# Largo estandar de un tubo segun su potencia, si el nombre no lo dice (T5/T8 de 9-10W: 60 cm;
# de 14 a 20W: 120 cm; de 22 a 26W: 150 cm).
TUBE_LENGTH_BY_WATTS = ((8, 10, 60), (14, 20, 120), (22, 26, 150))


def detect_tube(name: str) -> Optional[Tuple[str, int]]:
    n = normalize(name)
    family = re.search(r"\bt\s?(5|8)\b", n)
    length = re.search(r"(\d{2,4})\s*(cm|mm)\b", n)
    if length:
        value = int(length.group(1))
        cm = int(round((value / 10 if length.group(2) == "mm" else value) / 30.0) * 30)
    else:
        watts = detect_watts(name)
        cm = next((c for lo, hi, c in TUBE_LENGTH_BY_WATTS if watts and lo <= watts <= hi), None)
        if not cm:
            return None
    return (f"T{family.group(1)}" if family else "", cm)


def features(name: str, kind_hint: Optional[str] = None) -> Optional[Features]:
    kind = detect_kind(name, kind_hint)
    if not kind:
        return None
    n = normalize(name)
    if ACCESSORY_PATTERN.search(n):
        return None
    flags = {flag for flag, pattern in FLAG_PATTERNS.items() if re.search(pattern, n)}
    if kind == "tubo" and re.search(r"\bequipo flat\b", n):
        flags.add("flat")
    notes = tuple(label for label, pattern in NOTE_PATTERNS.items() if re.search(pattern, n))
    return Features(
        kind=kind,
        watts=detect_watts(name),
        panel_size=detect_panel_size(name) if kind == "panel" else None,
        tube=detect_tube(name) if kind == "tubo" else None,
        flags=frozenset(flags),
        notes=notes,
    )


def comparable_key(f: Features) -> Optional[tuple]:
    """Clave de emparejamiento, o None si el producto no se puede comparar."""
    if "solar" in f.flags:
        return None
    if f.kind in ("proyector", "campana"):
        return (f.kind, f.watts, f.flags) if f.watts else None
    if f.kind == "panel":
        return (f.kind, f.panel_size, f.flags) if f.panel_size else None
    if f.kind == "tubo":
        if not f.tube:
            return None
        family, length = f.tube
        # Una regleta (equipo) T5/T8 compite con un batten del mismo largo aunque el
        # competidor no diga la familia; un tubo suelto se compara con su familia.
        if "equipo" in f.flags:
            return (f.kind, length, f.flags)
        return (f.kind, family, length, f.flags) if family else None
    return None


# -- Catalogo de eLIGHTS -----------------------------------------------------------

@dataclass
class ElightsProduct:
    jumpseller_id: int
    name: str
    price: int
    ds1: bool
    feats: Features


def _json_array_after(text: str, marker: str) -> list:
    """El arreglo JSON asignado a `marker` en un archivo .ts generado (`marker: T[] = [...]`)."""
    start = text.index("= [", text.index(marker)) + 2
    value, _ = json.JSONDecoder().raw_decode(text, start)
    return value


def load_ds1_ids(path: Path = DS1_PATH) -> set:
    """Ids de Jumpseller de las lineas con certificado D.S. N°1 (DS1_CERTIFIED_LINES)."""
    text = path.read_text(encoding="utf-8")
    block = text[text.index("DS1_CERTIFIED_LINES"):]
    block = block[:block.index("\n};")]
    return {int(i) for ids in re.findall(r"ids:\s*\[([^\]]*)\]", block) for i in re.findall(r"\d+", ids)}


def load_elights(snapshot_path: Path = SNAPSHOT_PATH, denylist_path: Path = DENYLIST_PATH,
                 ds1_path: Path = DS1_PATH) -> List[ElightsProduct]:
    products = _json_array_after(snapshot_path.read_text(encoding="utf-8"), "jumpsellerSnapshot")
    denied = set(json.loads(denylist_path.read_text(encoding="utf-8")).get("ids", []))
    ds1_ids = load_ds1_ids(ds1_path)
    out: List[ElightsProduct] = []
    for p in products:
        if p["jumpseller_id"] in denied or not ELIGHTS_CATEGORIES.intersection(p.get("categories", [])):
            continue
        prices = [v["price"] for v in p.get("variants", []) if v.get("price")] or [p.get("price")]
        price = min(x for x in prices if x)
        f = features(p["name"])
        if not f or not price:
            continue
        out.append(ElightsProduct(p["jumpseller_id"], p["name"], int(price), p["jumpseller_id"] in ds1_ids, f))
    return out


# -- Comparacion -------------------------------------------------------------------

@dataclass
class Match:
    competitor: str
    category: str
    name: str
    price: int
    url: str
    availability: str
    notes: Tuple[str, ...]
    elights: Optional[ElightsProduct] = None
    options: int = 0
    elights_ds1: Optional[ElightsProduct] = None
    reason: str = ""

    @property
    def diff(self) -> Optional[float]:
        if not self.elights or not self.price:
            return None
        return self.elights.price / self.price - 1


@dataclass
class Headroom:
    """Un producto de eLIGHTS frente al equivalente mas barato de la competencia."""
    elights: ElightsProduct
    competitor: Match

    @property
    def diff(self) -> float:
        return self.elights.price / self.competitor.price - 1


@dataclass
class Comparison:
    matches: List[Match] = field(default_factory=list)
    headroom: List[Headroom] = field(default_factory=list)
    unmatched: List[Match] = field(default_factory=list)
    skipped: List[Match] = field(default_factory=list)
    inconsistencies: List[str] = field(default_factory=list)


def compare(payload: dict, catalog: List[ElightsProduct]) -> Comparison:
    index: Dict[tuple, List[ElightsProduct]] = {}
    for p in catalog:
        key = comparable_key(p.feats)
        if key:
            index.setdefault(key, []).append(p)
    result = Comparison()
    cheapest_rival: Dict[int, Match] = {}  # jumpseller_id -> equivalente mas barato del competidor
    for competitor, cats in sorted(payload.get("competitors", {}).items()):
        for category, items in cats.items():
            for item in items:
                price = item.get("price_clp")
                if not price:
                    continue
                f = features(item.get("name", ""), COMPETITOR_TYPES.get(category))
                row = Match(competitor, category, item.get("name", ""), int(price), item.get("url", ""),
                            item.get("availability", ""), f.notes if f else ())
                key = comparable_key(f) if f else None
                if key is None:
                    row.reason = "solar: vatios no comparables" if f and "solar" in f.flags else "sin potencia o formato"
                    result.skipped.append(row)
                    continue
                candidates = sorted(index.get(key, []), key=lambda p: (p.price, p.jumpseller_id))
                if not candidates:
                    result.unmatched.append(row)
                    continue
                row.elights, row.options = candidates[0], len(candidates)
                if "DS1" in row.notes:
                    row.elights_ds1 = next((p for p in candidates if p.ds1), None)
                result.matches.append(row)
                for p in candidates:
                    best = cheapest_rival.get(p.jumpseller_id)
                    if best is None or row.price < best.price:
                        cheapest_rival[p.jumpseller_id] = row
    by_id = {p.jumpseller_id: p for p in catalog}
    result.headroom = [Headroom(by_id[i], m) for i, m in cheapest_rival.items()]
    result.inconsistencies = find_inconsistencies(catalog)
    return result


def family_key(name: str) -> str:
    """Nombre sin potencia ni largo, para agrupar una linea de productos."""
    n = normalize(name)
    n = re.sub(r"\d+(?:[.,]\d+)?\s*w\b", " ", n)
    n = re.sub(r"\d+\s*(cm|mm)\b\.?", " ", n)
    return re.sub(r"[^a-z0-9]", "", n)


def find_inconsistencies(catalog: Iterable[ElightsProduct]) -> List[str]:
    """Productos de una misma linea donde el de mas potencia cuesta menos (o lo mismo, desde 100W)."""
    families: Dict[str, List[ElightsProduct]] = {}
    for p in catalog:
        if p.feats.watts:
            families.setdefault(family_key(p.name), []).append(p)
    found: List[str] = []
    for members in families.values():
        members = sorted(members, key=lambda p: (p.feats.watts, p.price))
        for small, big in zip(members, members[1:]):
            if big.feats.watts == small.feats.watts:
                continue
            if big.price < small.price:
                found.append(f"{big.name} ({format_clp(big.price)}) cuesta menos que {small.name} "
                             f"({format_clp(small.price)})")
            elif big.price == small.price and small.feats.watts >= SAME_PRICE_MIN_WATTS:
                found.append(f"{small.name} y {big.name} cuestan lo mismo ({format_clp(big.price)})")
    return sorted(found)


# -- Salidas -----------------------------------------------------------------------

def format_clp(value: Optional[int]) -> str:
    return "N/D" if value is None else f"${value:,}".replace(",", ".")


def format_pct(value: Optional[float]) -> str:
    if value is None:
        return "N/D"
    return f"{value * 100:+.0f}%".replace("+0%", "0%").replace("-0%", "0%")


def _cell(text: str, limit: int = 70) -> str:
    text = (text or "").replace("|", "/")
    return text if len(text) <= limit else text[:limit - 1] + "…"


def generate_markdown(comp: Comparison, payload: dict) -> str:
    md = [
        "# Comparación de precios: competencia frente a eLIGHTS",
        "",
        f"Datos de la competencia: {payload.get('generated_at', 'N/D')} (modo {payload.get('scraper_mode', 'N/D')}).",
        "Precios de eLIGHTS: catálogo de Jumpseller del repo, con IVA. Se supone que la competencia publica con IVA.",
        "Se compara por potencia y formato, **no** por lúmenes, driver ni garantía: una diferencia grande puede ser otra gama.",
        "",
    ]
    above = [m for m in comp.matches if m.diff is not None and m.diff > ALERT_ABOVE]
    below = sorted((h for h in comp.headroom if h.diff < ALERT_BELOW), key=lambda h: h.diff)
    md += ["## Resumen", "",
           "- **Precio de entrada**: el producto más barato de eLIGHTS frente a cada producto equivalente del "
           "competidor (¿quién tiene la opción más económica?).",
           "- **Toda la línea**: cada producto de eLIGHTS frente al equivalente más barato del competidor (incluye "
           "nuestras gamas altas frente a sus económicos, por eso sale más alta).", "",
           "| Categoría | Productos del competidor emparejados | Mediana, precio de entrada | Productos eLIGHTS "
           "comparados | Mediana, toda la línea | Productos del competidor sin equivalente |",
           "|---|---:|---:|---:|---:|---:|"]

    def median(values: List[float]) -> Optional[float]:
        values = sorted(values)
        return values[len(values) // 2] if values else None

    for cat in sorted({m.category for m in comp.matches + comp.unmatched}):
        entry = [m.diff for m in comp.matches if m.category == cat and m.diff is not None]
        line = [h.diff for h in comp.headroom if h.competitor.category == cat]
        missing = sum(1 for m in comp.unmatched if m.category == cat)
        md.append(f"| {cat} | {len(entry)} | {format_pct(median(entry))} | {len(line)} | "
                  f"{format_pct(median(line))} | {missing} |")
    md.append("")

    def table(rows: List[Match], title: str, intro: str) -> None:
        md.extend([f"## {title}", "", intro, ""])
        if not rows:
            md.extend(["- Ninguno.", ""])
            return
        md.append("| Competidor | Producto | Precio | eLIGHTS desde | Producto eLIGHTS | Dif. | Opc. | Nota |")
        md.append("|---|---|---:|---:|---|---:|---:|---|")
        for m in rows:
            note = ", ".join(m.notes)
            if m.elights_ds1:
                note += f" · eLIGHTS con D.S. N°1 desde {format_clp(m.elights_ds1.price)} (versión cálida)"
            elif "DS1" in m.notes:
                note += " · eLIGHTS sin equivalente con D.S. N°1"
            if m.availability == "OutOfStock":
                note += " · sin stock en el competidor"
            md.append(f"| {m.competitor} | [{_cell(m.name, 60)}]({m.url}) | {format_clp(m.price)} | "
                      f"{format_clp(m.elights.price)} | {_cell(m.elights.name, 55)} | {format_pct(m.diff)} | "
                      f"{m.options} | {note.strip(' ·')} |")
        md.append("")

    table(sorted(above, key=lambda m: -m.diff), "eLIGHTS más caro (revisar)",
          f"eLIGHTS cuesta más de {ALERT_ABOVE:.0%} sobre el competidor en un producto equivalente.")
    md.extend(["## eLIGHTS mucho más barato (posible margen sin aprovechar)", "",
               f"Productos de eLIGHTS que cuestan más de {abs(ALERT_BELOW):.0%} menos que el equivalente **más barato** "
               "de la competencia (así no cuentan los productos premium). Confirmar con el costo antes de subir un precio.",
               ""])
    if below:
        md += ["| Producto eLIGHTS | Precio | Competidor más barato | Producto | Precio | Dif. | Nota |",
               "|---|---:|---|---|---:|---:|---|"]
        for h in below:
            m = h.competitor
            note = ", ".join(m.notes)
            if h.diff < OTHER_TIER_BELOW:
                note += " · probablemente otra gama"
            md.append(f"| {_cell(h.elights.name, 60)} | {format_clp(h.elights.price)} | {m.competitor} | "
                      f"[{_cell(m.name, 55)}]({m.url}) | {format_clp(m.price)} | {format_pct(h.diff)} | "
                      f"{note.strip(' ·')} |")
    else:
        md.append("- Ninguno.")
    md.append("")
    ds1 = [m for m in comp.matches if "DS1" in m.notes]
    table(sorted(ds1, key=lambda m: (m.category, m.price)), "Productos con «DS1» en el nombre del competidor",
          "Compara también con el producto de eLIGHTS con certificado D.S. N°1 (solo sus versiones cálidas).")
    table(sorted(comp.matches, key=lambda m: (m.category, m.competitor, m.diff if m.diff is not None else 0)),
          "Tabla completa de equivalencias", "Todos los productos emparejados, por categoría.")

    md.extend(["## Sin equivalente en eLIGHTS", "",
               "Productos del competidor sin un producto de eLIGHTS del mismo tipo, potencia o formato y rasgos "
               "(posibles brechas del catálogo).", ""])
    if comp.unmatched:
        md += ["| Competidor | Categoría | Producto | Precio |", "|---|---|---|---:|"]
        for m in sorted(comp.unmatched, key=lambda m: (m.category, m.price)):
            md.append(f"| {m.competitor} | {m.category} | [{_cell(m.name)}]({m.url}) | {format_clp(m.price)} |")
    else:
        md.append("- Ninguno.")
    md.append("")
    if comp.skipped:
        md.extend(["## No comparados", ""])
        for m in sorted(comp.skipped, key=lambda m: (m.reason, m.name)):
            md.append(f"- {m.competitor}: {m.name} ({format_clp(m.price)}): {m.reason}")
        md.append("")

    md.extend(["## Inconsistencias en el catálogo de eLIGHTS", "",
               "Misma línea de productos en que el de más potencia cuesta menos (o lo mismo, desde "
               f"{SAME_PRICE_MIN_WATTS}W). Corregir en Jumpseller si no es intencional.", ""])
    md.extend([f"- {line}" for line in comp.inconsistencies] or ["- Ninguna."])
    md.append("")
    return "\n".join(md)


CSV_HEADER = ["Competidor", "Categoria", "Producto competidor", "Precio competidor", "Disponibilidad",
              "Producto eLIGHTS", "jumpseller_id", "Precio eLIGHTS", "Diferencia %", "Opciones eLIGHTS",
              "eLIGHTS DS1 desde", "Nota", "URL competidor"]


def write_csv(comp: Comparison, path: Path) -> None:
    with path.open("w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh, delimiter=";")
        w.writerow(CSV_HEADER)
        for m in sorted(comp.matches + comp.unmatched, key=lambda m: (m.category, m.competitor, m.name)):
            e = m.elights
            w.writerow([
                m.competitor, m.category, m.name, m.price, m.availability,
                e.name if e else "SIN EQUIVALENTE", e.jumpseller_id if e else "", e.price if e else "",
                f"{m.diff * 100:.1f}".replace(".", ",") if m.diff is not None else "",
                m.options or "", m.elights_ds1.price if m.elights_ds1 else "", ", ".join(m.notes), m.url,
            ])


def run(payload: dict, out_dir: Path = DATA_DIR) -> Comparison:
    comp = compare(payload, load_elights())
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / MD_OUTPUT.name).write_text(generate_markdown(comp, payload), encoding="utf-8")
    write_csv(comp, out_dir / CSV_OUTPUT.name)
    return comp


def main(argv: List[str]) -> None:
    source = Path(argv[1]) if len(argv) > 1 else DATA_DIR / "precios_competencia.json"
    out_dir = Path(argv[2]) if len(argv) > 2 else DATA_DIR
    comp = run(json.loads(source.read_text(encoding="utf-8")), out_dir)
    print(f"Comparados: {len(comp.matches)} · sin equivalente: {len(comp.unmatched)} · "
          f"no comparados: {len(comp.skipped)} · inconsistencias: {len(comp.inconsistencies)}")
    print(f"Escrito en {out_dir}")


if __name__ == "__main__":
    main(sys.argv)
