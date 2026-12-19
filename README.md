# NEXUS SPEED

Deutschsprachige React-PWA mit Node-Messbackend. Node 24, npm und einen aktuellen Browser mit Web Workers, Fetch Streams und AbortSignal.timeout verwenden.

```sh
npm ci
npm run build
npm start
```

Der Server liefert unter http://localhost:3000 die Oberfläche und die Messrouten aus. PORT ändert den Port. Für eine Installation außerhalb von localhost HTTPS verwenden. Der statische Build allein enthält kein Backend. Der Service Worker speichert nur die Oberfläche und statische Assets. Messungen benötigen eine Verbindung.

## Messverfahren

- Der Worker vergleicht den Median dreier leerer HTTP-Antworten pro Kandidat. Die Automatik bevorzugt auf localhost den externen Dienst. Bei Ausfall kann sie auf den lokalen Rechner zurückfallen. Eine Messung zum selben Rechner oder im LAN erlaubt keine Aussage über den Internetzugang. Beim Betrieb hinter einem Proxy gehören dessen Limits zum Messergebnis.
- Je Richtung laufen vier parallele Abrufe mit adaptiven Blockgrößen. Eine Anfrage zielt auf etwa 780 ms. Der Mittelwert basiert auf Nutzbytes und performance.now(), soweit möglich ohne das erste halbe Sekundenfenster. Precision misst dreimal und gewichtet die Durchsätze nach Zeit. Downstream zählt eingehende Stream-Chunks. Der gleichursprüngliche Upload verwendet Browserfortschritt und abschließende Serverbestätigung. Externe Uploads zählen erfolgreiche HTTP-Antworten. Die Blocktaktung beeinflusst besonders Minima, Maxima, Stabilitäts- und Bitratenschätzungen.
- Quick misst je Richtung 3 s, Standard und Vergleich 7 s, Precision dreimal 10 s, Bufferbloat je 14 s und Streaming 30 s Upload. Laufende Anfragen werden abgewartet. Gaming und Stability prüfen nur HTTP-Laufzeiten. Der Vergleich benötigt zwei getrennte Durchläufe mit manueller Konfiguration. Im Verlauf die beiden Einträge wählen. PNG exportiert die Auswahl, CSV und JSON die gefilterte Liste. PDF über den Druckdialog speichern.
- Browser, CPU, TLS, WLAN, Warteschlangen, Serverlast, Tab-Drosselung und Transportlimits beeinflussen alle Werte. Die Anzeige skaliert bis 10 Gbit/s. Eine Genauigkeit bei dieser Geschwindigkeit ist unbestätigt. Für einen öffentlichen Betrieb Hosting-Kapazität, Zugriffsschutz, Traffic-Kosten und Ratenlimits prüfen. Reverse-Proxy-Pufferung, Kompression und Caching für die Messrouten abschalten. Der Server validiert Blockgrößen und speichert keine IP-Adressen.
- Lastanstieg ist der größere der beiden Mediananstiege gegenüber Leerlauf. Die Kurve stellt Proben in ihrer Reihenfolge dar, der Tooltip zeigt den Zeitpunkt. Rot markiert HTTP-Fehler und Latenzen über Grundmedian + 30 ms. Ein HTTP-Fehler beweist weder einen Leitungsabbruch noch Paketverlust. TCP kann Verluste durch Wiederholung verdecken.
- Eigene Score-Formeln stehen in Analyse und model.ts. Für Gaming wird derselbe gemessene Referenzpfad mit unterschiedlichen Empfindlichkeitsfaktoren ausgewertet. Fehlender Lasttest reduziert die Aussagekraft. Die Regionskarte verwendet Landdaten von Natural Earth über world-atlas, statische VALORANT-Hinweise und separate HTTP-Proben zu regionalen AWS-DynamoDB-Endpunkten. Keine Anmeldung, keine Spielserverabfrage. Opaque-Antworten können Fehlerstatus enthalten. Die ausgewählte Region ist eine gespeicherte Präferenz und ändert kein Routing.
- Der lokale Assistent verwendet Schlüsselwörter und Diagnose-Regeln. Router- und Tarifdaten sind Selbstauskünfte. Keine Geräteerkennung, keine Änderung von Netzwerkparametern, kein Mitschnitt fremden Verkehrs. Kein Konto, nativer Client oder externes Sprachmodell. Spielkarten nutzen typografische Kürzel und optional verfügbare Steam-Bilder. Für GTA VI Online ist kein eigenes verifiziertes Profil enthalten.

## Datenschutz

IndexedDB enthält abgeschlossene Messreihen und Profilkopien. Einzelne Tests lassen sich im Verlauf löschen. Das aktuelle Profil, Bildwahl und Regionspräferenz liegen in localStorage. Zum vollständigen Entfernen die Websitedaten im Browser löschen. JSON-Exporte enthalten Profilangaben. Externe Dienste sehen wie bei jedem HTTP-Aufruf die öffentliche IP und können eigene Protokolle führen. Automatik und Cloudflare-Auswahl kontaktieren speed.cloudflare.com. Für ausschließlich eigene Messungen Nexus Host manuell wählen. AWS, Steam, ipify, ipwho.is sowie Google und Cloudflare DNS werden nur über entsprechende Funktionen angesprochen. Verfügbarkeit, CORS und Drittdienstlimits können die Funktionen einschränken.

## Tests

```sh
npm run typecheck
npm test
# In einem zweiten Terminal bei laufendem Server und installiertem /usr/bin/chromium
node check.mjs
MODE=1 node check.mjs
```

check.mjs verwendet ein frisches Chromium-Profil und echte lokale Übertragungen unter CDP-Drosselung. Ein Standardlauf bei 20/10 Mbit/s Limit und 40 ms konfigurierter Latenz lieferte 17,9/9,8 Mbit/s. Dies ist ein einzelner Funktionscheck, keine Kalibrierung. Die Browserbegrenzung definiert eine Obergrenze und garantiert keine konstante Datenrate. Reale Anschlussmessungen sollten mit unabhängiger Referenz und mehreren Servern validiert werden. Für reproduzierbare Vergleiche dasselbe Endgerät, dieselbe Serverwahl und denselben Modus verwenden und nur eine Netzwerkeinstellung pro Durchlauf variieren.

## Android ab 8.0

Die signierte APK unter releases/v1.0.1 enthält die Weboberfläche und erfordert ein aktuelles Android System WebView. Die Android-App misst über Cloudflare, das die öffentliche IP erhält. Auf das mobile Datenvolumen achten. Ein eigener Node-Server entfällt. Ausdrucke und Exporte verwenden die Android-Systemdialoge.

Zum Eigenbau Node 24, JDK 21, Android SDK Platform 35, Build Tools 35.0.0 und zip installieren. Nach npm ci mit gesetzten Umgebungsvariablen ANDROID_HOME, KEYSTORE (eigene Signaturdatei) und KEY_PASS (Passwort) bash android/build.sh ausführen. Updates erfordern dieselbe Signatur und einen höheren versionCode.
