# Anrufmonitor

[English version](../Callmonitor.md) · [Zurück zur Übersicht](../README.de.md)

Die FRITZ!Box meldet ein- und ausgehende Anrufe über den Port 1012. Damit kannst du in Apple Home Automationen auslösen, zum Beispiel ein Licht einschalten, wenn das Telefon klingelt. Auf Wunsch schickt dir das Plugin auch eine Nachricht über Telegram.

## Port 1012 einschalten

Wähle mit einem Telefon, das an der FRITZ!Box angemeldet ist, die Nummer **#96\*5\***. Das war es schon.

Mit **#96\*4\*** schaltest du den Port wieder aus.

## Ohne angeschlossenes Telefon

1. Schalte in der FRITZ!Box die **Wählhilfe** ein.

   ![Wählhilfe](https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/dialer.png)

2. Lege im Telefonbuch einen Eintrag mit der Nummer **#96\*5\*** an.

   ![Telefonbuch](https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/ports_callmonitor.png)

3. Klicke im Telefonbuch auf diese Nummer. Die FRITZ!Box wählt sie und schaltet den Port ein.
