#!/usr/bin/env python3
"""tds-ayikla.py — Weicon indirme merkezi sayfalarından TDS listesini çıkarır.

Kullanım: python3 tds-ayikla.py <ham-sayfa-klasoru> <cikti.json>
Girdi: tds-topla.yml görevinin indirdiği sayfa-NN.html dosyaları.
Çıktı (tds-listesi.json):
  {"tarih": "YYYY-MM-DD", "pdf": "https://media.weicon.de/fmds/{id}/dld:inline",
   "belgeler": [["Belge adı", id], ...]}
Belge adı Weicon'da göründüğü gibidir; urun-secenek.js ürün adıyla eşleştirir.
"""
import glob, html, json, re, sys, datetime

KALIP = re.compile(
    r'wei-download-item-title[^>]*>\s*<a href="https://media\.weicon\.de/fmds/(\d+)/dld:inline"[^>]*>\s*(.*?)\s*</a>',
    re.S)

def main(klasor, cikti):
    belgeler = {}
    for f in sorted(glob.glob(klasor + "/sayfa-*.html")):
        s = open(f, encoding="utf-8").read()
        for m in KALIP.finditer(s):
            ad = html.unescape(re.sub(r"\s+", " ", m.group(2))).strip()
            if ad:
                belgeler[int(m.group(1))] = ad
    if len(belgeler) < 50:
        sys.exit("Çok az belge bulundu (%d) — sayfa yapısı değişmiş olabilir, liste güncellenmedi." % len(belgeler))
    liste = sorted(([ad, i] for i, ad in belgeler.items()), key=lambda x: (x[0].lower(), -x[1]))
    veri = {"tarih": datetime.date.today().isoformat(),
            "pdf": "https://media.weicon.de/fmds/{id}/dld:inline",
            "belgeler": liste}
    with open(cikti, "w", encoding="utf-8") as o:
        o.write('{"tarih":%s,"pdf":%s,"belgeler":[\n' % (json.dumps(veri["tarih"]), json.dumps(veri["pdf"])))
        o.write(",\n".join(json.dumps(x, ensure_ascii=False) for x in liste))
        o.write("\n]}\n")
    print("Belge sayısı:", len(liste))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
