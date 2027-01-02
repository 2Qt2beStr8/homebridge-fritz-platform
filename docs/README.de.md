<p align="center">
    <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/branding/icon.png" alt="Logo von FritzBox Home" width="160">
</p>

# FritzBox Home für Homebridge

<p align="center">
    <a href="https://github.com/homebridge/plugins/wiki/Certified-by-Homebridge"><img src="https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/homebridge/plugins/latest/assets/badges/@2qt2bestr8/homebridge-fritz-platform.json&amp;style=for-the-badge&amp;logo=homebridge&amp;logoColor=white" alt="Certified by Homebridge"></a>
</p>

🇬🇧 [English version](../README.md)

<p align="center">
    <a href="https://www.npmjs.com/package/@2qt2bestr8/homebridge-fritz-platform"><img src="https://img.shields.io/npm/v/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square" alt="npm"></a>
    <a href="https://www.npmjs.com/package/@2qt2bestr8/homebridge-fritz-platform"><img src="https://img.shields.io/npm/dt/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square" alt="npm"></a>
    <a href="https://github.com/2Qt2beStr8/homebridge-fritz-platform/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/2Qt2beStr8/homebridge-fritz-platform/ci.yml?branch=master&amp;style=flat-square&amp;label=CI" alt="CI"></a>
    <a href="https://github.com/2Qt2beStr8/homebridge-fritz-platform"><img src="https://img.shields.io/github/last-commit/2Qt2beStr8/homebridge-fritz-platform.svg?style=flat-square" alt="GitHub last commit"></a>
    <a href="https://www.npmjs.com/package/@2qt2bestr8/homebridge-fritz-platform"><img src="https://img.shields.io/node/v/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square" alt="node"></a>
    <a href="https://github.com/homebridge/homebridge"><img src="https://img.shields.io/badge/homebridge-1.6%2B%20%7C%202.x-0E94D2?style=flat-square" alt="Homebridge 1.6+ and 2.x"></a>
    <a href="https://github.com/2Qt2beStr8/homebridge-fritz-platform/blob/master/LICENSE"><img src="https://img.shields.io/npm/l/@2qt2bestr8/homebridge-fritz-platform.svg?style=flat-square" alt="license"></a>
</p>

Mit diesem Plugin für [Homebridge](https://github.com/homebridge/homebridge) steuerst du deine FRITZ!Box und viele FRITZ!-Geräte in **Apple Home**: WLAN schalten, Steckdosen und Heizkörper bedienen, Anwesenheit erkennen und vieles mehr. Es ist kostenlos und Open Source.

> [!NOTE]
> Das Plugin ist eine gepflegte Weiterentwicklung (Fork) des ursprünglichen Plugins von [@SeydX](https://github.com/SeydX/homebridge-fritz-platform), das nicht mehr weiterentwickelt wird. Es baut außerdem auf dem Fork von [@minhtuannguyen](https://github.com/minhtuannguyen/homebridge-fritz-platform) auf. Vielen Dank an beide! Unter [Teststand](#teststand) steht, was bisher getestet ist.

<p align="center">
  <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/how-it-works.de.svg" alt="Das Plugin läuft in Homebridge, spricht in deinem Netzwerk mit der FRITZ!Box und zeigt ihre Geräte in der Home-App." width="640">
</p>

**Inhalt:** [Wozu?](#wozu) · [Funktionen](#das-kann-das-plugin) · [Voraussetzungen](#das-brauchst-du) · [Installation](#installation-schritt-für-schritt) · [Update von Version 6](#update-von-version-6) · [Umstieg](#umstieg-von-einer-anderen-version) · [Weitere Anleitungen](#weitere-anleitungen) · [Gut zu wissen](#gut-zu-wissen) · [Einstellungen](#einstellungen) · [Sicherheit](#sicherheit) · [Hilfe](#hilfe-bei-problemen) · [Teststand](#teststand)

## So sieht es aus

<p>
  <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/apple-home.png" alt="Beispiel aus der Home-App, Namen geändert: Thermostate, Steckdose, WLAN-Schalter und Anwesenheit" width="460">
  <img src="https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/assistant.de.png" alt="Einstellungsseite mit Beispielgeräten: Verbindungstest und Geräteliste" width="300">
</p>

## Wozu?

Die FRITZ!Box weiß viel über dein Zuhause: wer da ist, ob das Internet geht und was Heizkörper und Steckdosen gerade machen. In Apple Home zeigen kann sie das aber nicht. Dieses Plugin bringt es in die Home-App: mit Automationen, Siri und Mitteilungen, neben allen deinen anderen Geräten.

## Das kann das Plugin

| Bereich | Funktionen |
| --- | --- |
| **FRITZ!Box und FRITZ!Repeater** | Gerät neu starten, WLAN (2,4 GHz, 5 GHz, Gast) schalten, WPS, LEDs, Tastensperre |
| **Nur FRITZ!Box** | DECT, Anrufbeantworter, Rufumleitung, Klingelsperre, Telefonbuch, Weckruf, DNS-Server, Internet neu verbinden, Kindersicherung, Breitband-Anzeige |
| **Status** | Sensoren für „Internet ausgefallen“, „FRITZ!OS-Update verfügbar“ und „ein Smart-Home-Gerät hat ein Problem“ |
| **Anwesenheit** | erkennt über das WLAN, wer zu Hause ist, auch im Gastnetz |
| **Steckdosen** | FRITZ!DECT und FRITZ!Powerline schalten, Verbrauch und Temperatur anzeigen |
| **Stromzähler** | FRITZ!Smart Energy 250: aktuelle Leistung und Zählerstand, getrennt nach Bezug und Einspeisung (noch nicht an echten Geräten getestet) |
| **Heizkörperregler** | FRITZ!DECT und Comet DECT: Temperatur einstellen, Fenster-offen-Erkennung, Boost |
| **Vorlagen und Routinen** | Vorlagen und Szenarien der FRITZ!Box anwenden, Routinen aktivieren oder deaktivieren |
| **Taster** | FRITZ!DECT 400 und 440, Telekom-Wandtaster |
| **Lampen** | schalten, Helligkeit, Farbe, adaptives Licht |
| **Rollläden** | Rollotron DECT 1213 und ähnliche |
| **Fensterkontakte und Rauchmelder** | HAN-FUN-Sensoren, zum Beispiel von der Telekom |
| **Anrufmonitor** | Sensor für ein- und ausgehende Anrufe, mit Filter für Rufnummern |
| **Netzwerk** | Geräte per Wake on LAN einschalten; Nachricht über Telegram, wenn ein Gerät verbunden oder getrennt wird |
| **Telegram** | Nachrichten bei Anrufen, Anwesenheit und mehr |

- **Schnell eingerichtet:** Ein Assistent findet deine FRITZ!Box, testet die Anmeldung und listet deine Geräte auf.
- **Ehrliche Anzeige:** Kommt ein Befehl für ein Smart-Home-Gerät nicht bei der FRITZ!Box an, zeigt die Home-App einen Fehler und keinen falschen Zustand.
- **Verlauf:** Viele Sensoren, Steckdosen und Thermostate haben in der Eve-App auch einen Verlauf.
- **Keine Cloud, kein Konto:** Das Plugin spricht direkt in deinem Netzwerk mit der FRITZ!Box.

**Was fehlt dir?** [Schreib uns deinen Wunsch](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=feature_request.yml), gerne auf Deutsch.

## Das brauchst du

- ein laufendes **Homebridge**, Version 1.6 oder neuer, auch Version 2 (zum Beispiel auf einem Raspberry Pi oder NAS)
- **Node.js** 20.15.1 oder neuer, 22, 24 oder 26 (Homebridge 2 selbst braucht mindestens Node.js 22)
- eine **FRITZ!Box** im selben Netzwerk

## Installation Schritt für Schritt

Die Einstellungsseite ist deutsch, wenn Homebridge auf Deutsch ist, sonst englisch.

**1. FRITZ!Box vorbereiten**

Schalte unter **Heimnetz > Netzwerk > Netzwerkeinstellungen** *Zugriff für Anwendungen zulassen* und *Statusinformationen über UPnP übertragen* ein. Lege dann unter **System > FRITZ!Box-Benutzer** einen eigenen Benutzer für Homebridge an.

👉 [Genaue Anleitung mit Bild und allen Rechten](de/Installation.md)

**2. Plugin installieren**

1. Öffne die Homebridge-Oberfläche im Browser und gehe zu **Plugins**.
2. Suche nach `@2qt2bestr8/homebridge-fritz-platform`.
3. Installiere das Plugin.

**3. FRITZ!Box eintragen**

Öffne die Einstellungen des Plugins. Oben steht der Assistent **FRITZ!Box einrichten**:

1. **FRITZ!Box suchen** findet FRITZ!Boxen und FRITZ!Repeater in deinem Netzwerk. Tippe dein Gerät an. Wird nichts gefunden, trage die Adresse selbst ein.
2. Wähle den Benutzer aus Schritt 1, gib das Kennwort ein und tippe auf **Verbindung testen**. Der Assistent zeigt, ob die Anmeldung klappt und welche Rechte fehlen.
3. **Übernehmen** trägt die FRITZ!Box in die Einstellungen ein.
4. **Geräte auslesen** zeigt deine Smart-Home-Geräte und Gruppen, deine Vorlagen und Routinen und die Geräte im Netzwerk. Wähle Heizkörperregler, Steckdosen, Lampen und so weiter aus, für die Anwesenheit die Handys. AINs und MAC-Adressen werden automatisch eingetragen.

Vorhandene Einträge werden nie geändert, und schon eingetragene Geräte sind markiert.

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

Tippe unten auf **Speichern** und starte Homebridge neu. Danach erscheinen die Geräte in Apple Home. Weitere Geräte fügst du später genauso mit dem Assistenten oder unten im Formular hinzu.

Empfohlen ist, das Plugin in einer eigenen [Child Bridge](https://github.com/homebridge/homebridge/wiki/Child-Bridges) laufen zu lassen, also in einem getrennten Prozess. Dann betrifft ein Neustart nur dieses Plugin. Eine Child Bridge musst du einmal in der Home-App hinzufügen.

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

## Weitere Anleitungen

- [Anrufmonitor einschalten](de/Callmonitor.md)
- [Nachrichten über Telegram](de/Telegram.md)

Nur auf Englisch gibt es:

- [Getestete Geräte](Supported.md)
- [Häufige Fehlermeldungen und Debug-Log](../DEBUG.md)
- [Skripte für einen Neustart mit mehreren Homebridge-Instanzen](../example/MultipleInstances.md)

## Gut zu wissen

- **DNS-Server:** Dieser Schalter schaltet DNS over TLS auf der FRITZ!Box bei jedem Schalten aus.
- **Box nicht erreichbar:** Die Sensoren behalten ihren letzten Zustand, damit es keinen Fehlalarm gibt.
- **Zusätzliche Werte:** Watt, kWh oder die Internet-Geschwindigkeit zeigt Apple Home nicht an. Dafür brauchst du eine andere App, zum Beispiel Eve.
- **Unterschiede:** Nicht jede FRITZ!Box und nicht jede FRITZ!OS-Version kann alles.

## Einstellungen

**Anwesenheit**

Am einfachsten wählst du das Smartphone im Assistenten aus. Im Formular trägst du den Namen und die IP- oder MAC-Adresse ein. Wichtig ist **Verzögerung beim Gehen**: So viele Sekunden wartet das Plugin, bevor es jemanden als abwesend meldet. Für Smartphones ist **180** ein guter Wert, weil sie das WLAN zum Stromsparen kurz verlassen. Der Assistent trägt ihn gleich mit ein.

**Smart-Home-Geräte**

Der Assistent trägt Typ und AIN selbst ein. Im Formular brauchst du die **AIN** des Geräts. Du findest sie in der FRITZ!Box unter **Smart Home**, in den Einstellungen des jeweiligen Geräts.

**Stromzähler (FRITZ!Smart Energy 250)**

Der Assistent zeigt den Zähler in der Geräteliste an. Im Formular legst du unter **Smart Home** ein Gerät mit dem Typ **Stromzähler** an. An die AIN kommt `-1` für den Strombezug oder `-2` für die Einspeisung. Wer beides sehen möchte, legt zwei Geräte an.

Apple Home kennt keine Stromzähler. Dort siehst du die Leistung deshalb als Helligkeitssensor, 350 lx bedeuten 350 Watt. Die Eve-App zeigt die richtigen Werte in Watt und kWh, auch mit Verlauf.

**Status-Sensoren (Optionen > Status-Sensoren)**

Drei Sensoren erscheinen in Apple Home als Kontaktsensoren, jeder einzeln zum Einschalten. „Geschlossen“ heißt, alles ist in Ordnung.

| Sensor | „Offen“ bedeutet |
| --- | --- |
| Internet | Die FRITZ!Box hat keine Internetverbindung. |
| Update | Es gibt eine neue FRITZ!OS-Version. |
| Problem | Ein Smart-Home-Gerät hat eine schwache Batterie, ein klemmendes Ventil oder ist nicht erreichbar. |

Ist die FRITZ!Box selbst nicht erreichbar, behalten die Sensoren ihren letzten Wert, damit es keinen Fehlalarm gibt.

Der **Problem-Sensor** prüft alle 5 Minuten alle Smart-Home-Geräte der FRITZ!Box, auch die, die nicht in Apple Home erscheinen. Welches Gerät welches Problem hat, steht im Log. Eine schwache Batterie oder ein Ventilfehler zählt nach etwa 10 Minuten, ein nicht erreichbares Gerät nach 30 Minuten. Unter **Ausgenommene Geräte** lässt du Geräte mit Namen oder AIN weg, zum Beispiel eine Steckdose, die nur an Weihnachten eingesteckt ist.

**Boost**

Schalte bei einem Heizkörperregler den **Boost-Schalter** ein, dann erscheint ein zweiter Schalter `<Name> Boost`. Er dreht den Heizkörper voll auf. Nach der **Boost-Dauer** (leer = 10 Minuten) gilt wieder die Temperatur von vorher. Mit Ausschalten beendest du den Boost früher. Das braucht FRITZ!OS 7.20 oder neuer. Es gibt ihn für einzelne Heizkörperregler, nicht für Gruppen.

**Vorlagen und Routinen**

Was du in der FRITZ!Box unter **Smart Home** angelegt hast, kannst du aus Apple Home starten, zum Beispiel in einer Szene oder Automation.

- **Vorlage oder Szenario:** ein Schalter, der sie anwendet. Danach geht er von selbst wieder aus.
- **Routine:** ein Schalter, der an ist, solange die Routine aktiv ist. Damit aktivierst oder deaktivierst du sie. Das braucht FRITZ!OS 7.39 oder neuer.

Der Assistent listet sie bei **Geräte auslesen** auf. Von Hand legst du sie unter **Vorlagen und Routinen** an.

## Sicherheit

- Lege für Homebridge einen **eigenen FRITZ!Box-Benutzer** an und nimm nicht dein Hauptkonto. Den Zugang aus dem Internet lässt du für ihn ausgeschaltet.
- Das Passwort steht in der `config.json` von Homebridge. Gib deine Sicherungen deshalb nicht weiter.
- Mit **SSL** ist die Verbindung zur FRITZ!Box verschlüsselt. Antwortet die Box nicht über HTTPS, benutzt das Plugin HTTP und schreibt eine Warnung ins Log. Das Zertifikat der Box wird nicht geprüft, weil es selbst ausgestellt ist. SSL schützt also vor dem Mitlesen, aber nicht vor einem Gerät in deinem Netzwerk, das sich als FRITZ!Box ausgibt.
- Ohne Telegram schickt das Plugin nichts ins Internet. Es sammelt keine Daten.
- Entferne Passwörter und Tokens, bevor du ein Log oder deine Konfiguration veröffentlichst.

## Hilfe bei Problemen

| Log | Was tun |
| --- | --- |
| `The FRITZ!Box refused the login` | Benutzername, Passwort und die [Rechte des Benutzers](de/Installation.md) prüfen. **Verbindung testen** im Assistenten zeigt, was fehlt. |
| `The FRITZ!Box does not know this address` | In der FRITZ!Box *Zugriff für Anwendungen zulassen* einschalten und die Adresse prüfen. |
| `The FRITZ!Box refuses the connection` | Den Port (49000) und *Zugriff für Anwendungen zulassen* prüfen. |
| `The host name cannot be resolved` | Die IP-Adresse eintragen, meistens `192.168.178.1`. |
| `The FRITZ!Box does not support this function` | Deine FRITZ!Box oder ihre FRITZ!OS-Version kann das nicht. Vielleicht hilft ein Update. |
| `does not answer with HTTPS, using HTTP` | Alles läuft weiter, aber unverschlüsselt. Das Plugin versucht es alle 10 Minuten wieder mit HTTPS. |

**Geräte sind nach dem Umstieg verschwunden?** Es darf nur eine Version des Plugins installiert sein. Deinstalliere zuerst die alte, siehe [Umstieg](#umstieg-von-einer-anderen-version).

**Die Einstellungen zeigen nur „Jetzt umstellen“ oder bitten um einen Neustart?** Seit Version 7 hat die Plattform einen neuen Namen, siehe [Update von Version 6](#update-von-version-6).

Hilft das nicht, klappe in den Plugin-Einstellungen **Log** auf, schalte **Debug-Log** ein, starte Homebridge neu und melde den Fehler mit dem Log.

**Fehler melden oder einen Wunsch äußern**

- [Fehler melden](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=bug_report.yml)
- [Wunsch äußern](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new?template=feature_request.yml)

Die Formulare sind auf Englisch, du kannst sie aber **gerne auf Deutsch ausfüllen**. Nenne bitte das Modell deiner FRITZ!Box und die FRITZ!OS-Version. Das Plugin ist ein Hobbyprojekt, deshalb gibt es keine feste Antwortzeit.

## Teststand

| | Stand |
| --- | --- |
| Automatische Tests mit Node.js 20, 22, 24 und 26 | Ja, bei jeder Änderung |
| FRITZ!Box 7690 mit Homebridge 2: WLAN, Steckdose, Thermostate, Temperatur, Anwesenheit, Status-Sensoren | Ja |
| FRITZ!Box 4060 und 7490 als Repeater im Mesh | Ja, von einem Nutzer gemeldet |
| FRITZ!Box 7690: Boost, Vorlagen und Routinen | Ja |
| Problem-Sensor: Melden eines Problems | Noch nicht an echten Geräten |
| Andere Geräte | Siehe [Liste der getesteten Geräte](Supported.md) (englisch), das meiste stammt vom ursprünglichen Plugin |
| FRITZ!Smart Energy 250 | Noch nicht an echten Geräten |
| Breitband: aktuelle Geschwindigkeit, öffentliche IP-Adresse und Online-Zeit | Noch nicht an echten Geräten |
| Internet-Ersatz über Mobilfunk | Noch nicht an echten Geräten |

Läuft bei dir ein anderes Gerät? [Schreib uns, was funktioniert](https://github.com/2Qt2beStr8/homebridge-fritz-platform/issues/new/choose).

## Projekt unterstützen

Das Plugin ist kostenlos und bleibt es auch. Wenn es dir gefällt, kannst du mir [über PayPal einen Kaffee ausgeben](https://www.paypal.me/2Qt2beStr8). Das ist freiwillig und schaltet nichts frei.

## Hinweise und Lizenz

- Dieses Plugin ist ein unabhängiges Hobbyprojekt. Es ist **kein offizielles Produkt von FRITZ! (früher AVM), Apple oder Homebridge**. Keiner von ihnen ist daran beteiligt oder dafür verantwortlich.
- FRITZ!, FRITZ!Box, AVM, Apple, Apple Home, HomeKit, Siri, Homebridge und alle anderen Produkt- und Firmennamen gehören ihren jeweiligen Inhabern. Sie werden nur genannt, um zu beschreiben, womit das Plugin funktioniert.
- Die Software wird ohne jede Gewährleistung bereitgestellt, die Nutzung erfolgt auf eigene Gefahr.

Lizenz: [MIT](../LICENSE). Änderungen: [CHANGELOG](../CHANGELOG.md).
