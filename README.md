# fv-arbon-website
Homepage FV-Arbon.ch

## Fischerhaus-Reservationsanfragen

Netlify Forms speichert die Anfrage. Die Netlify-Funktion `submission-created`
erstellt daraus ein PDF und versendet es zusammen mit dem Benutzungsreglement
an den Präsidenten und an die angegebene E-Mail-Adresse. Die Anfrage ist keine
bestätigte Reservation.

Vor der Veröffentlichung in den Netlify-Projekteinstellungen folgende
Umgebungsvariablen für den **Functions**-Kontext hinterlegen:

- `SMTP_HOST`: SMTP-Server des Hoststar-Postfachs
- `SMTP_PORT`: `465` (TLS) oder `587` (STARTTLS)
- `SMTP_USER`: Benutzername des Postfachs
- `SMTP_PASSWORD`: Passwort des Postfachs (als geheimer Wert)
- `SMTP_FROM`: vom Postfach zugelassene Absenderadresse

Zugangsdaten gehören nicht ins Repository. Nach der Einrichtung den Versand mit
einer echten Testanfrage und beiden Empfängern überprüfen. Bei einem
Versandfehler bleibt die Anfrage in Netlify Forms gespeichert; der Fehler wird
in den Funktionslogs gemeldet. Eine separate Netlify-Formularbenachrichtigung
an den Präsidenten kann als Rückfallmöglichkeit eingerichtet werden.

Lokal: `npm install`, `npm test` und `npm run build`. Das Netlify-Build
veröffentlicht den generierten Ordner `dist` und packt das Reglement für die
Funktion ein.
