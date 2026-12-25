# Messages via Telegram

[Deutsche Version](de/Telegram.md)

The plugin can send you messages, for example about calls or when somebody comes home. You need your own Telegram bot for this.

## 1. Create a bot

1. Open the chat with **@BotFather** in Telegram.
2. Send `/newbot` and answer the questions. You choose a name and a user name that ends with `bot`.
3. You get a **token**, a long text with a colon. Treat it like a password and do not show it to anybody.

## 2. Find the chat ID

1. Send any message to your new bot. For a group, add the bot to the group and write something there.
2. Open this address in the browser and replace `YOUR_TOKEN` with your token. The word `bot` in front of it stays:

   `https://api.telegram.org/botYOUR_TOKEN/getUpdates`

3. Look for `"chat":{"id":` in the answer. The number after it is the chat ID. For groups it starts with a minus sign, which belongs to it.

Enter the token and the chat ID in the plugin settings under **Telegram**.

## 3. Write your messages

You only get messages for the fields you fill in. Two characters are replaced:

| Character | Replaced by |
| --- | --- |
| `@` | name of the person or device, or the caller |
| `%` | your own phone number (calls) or the current power in watts (outlets) |

Example: `Call from @ to %`

You can format the text:

```
*bold text*
_italic text_
[link](http://www.example.com/)
`text with a fixed width`
```
