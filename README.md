# HexPilot Desktop 1.2.1

TFT-Begleiter für Windows x64 und macOS auf Apple Silicon und Intel. Vergleiche zwei Teams, verschiebe Einheiten auf dem Brett, speichere Strategien und lies Augment-Namen aus einem selbst gewählten Fenster oder Screenshot aus. Konterhinweise sind regelbasierte Einschätzungen. Prüfe erkannte Namen im Spiel.

## Als Spieler starten

1. Lade das passende ZIP aus dem [aktuellen Release](https://github.com/paperboi763/HexPilot/releases/latest) und entpacke es vollständig. Lies die beiliegende Datei `Schnellstart.txt`.
2. Öffne HexPilot. In den Downloads für Version 1.2.1 ist der Community-Server voreingestellt. Bereits gespeicherte Einstellungen bleiben erhalten. Über das Zahnrad kannst du die Verbindung ändern oder trennen. Du brauchst kein Tailscale-Konto.
3. Der erste Start benötigt einen erreichbaren Server mit gültigen Daten. Nach dem Abruf bleibt der letzte Stand bei Ausfällen verfügbar. Der laufende Client fragt alle 15 Minuten nach Änderungen. Über „Jetzt abgleichen“ prüfst du den Server direkt.
4. Spiele für das Overlay im randlosen Fenster. Auf dem Mac erfordert eine Fensteraufnahme die macOS-Berechtigung zur Bildschirmaufnahme. Alternativ kannst du ein Bild auswählen.

Der Client lädt die aktive Saison und enthält kein historisches Meta-Archiv. Gespeicherte Strategien mit eigener Aufstellung kannst du per JSON übertragen. Das Schließen des Fensters lässt die App im Hintergrund aktiv. Beenden kannst du sie im App-Menü.

## Aus dem Quellcode starten

Installiere Node.js 24 LTS. Führe im Hauptverzeichnis nacheinander aus

```sh
npm ci
npm test
npm start
```

Optional setzt `npm run configure -- https://meta.example.org` in `client/server.json` eine öffentliche Vorgabe für den nächsten Build. Ersetze die Beispieladresse. Die Voreinstellung ist offen einsehbar. Nur eine Basisadresse ohne Zugangsdaten verwenden. Mit `{"url":""}` beginnt der Client ohne Vorgabe. Lokal gespeicherte Einstellungen haben Vorrang.

Mit `npm run pack` erzeugst du im Verzeichnis `dist` einen Testbuild für das aktuelle System. Auf dem Mac benötigt die App eine Signatur. Der Workflow übernimmt die lokale Ad-hoc-Signatur.

## Builds über GitHub Actions

Lege den **Inhalt** dieses Ordners einschließlich `.github` direkt im Stammverzeichnis des Repositorys ab. Der Server, sein Cache, private Schlüssel, Bildschirmaufnahmen und persönliche Strategien gehören nicht ins Repository.

1. Hinterlege unter **Settings → Secrets and variables → Actions → Variables → New repository variable** den Namen `HEXPILOT_URL` und die öffentliche HTTPS-Basisadresse. Ohne diese Variable bleibt die Vorgabe aus `client/server.json` erhalten.
2. Starte unter **Actions → HexPilot Desktop → Run workflow** den manuellen Build auf dem Standardbranch. Er erzeugt drei Download-Artefakte. Es erfolgt keine automatische Veröffentlichung.
3. Entpacke jedes Artefakt einmal und teste das enthaltene ZIP auf dem Zielsystem. Die Mac-Testbuilds sind nur ad hoc signiert und nicht notarisiert. Windows hat keine Herausgebersignatur. Für die breite Verteilung sind eine Apple Developer ID mit Notarisierung und eine Windows-Codesignatur empfehlenswert.
4. Hänge die inneren ZIP-Dateien an einen GitHub Release an und nenne die Serveradresse in den Versionshinweisen. Große Binärdateien gehören in Releases. Bei einem Adresswechsel können bestehende Spieler die Adresse im Zahnrad ändern. Neue Builds übernehmen die aktualisierte Variable. Normale Meta-Updates benötigen keinen neuen Build.

## Daten und Datenschutz

Der Client ruft `GET /v1/meta` über HTTPS auf Port 443, 8443 oder 10000 ab. Er erwartet die HexPilot-API v1 und prüft das Datenformat. Der Server stellt unter `/health` einen Status bereit. Die öffentliche Schnittstelle hat keine Konten. Wer die URL kennt, kann ihre Daten auch unabhängig vom Client abrufen. Für private Tests unterstützt der Client zusätzlich HTTP auf lokalen oder privaten IPv4-Adressen an Port 8765 oder 8766.

Spielstrategien, Favoriten und die Texterkennung bleiben lokal. Der Betreiber, sein HTTPS-Dienst und ggf. Riot Data Dragon für nachgeladene Bilder können beim Abruf Verbindungsdaten wie IP-Adresse und Zeitpunkt verarbeiten. Verlinkte Seiten öffnen sich im Browser. Der Client führt keinen vom Meta-Server gelieferten Programmcode aus.

## Quellen und Freigabe

Der zugehörige Server bezieht Aufstellungen und Tiers von [MetaTFT Pro Comps / Sologesang](https://www.metatft.com/pro-comps) und Spielinformationen von [Riot Data Dragon](https://developer.riotgames.com/docs/tft). Die [frühere Tabelle](https://docs.google.com/spreadsheets/d/e/2PACX-1vQXGfKXwmtXV3JXkkvFW9kcvXtWdEpXq-5uohygcek-qM19CvuWTZYf5VwrgXqwMBVLhVomP0yp_jEZ/pubhtml) ist eine historische Referenz für Set 16 PBE.

Vor der Veröffentlichung das Produkt bei Riot registrieren, die [TFT-Richtlinien](https://developer.riotgames.com/docs/tft) für Overlay und Augment-Erkennung prüfen und die Erlaubnis für den automatischen Abruf und die Weitergabe der Daten mit MetaTFT und den Autoren klären. Siehe [MetaTFT-Nutzungsbedingungen](https://www.metatft.com/tos). Für die Bereitstellung des Dienstes eigene Kontakt- und Datenschutzangaben ergänzen. Die Rechte der Drittanbieter gelten weiter. Hinweise zu mitgelieferten Komponenten stehen in [client/licenses.txt](client/licenses.txt). Eine Lizenz für den eigenen Quellcode wurde noch nicht festgelegt.

HexPilot isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
