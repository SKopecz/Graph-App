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

## Bewertung

- 60 % Verlauf: Abstand zwischen Skizze und Graph in beide Richtungen
  (bis 0,1 Kästchen volle Punktzahl, ab 0,6 Kästchen keine).
- 40 % Merkmale: Nullstellen, Extrempunkte, Achsenschnittpunkt, Randpunkt,
  Asymptoten. Punkte zählen anteilig nach Abstand (bis 0,1 Kästchen voll,
  ab 0,5 gar nicht; bis 0,3 gelten sie als getroffen). Bei schlechtem Verlauf zählen sie weniger.

Die Toleranzen stehen oben in `js/grading.js`, die Aufgabentypen in `js/tasks.js`.
Neue Dateien müssen auch in die Liste in `sw.js`.
