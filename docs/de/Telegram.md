# Nachrichten über Telegram

[English version](../Telegram.md) · [Zurück zur Übersicht](../README.de.md)

Das Plugin kann dir Nachrichten schicken, zum Beispiel bei Anrufen oder wenn jemand nach Hause kommt. Dafür brauchst du einen eigenen Telegram-Bot.

## 1. Bot anlegen

1. Öffne in Telegram den Chat mit **@BotFather**.
2. Schreibe `/newbot` und folge den Fragen. Du vergibst einen Namen und einen Benutzernamen, der auf `bot` endet.
3. Du bekommst einen **Token**, eine lange Zeichenfolge mit einem Doppelpunkt. Behandle ihn wie ein Passwort und zeige ihn niemandem.

## 2. Chat-ID herausfinden

1. Schreibe deinem neuen Bot eine beliebige Nachricht. Für eine Gruppe fügst du den Bot der Gruppe hinzu und schreibst dort etwas.
2. Öffne im Browser diese Adresse und ersetze `DEIN_TOKEN` durch deinen Token. Das Wort `bot` davor bleibt stehen:

   `https://api.telegram.org/botDEIN_TOKEN/getUpdates`

3. Suche in der Antwort nach `"chat":{"id":`. Die Zahl dahinter ist die Chat-ID. Bei Gruppen beginnt sie mit einem Minuszeichen, das gehört dazu.

Token und Chat-ID trägst du in den Einstellungen des Plugins unter **Telegram** ein.

## 3. Texte eintragen

Nachrichten bekommst du nur für die Felder, die du ausfüllst. Zwei Zeichen werden dabei ersetzt:

| Zeichen | Ersetzt durch |
| --- | --- |
| `@` | Name der Person oder des Geräts, bei Anrufen der Anrufer |
| `%` | deine eigene Rufnummer (Anrufe) oder die aktuelle Leistung in Watt (Steckdosen) |

Beispiel: `Anruf von @ für %`

Du kannst den Text auch gestalten:

```
*fetter Text*
_kursiver Text_
[Link](http://www.example.com/)
`Text mit fester Breite`
```
