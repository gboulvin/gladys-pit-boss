# Pit Boss

Pit Boss Pelletgrills und Smoker: Temperatur, Sollwert, Fühler, Zündung. Die Integration spricht **direkt in Ihrem Heimnetz** mit dem Grill: kein Konto, keine Cloud.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Pit Boss** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Ihr Grill muss ein WLAN-Modell mit aktivierter HTTP-Schnittstelle (`http.enable`) sein; Modelle mit ESP-IDF-16.x-Firmware haben keinen HTTP-Server, und passwortgeschützte Grills werden noch nicht unterstützt. Geben Sie dem Grill im Router eine feste IP-Adresse.

| Feld                     | Bedeutung                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| Grilladresse             | IP-Adresse (oder Hostname) des Grills                                                               |
| Temperatureinheit        | Einheit der Werte in Gladys (Messwerte werden umgerechnet, wenn das Grill-Display die andere nutzt) |
| Fernzündung erlauben     | Standardmäßig aus: Das Zünden startet ein Feuer, nur aktivieren, wenn Sie das Risiko akzeptieren    |
| Aktualisierungsintervall | Sekunden zwischen zwei Lesevorgängen (mindestens 60)                                                |

Speichern, dann **Verbindung testen**. Fügen Sie den Grill im Reiter Entdeckung hinzu: Er wird über seine Hardware-ID erkannt, eine neue IP-Adresse erzeugt also kein neues Gerät.

## Verwendung

Das Gerät zeigt Grilltemperatur, Sollwert (änderbar), die beiden Fleischfühler (wenn angeschlossen), den Ein-/Ausschalter (Ausschalten geht immer; Einschalten erfordert _Fernzündung erlauben_) sowie die Warnungen _Keine Pellets_ und _Fehler_.

Der Sollwert wird auf 5 Grad gerundet und auf den Bereich der Steuerplatinen begrenzt; die Platine ignoriert unbekannte Werte.

## Szenen und Dashboards

**Auslöser**: _Grill an- oder ausgeschaltet_ (Filter auf den neuen Zustand), _Grillfehler_ (Filter auf den Typ: keine Pellets, Lüfter, Zünder, Förderschnecke, zu heiß), _Fühler-Zieltemperatur erreicht_ (Fühler 1 hat das am Grill eingestellte Ziel erreicht). Jeder löst einmal pro Übergang aus.

**Aktionen**: _Grilltemperatur einstellen_, _Grill ausschalten_, _Grill zünden_ (schlägt fehl, wenn Fernzündung nicht erlaubt ist), _Grill jetzt aktualisieren_.

**Widget** _Pit Boss Grill_: Live-Temperaturen von Grill, Sollwert und Fühlern, Betrieb, Warnungen und eine Ausschalttaste, solange der Grill an ist.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-pit-boss/issues).
