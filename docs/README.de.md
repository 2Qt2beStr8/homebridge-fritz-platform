<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/branding/icon.png" alt="FritzBox Home" height="160">
</p>

# FritzBox Home

Homebridge-Plugin für die FRITZ!Box, npm-Paket `@2qt2bestr8/homebridge-fritz-platform`

<p align="center">
    <a href="https://github.com/homebridge/plugins/wiki/Certified-by-Homebridge"><img src="https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/homebridge/plugins/latest/assets/badges/@2qt2bestr8/homebridge-fritz-platform.json&amp;style=for-the-badge&amp;logo=homebridge&amp;logoColor=white" alt="Certified by Homebridge"></a>
</p>

🇬🇧 [English version](../README.md)

Mit diesem Plugin für [Homebridge](https://github.com/homebridge/homebridge) steuerst du deine FRITZ!Box und viele FRITZ!-Geräte in **Apple Home**: WLAN schalten, Steckdosen und Heizkörper bedienen, Anwesenheit erkennen und vieles mehr. Es ist kostenlos und Open Source.

<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/branding/overview.de.png" alt="Übersicht: Das Plugin verbindet die FRITZ!Box und FRITZ!-Geräte mit Apple Home" width="900">
</p>

<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/apple-home.png" alt="Beispiel aus Apple Home: Thermostate, Steckdose, WLAN-Schalter und Anwesenheit" width="700"><br>
    <em>Beispiel aus Apple Home, Namen geändert</em>
</p>

> Das Plugin ist eine gepflegte Weiterentwicklung (Fork) des ursprünglichen Plugins von [@SeydX](https://github.com/SeydX/homebridge-fritz-platform), das nicht mehr weiterentwickelt wird. Es baut außerdem auf dem Fork von [@minhtuannguyen](https://github.com/minhtuannguyen/homebridge-fritz-platform) auf. Vielen Dank an beide!

**Inhalt:** [Funktionen](#das-kann-das-plugin) · [Voraussetzungen](#das-brauchst-du) · [Installation](#installation-schritt-für-schritt) · [Update von Version 6](#update-von-version-6) · [Umstieg](#umstieg-von-einer-anderen-version) · [Einstellungen](#wichtige-einstellungen-kurz-erklärt) · [Hilfe](#hilfe-bei-problemen)

## Das kann das Plugin

| Bereich | Funktionen |
| --- | --- |
| **FRITZ!Box und FRITZ!Repeater** | Gerät neu starten, WLAN (2,4 GHz, 5 GHz, Gast) schalten, WPS, LEDs, Tastensperre |
| **Nur FRITZ!Box** | DECT, Anrufbeantworter, Rufumleitung, Klingelsperre, Telefonbuch, Weckruf, DNS-Server, Internet neu verbinden, Kindersicherung, Breitband-Anzeige |
| **Status** | Sensoren für „Internet ausgefallen“ und „FRITZ!OS-Update verfügbar“ |
| **Anwesenheit** | erkennt über das WLAN, wer zu Hause ist, auch im Gastnetz |
| **Steckdosen** | FRITZ!DECT und FRITZ!Powerline schalten, Verbrauch und Temperatur anzeigen |
| **Stromzähler** | FRITZ!Smart Energy 250: aktuelle Leistung und Zählerstand, getrennt nach Bezug und Einspeisung (noch nicht an echten Geräten getestet) |
| **Heizkörperregler** | FRITZ!DECT und Comet DECT: Temperatur einstellen, Fenster-offen-Erkennung |
| **Taster** | FRITZ!DECT 400 und 440, Telekom-Wandtaster |
| **Lampen** | schalten, Helligkeit, Farbe, adaptives Licht |
| **Rollläden** | Rollotron DECT 1213 und ähnliche |
| **Fensterkontakte und Rauchmelder** | HAN-FUN-Sensoren, zum Beispiel von der Telekom |
| **Anrufmonitor** | Sensor für ein- und ausgehende Anrufe, mit Filter für Rufnummern |
| **Netzwerk** | Geräte per Wake on LAN einschalten; Nachricht über Telegram, wenn ein Gerät verbunden oder getrennt wird |
| **Telegram** | Nachrichten bei Anrufen, Anwesenheit und mehr |

Noch nicht an echten Geräten getestet sind die Live-Werte der Breitband-Anzeige (aktuelle Geschwindigkeit, öffentliche IP-Adresse, Online-Zeit) und der Internet-Ersatz über Mobilfunk. Rückmeldungen dazu sind willkommen.

## Das brauchst du

- ein laufendes **Homebridge**, Version 1.6 oder neuer, auch Version 2 (zum Beispiel auf einem Raspberry Pi oder NAS)
- **Node.js** 20.15.1 oder neuer, 22, 24 oder 26 (Homebridge 2 selbst braucht mindestens Node.js 22)
- eine **FRITZ!Box** im selben Netzwerk

## Installation Schritt für Schritt

Ist Homebridge auf Deutsch eingestellt, sind ab Version 6.7.0 auch alle Einstellungen des Plugins auf Deutsch.

**1. FRITZ!Box vorbereiten**

Schalte unter **Heimnetz > Netzwerk > Netzwerkeinstellungen** *Zugriff für Anwendungen zulassen* und *Statusinformationen über UPnP übertragen* ein. Lege dann unter **System > FRITZ!Box-Benutzer** einen eigenen Benutzer für Homebridge an.

👉 [Genaue Anleitung mit Bild und allen Rechten](de/Installation.md)

**2. Plugin installieren**

1. Öffne die Homebridge-Oberfläche im Browser und gehe zu **Plugins**.
2. Suche nach `@2qt2bestr8/homebridge-fritz-platform`.
3. Installiere das Plugin.

**3. FRITZ!Box eintragen**

Öffne die Einstellungen des Plugins. Ab Version 6.6.0 steht oben der Assistent **FRITZ!Box einrichten**:

1. **FRITZ!Box suchen** findet FRITZ!Boxen und FRITZ!Repeater in deinem Netzwerk. Tippe dein Gerät an. Wird nichts gefunden, trage die Adresse selbst ein.
2. Wähle den Benutzer aus Schritt 1, gib das Kennwort ein und tippe auf **Verbindung testen**. Der Assistent zeigt, ob die Anmeldung klappt und welche Rechte fehlen.
3. **Übernehmen** trägt die FRITZ!Box in die Einstellungen ein.
4. **Geräte auslesen** zeigt deine Smart-Home-Geräte und die Geräte im Netzwerk. Wähle Heizkörperregler, Steckdosen, Lampen und so weiter aus, für die Anwesenheit die Handys. AINs und MAC-Adressen werden automatisch eingetragen.

<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/assistant.de.png" alt="Der Assistent mit Verbindungstest und Geräteliste" width="380">
</p>

Vorhandene Einträge werden nie geändert, und schon eingetragene Geräte sind markiert. Gruppen aus der FRITZ!Box legst du unten im Formular an.

Die Suche klappt nur, wenn Homebridge im selben Netzwerk ist. In Docker ohne Host-Netzwerk findet sie eventuell nichts, dann trägst du die Adresse selbst ein.

<details>
<summary>FRITZ!Box ohne Assistent eintragen</summary>

Lege unter **Geräte** deine FRITZ!Box an:

| Feld | Was eintragen |
| --- | --- |
| Aktiv | einschalten |
| Name | ein Name, der in Apple Home erscheinen soll |
| Adresse | die IP-Adresse der FRITZ!Box, meistens `192.168.178.1` |
| Port | `49000` |
| Benutzername, Kennwort | der Benutzer aus Schritt 1 |
| Hauptgerät (Master) | einschalten, wenn es deine Haupt-FRITZ!Box ist |
| Anschluss | DSL, Kabel oder Repeater |

</details>

**4. Speichern und Homebridge neu starten**

Danach erscheinen die Geräte in Apple Home. Weitere Geräte fügst du später genauso mit dem Assistenten oder unten im Formular hinzu.

<details>
<summary>Lieber von Hand? Installation über npm und config.json</summary>

```bash
sudo npm install -g @2qt2bestr8/homebridge-fritz-platform
sudo hb-service restart
```

Als Vorlage für die `config.json` dient die [Beispielkonfiguration für eine FRITZ!Box 7690](../example/example-config-7690.json). Ersetze Benutzer, Passwort, Gerätenamen und AINs durch deine eigenen Werte. Fast alle Einstellungen zeigt die [große Beispielkonfiguration](../example/example-config.json).

</details>

## Update von Version 6

Ab Version 7 heißt die Plattform in der `config.json` `FritzBoxHome` statt `FritzPlatform`. Mit dem alten Namen läuft alles weiter, aber die Einstellungsseite kannst du erst nach der Umstellung wieder benutzen:

1. Mache eine Sicherung (Homebridge-Oberfläche, **Einstellungen > Backup**).
2. Aktualisiere das Plugin und **starte Homebridge neu**.
3. Öffne die Einstellungen des Plugins und tippe auf **Jetzt umstellen**. Geändert wird nur der Name.
4. Starte Homebridge zusammen mit der Oberfläche neu (in Docker den ganzen Container).

Einstellungen, Räume und Automationen bleiben erhalten.

## Umstieg von einer anderen Version

Du nutzt schon `homebridge-fritz-platform` oder `@minguyen68/homebridge-fritz-platform`? Deine Konfiguration und deine Geräte in Apple Home bleiben erhalten.

1. Mache eine Sicherung (Homebridge-Oberfläche, **Einstellungen > Backup**).
2. **Deinstalliere** das alte Plugin. Es dürfen nie zwei Versionen gleichzeitig installiert sein, sonst entfernt Homebridge die gespeicherten Geräte.
3. Installiere `@2qt2bestr8/homebridge-fritz-platform` und starte Homebridge neu.
4. Öffne die Einstellungen des Plugins, tippe auf **Jetzt umstellen** und starte Homebridge zusammen mit der Oberfläche neu (in Docker den ganzen Container). Warum das nötig ist, steht [weiter oben](#update-von-version-6).

## Wichtige Einstellungen kurz erklärt

**Anwesenheit**

Am einfachsten wählst du das Smartphone im Assistenten aus. Im Formular trägst du den Namen und die IP- oder MAC-Adresse ein. Wichtig ist **Verzögerung beim Gehen**: So viele Sekunden wartet das Plugin, bevor es jemanden als abwesend meldet. Für Smartphones ist **180** ein guter Wert, weil sie das WLAN zum Stromsparen kurz verlassen. Der Assistent trägt ihn gleich mit ein.

**Smart-Home-Geräte**

Der Assistent trägt Typ und AIN selbst ein. Im Formular brauchst du die **AIN** des Geräts. Du findest sie in der FRITZ!Box unter **Smart Home**, in den Einstellungen des jeweiligen Geräts.

**Stromzähler (FRITZ!Smart Energy 250)**

Der Assistent zeigt den Zähler in der Geräteliste an. Im Formular legst du unter **Smart Home** ein Gerät mit dem Typ **Stromzähler** an. An die AIN kommt `-1` für den Strombezug oder `-2` für die Einspeisung. Wer beides sehen möchte, legt zwei Geräte an.

Apple Home kennt keine Stromzähler. Dort siehst du die Leistung deshalb als Helligkeitssensor, 350 lx bedeuten 350 Watt. Die Eve-App zeigt die richtigen Werte in Watt und kWh, auch mit Verlauf.

**Status-Sensoren (Optionen > Status-Sensoren)**

Zwei Sensoren erscheinen in Apple Home als Kontaktsensoren. „Geschlossen“ heißt, alles ist in Ordnung.

| Sensor | „Offen“ bedeutet |
| --- | --- |
| Internet | Die FRITZ!Box hat keine Internetverbindung. |
| Update | Es gibt eine neue FRITZ!OS-Version. |

Ist die FRITZ!Box selbst nicht erreichbar, behalten die Sensoren ihren letzten Wert, damit es keinen Fehlalarm gibt.

**Weitere Anleitungen**

- [Anrufmonitor einschalten](de/Callmonitor.md)
- [Nachrichten über Telegram](de/Telegram.md)

Nur auf Englisch gibt es:

- [Getestete Geräte](Supported.md)
- [Häufige Fehlermeldungen und Debug-Log](../DEBUG.md)
- [Skripte für einen Neustart mit mehreren Homebridge-Instanzen](../example/MultipleInstances.md)

## Sicherheit

- Lege für Homebridge einen **eigenen FRITZ!Box-Benutzer** an und nimm nicht dein Hauptkonto. Den Zugang aus dem Internet lässt du für ihn ausgeschaltet.
- Das Passwort steht in der `config.json` von Homebridge. Gib deine Homebridge-Sicherungen deshalb nicht weiter.
- Entferne Passwörter und Tokens, bevor du ein Log oder deine Konfiguration veröffentlichst.

## Hilfe bei Problemen

| Problem | Was du prüfen kannst |
| --- | --- |
| Die Anmeldung schlägt fehl | Stimmen Benutzername und Passwort? Hat der Benutzer die [nötigen Rechte](de/Installation.md)? Der Assistent zeigt es dir mit **Verbindung testen**. |
| Keine Verbindung zur FRITZ!Box | Stimmen IP-Adresse und Port (49000)? Ist *Zugriff für Anwendungen zulassen* eingeschaltet? |
| Der Assistent findet die FRITZ!Box nicht | Ist Homebridge im selben Netzwerk? Trage die Adresse selbst ein, meistens `192.168.178.1`. |
| Geräte sind nach dem Umstieg verschwunden | Ist das alte Plugin noch installiert? Es darf nur eine Version vorhanden sein. |
| Die Einstellungen zeigen nur „Jetzt umstellen“ oder bitten um einen Neustart | Seit Version 7 hat die Plattform einen neuen Namen, siehe [Update von Version 6](#update-von-version-6). |
| DNS over TLS ist ausgeschaltet | Der Schalter „DNS-Server“ schaltet es auf der FRITZ!Box bei jedem Schalten aus. |
| Warnung wegen der Node-Version | Unterstützt werden Node.js 20.15.1 oder neuer, 22, 24 und 26. |
| Etwas anderes | Klappe in den Plugin-Einstellungen **Log** auf, schalte **Debug-Log** ein, starte Homebridge neu und melde den Fehler mit dem Log. |

**Fehler melden oder einen Wunsch äußern**

- [Fehler melden](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=bug_report.yml)
- [Wunsch äußern](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=feature_request.yml)

Die Formulare sind auf Englisch, du kannst sie aber **gerne auf Deutsch ausfüllen**. Nenne bitte das Modell deiner FRITZ!Box und die FRITZ!OS-Version. Das Plugin ist ein Hobbyprojekt, deshalb gibt es keine feste Antwortzeit.

## Projekt unterstützen

Das Plugin ist kostenlos und bleibt es auch. Wenn es dir gefällt, kannst du mir [über PayPal einen Kaffee ausgeben](https://www.paypal.me/2Qt2beStr8). Das ist freiwillig und schaltet nichts frei.

## Rechtliches

Dieses Plugin ist ein unabhängiges Hobbyprojekt und **kein offizielles Produkt von FRITZ! (früher AVM) oder Apple**. Beide Firmen sind nicht daran beteiligt und nicht dafür verantwortlich.

FRITZ!, FRITZ!Box, AVM, Apple, HomeKit und alle anderen Produkt- und Firmennamen gehören ihren jeweiligen Inhabern. Sie werden hier nur verwendet, um zu beschreiben, womit das Plugin funktioniert.

Du nutzt das Plugin auf eigene Gefahr und ohne Gewährleistung, siehe [Lizenz (MIT)](../LICENSE).
