# Power Flow Flex

Eigenständiges Projekt für eine kompakte Stromflusskarte für Home Assistant. Die gewählte Richtung ist **A2**: abgerundete Rechtecke, separate Werte je Gerät und Leitungen, die mittig am Haus ansetzen.

## Aktueller Stand

`prototype/layout-studie.html` ist die lokale, eigenständige Layoutstudie mit A2 und den Vergleichsvarianten. Sie öffnet sich ohne Server im Browser und nutzt ausschließlich Beispieldaten. Die Demo unterscheidet nicht konfigurierte Geräte, konfigurierte Geräte mit `n.V.` und Messwerte von `0 W`. Bei einer vorhandenen Batterie ohne konfigurierten Ladestand-Sensor bleibt nur der Ladestand ausgeblendet. Das Repository enthält noch keine installierbare Home-Assistant-Karte.

## Anforderungen für die Umsetzung

- PV und Speicher sind optional. Nicht konfigurierte Geräte, Leitungen und leere Zeilen entfallen. Eine einzelne PV-Anlage wird mittig über dem Haus platziert.
- Ein konfigurierter, aber nicht verfügbarer Sensor bleibt als solcher sichtbar. Ein echter Messwert von `0 W` ist davon zu unterscheiden.
- Je PV-Anlage wird die eigene Leistung angezeigt; je Speicher die eigene Leistung, Richtung und der eigene Ladestand, wenn konfiguriert.
- Zusätzliche Geräte sind frei benennbar und können Verbraucher, Einspeiser oder bidirektional sein. Auto, Wärmepumpe und Pool sind Beispiele, keine fest eingebauten Kategorien.
- Die Anschlüsse bleiben bei verschiedenen Kartenbreiten mittig; das Zielmaß ist maximal etwa 367 × 374 px.

## Lokaler Browsertest

```sh
npm ci
npx playwright install chromium
npm test
```

Der Test prüft die Layouts, die mittigen Hausanschlüsse und sechs Beispielsituationen bei verschiedenen Breiten. Er schreibt Screenshots nach `artifacts/` und greift nicht auf Home Assistant zu.
