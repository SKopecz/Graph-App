# Graph-App

Web-App (PWA) zum Üben von Funktionsgraphen: Die App gibt eine Funktion vor,
man skizziert den Graphen mit dem Finger im Koordinatensystem und bekommt
Rückmeldung zu Verlauf, Nullstellen, Extrempunkten und Asymptoten.

## Starten

Kein Build-Schritt, keine Abhängigkeiten:

    npm start        # http://localhost:8000
    npm test         # Tests (Node 20 oder neuer)

## Auf dem Handy nutzen

Die Dateien auf einen Webserver mit HTTPS legen, z. B. GitHub Pages
(Settings → Pages → Branch auswählen, Ordner `/`). Danach die Seite in Chrome
öffnen und im Menü „Zum Startbildschirm hinzufügen“ wählen. Nach dem ersten
Laden funktioniert die App auch offline.

## Bedienung

Tippen setzt einen Hilfspunkt (rastet nahe an Gitterlinien ein, nochmal tippen
entfernt ihn). Striche, die nah daran vorbeiführen, werden hindurchgezogen
(`js/magnet.js`). Hilfspunkte selbst werden nicht bewertet.

Ein Finger zeichnet, zwei Finger zoomen und verschieben (bis 8-fach); am
Computer gehen die Tasten − / + / 1× oder Strg + Mausrad. Bewertet wird immer in
Koordinateneinheiten, unabhängig vom Zoom.

## Stufen

Leitidee: Der Graph lässt sich direkt aus dem Term zeichnen, ohne Kurvendiskussion.
Aufgaben haben die Form a · g(b(x − d)) + c mit einer Grundfunktion g:

| Stufe | Inhalt | Beispiel |
|---|---|---|
| 0 | Grundfunktion | √x |
| 1 | eine Verschiebung, in x- oder y-Richtung | √(x+1), √x + 1 |
| 2 | ein Faktor, außen oder innen; −1 ist die Spiegelung | 2√x, √(2x), −√x, √(−x) |
| 3 | zwei Umformungen | 2√x − 1 |
| 4 | drei oder vier Umformungen | −2√(x−1) + 3 |

## Bewertung

- 60 % Verlauf: Abstand zwischen Skizze und Graph in beide Richtungen
  (bis 0,1 Kästchen volle Punktzahl, ab 0,6 Kästchen keine).
- 40 % Merkmale: Nullstellen, Extrempunkte, Achsenschnittpunkt, Randpunkt,
  Asymptoten. Punkte zählen anteilig nach Abstand (bis 0,1 Kästchen voll,
  ab 0,5 gar nicht; bis 0,3 gelten sie als getroffen). Bei schlechtem Verlauf zählen
  Merkmale weniger.
- Steigung: Weicht die Richtung der Skizze ab, werden bis zu 40 % abgezogen
  (bis 5° nichts, ab 25° voll).
- Zusammenhang: Jede Lücke und jeder Sprung kostet 10 % der Note, höchstens 30 %.
  Neu ansetzen ist erlaubt, wenn die Striche auf 0,35 Kästchen anschließen.

Die Toleranzen stehen oben in `js/grading.js` und `js/strokes.js`, die Aufgabentypen in `js/tasks.js`.
Neue Dateien müssen auch in die Liste in `sw.js`. Bei jeder Veröffentlichung die
Versionsnummer in `sw.js` und `js/app.js` hochzählen, dann aktualisiert sich die
installierte App von selbst.
