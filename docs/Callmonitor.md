# Call monitor

[Deutsche Version](de/Callmonitor.md)

The FRITZ!Box reports incoming and outgoing calls on port 1012. You can use this for automations in Apple Home, for example to switch on a light when the phone rings. If you like, the plugin also sends you a message with your own text via [Telegram](Telegram.md).

## Enable port 1012

Dial **#96\*5\*** with a phone that is connected to the FRITZ!Box. That's it.

Dial **#96\*4\*** to close the port again.

## Without a connected phone

1. Enable the **dialing help** in the FRITZ!Box.

   ![Dialer](https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/dialer.png)

2. Create a phonebook entry with the number **#96\*5\***.

   ![PhoneBook](https://raw.githubusercontent.com/2Qt2beStr8/homebridge-fritz-platform/master/docs/images/ports_callmonitor.png)

3. Click on this number in the phonebook. The FRITZ!Box dials it and opens the port.
