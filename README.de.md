# Power Flow Flex

Eigenständiges Projekt für eine kompakte Stromflusskarte für Home Assistant. Die gewählte Richtung ist **A2**: abgerundete Rechtecke, separate Werte je Gerät und Leitungen, die mittig am Haus ansetzen.

## Installation

Im Marketplace unter **Per Link hinzufügen** (oder in HACS unter **Benutzerdefinierte Repositorys**) `https://github.com/Kartax/ha-power-flow-flex` als **Dashboard** hinzufügen, installieren und den Browser neu laden. Die [englische Anleitung](README.md#install) enthält die YAML-Konfiguration für eine manuelle Dashboard-Karte.

`prototype/layout-studie.html` bleibt als lokale Vorschau mit Beispieldaten erhalten.

## Verhalten der Karte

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
