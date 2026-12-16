# -*- coding: utf-8 -*-
"""Pruebas de scripts/comparar_precios.py (sin red y sin depender de los precios del dia).

  python -m unittest discover -s scripts -p "test_comparar_precios.py" -v
"""
import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import comparar_precios as cp  # noqa: E402


def product(jid, name, price, ds1=False):
    return cp.ElightsProduct(jid, name, price, ds1, cp.features(name))


def payload(*items):
    competitors = {}
    for category, name, price in items:
        competitors.setdefault("Rival", {}).setdefault(category, []).append({
            "name": name, "price_clp": price, "url": f"https://rival.example/{len(name)}",
            "availability": "InStock",
        })
    return {"generated_at": "2026-12-16T00:00:00+00:00", "scraper_mode": "auto", "competitors": competitors}


class FeaturesTest(unittest.TestCase):
    def test_panel_sizes_in_mm_and_cm(self):
        self.assertEqual(cp.detect_panel_size("Panel LED 603 X 1203 X 35 84W"), (60, 120))
        self.assertEqual(cp.detect_panel_size("PANEL LED 120X60 CM. 80W"), (60, 120))
        self.assertEqual(cp.detect_panel_size("Panel LED 153 X 1203 X 35 6500K"), (15, 120))
        self.assertEqual(cp.detect_panel_size("LED Panel 300 X 1200 X 30 48W"), (30, 120))

    def test_tube_length_and_family(self):
        self.assertEqual(cp.detect_tube("Tubo LED T8 Vidrio 120cm 18W"), ("T8", 120))
        self.assertEqual(cp.detect_tube("TUBO LED T8 OPAL VIDRIO 9W 60CM 220V"), ("T8", 60))
        # Sin largo en el nombre: se deduce de la potencia
        self.assertEqual(cp.detect_tube("TUBO LED T5 OPAL VIDRIO 18W 220V"), ("T5", 120))

    def test_tower_floodlight_is_a_floodlight(self):
        f = cp.features("Proyector Campana LED Torre Profesional 500W DS1")
        self.assertEqual((f.kind, f.watts), ("proyector", 500))
        self.assertIn("estadio", f.flags)
        self.assertIn("DS1", f.notes)

    def test_accessories_are_ignored(self):
        self.assertIsNone(cp.features("60x60 MARCO PARA SOBREPONER PANEL LED CIELO AMERICANO"))
        self.assertIsNone(cp.features("TRIPODE PARA PROYECTOR LED 10W / 20W"))

    def test_solar_is_not_comparable(self):
        self.assertIsNone(cp.comparable_key(cp.features("Proyector Solar Con Sensor 100W")))


class CompareTest(unittest.TestCase):
    def setUp(self):
        self.catalog = [
            product(1, "PROYECTOR LED ULTRA SLIM 100W IP66 NEGRO", 12890),
            product(2, "PROYECTOR LED SLIM SMD 100W IP66", 34890),
            product(3, "PROYECTOR LED SLIM SMD 300W IP66", 97490, ds1=True),
            product(4, "PROYECTOR LED RGB 30W IP66 NEGRO", 28590),
            product(5, "PANEL LED BACKLIGHT 60X60 CM. 48W PARA CIELO AMERICANO", 13590),
            product(6, "60x60 MARCO PARA SOBREPONER PANEL LED CIELO AMERICANO", 6090),
            product(7, "TUBO LED T8 OPAL VIDRIO 9W 60CM 220V", 1890),
            product(8, "TUBO LED T8 OPAL VIDRIO 18W 120CM. 220V", 1500),
            product(9, "PROYECTOR LED ULTRA SLIM 300W IP66 NEGRO", 60690),
        ]
        self.catalog = [p for p in self.catalog if p.feats]

    def test_matches_cheapest_equivalent_with_same_flags(self):
        comp = cp.compare(payload(
            ("Proyectores LED", "Proyector Eco 100W DS1 1% Lumex", 17440),
            ("Proyectores LED", "Proyector 30W RGB Faretto", 18540),
            ("Proyectores LED", "Proyector 100W RGB Faretto", 40290),
        ), self.catalog)
        by_name = {m.name: m for m in comp.matches}
        eco = by_name["Proyector Eco 100W DS1 1% Lumex"]
        self.assertEqual((eco.elights.jumpseller_id, eco.options), (1, 2))  # no el RGB ni el de 300W
        self.assertAlmostEqual(eco.diff, 12890 / 17440 - 1)
        self.assertEqual(by_name["Proyector 30W RGB Faretto"].elights.jumpseller_id, 4)
        self.assertEqual([m.name for m in comp.unmatched], ["Proyector 100W RGB Faretto"])

    def test_ds1_rows_point_to_certified_product(self):
        comp = cp.compare(payload(("Proyectores LED", "Proyector Eco 300W DS1 1% Lumex", 53040)), self.catalog)
        row = comp.matches[0]
        self.assertEqual(row.elights.jumpseller_id, 9)
        self.assertEqual(row.elights_ds1.jumpseller_id, 3)

    def test_panel_ignores_frames(self):
        comp = cp.compare(payload(("Paneles LED", "LED Panel 600 X 600 X 30 48W Luz Fría Lumex", 17340)),
                          self.catalog)
        self.assertEqual(comp.matches[0].elights.jumpseller_id, 5)

    def test_headroom_uses_cheapest_rival(self):
        comp = cp.compare(payload(
            ("Tubos LED", "Tubo LED T8 Vidrio 120cm 18W Luz Fría", 2940),
            ("Tubos LED", "Tubo LED T8 Vidrio 120cm Frío Económico", 2390),
        ), self.catalog)
        headroom = {h.elights.jumpseller_id: h for h in comp.headroom}
        self.assertEqual(headroom[8].competitor.price, 2390)

    def test_inconsistencies(self):
        found = cp.find_inconsistencies(self.catalog)
        self.assertEqual(len(found), 1)
        self.assertIn("TUBO LED T8 OPAL VIDRIO 18W", found[0])

    def test_outputs(self):
        comp = cp.compare(payload(("Proyectores LED", "Proyector 30W RGB Faretto", 18540)), self.catalog)
        md = cp.generate_markdown(comp, payload())
        self.assertIn("## eLIGHTS más caro (revisar)", md)
        self.assertIn("+54%", md)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "c.csv"
            cp.write_csv(comp, path)
            with path.open(encoding="utf-8-sig") as fh:
                rows = list(csv.reader(fh, delimiter=";"))
        self.assertEqual(rows[0], cp.CSV_HEADER)
        self.assertEqual(rows[1][7], "28590")


class RepoDataTest(unittest.TestCase):
    """Lee los archivos reales del repo (formato, no precios)."""

    def test_snapshot_and_ds1_lines_load(self):
        catalog = cp.load_elights()
        self.assertGreater(len(catalog), 50)
        self.assertTrue(all(p.price > 0 for p in catalog))
        self.assertIn(2340383, cp.load_ds1_ids())  # Slim SMD 300W, linea con certificado


if __name__ == "__main__":
    unittest.main()
