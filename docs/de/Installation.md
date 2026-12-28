# Die FRITZ!Box vorbereiten

[English version](../Installation.md) · [Zurück zur Übersicht](../README.de.md)

## 1. Zugriff für Anwendungen erlauben

Öffne in der FRITZ!Box **Heimnetz > Netzwerk > Netzwerkeinstellungen** und schalte diese beiden Punkte ein:

- [x] Zugriff für Anwendungen zulassen
- [x] Statusinformationen über UPnP übertragen

![Einstellungen](https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/heimnetzfreigabe.png)

Je nach FRITZ!OS-Version sieht die Seite etwas anders aus. Findest du die Punkte nicht, schalte zuerst die erweiterte Ansicht der FRITZ!Box ein.

## 2. Einen Benutzer für Homebridge anlegen

Lege unter **System > FRITZ!Box-Benutzer** einen eigenen Benutzer an und gib ihm diese Rechte:

| Recht | Wofür |
| --- | --- |
| FRITZ!Box Einstellungen | für alles (Pflicht) |
| Smart Home | FRITZ!DECT und andere Smart-Home-Geräte |
| Sprachnachrichten, Faxnachrichten, FRITZ!App Fon und Anrufliste | Anrufbeantworter, Rufumleitung, Telefonbuch |

**Diese Rechte bitte ausgeschaltet lassen**, das Plugin braucht sie nicht:

- Zugang aus dem Internet
- Zugang zu NAS-Inhalten
- VPN

Name und Passwort dieses Benutzers trägst du danach in den Einstellungen des Plugins ein. Der [Assistent](../README.de.md#installation-schritt-für-schritt) prüft die Anmeldung und zeigt, welche Rechte fehlen.
