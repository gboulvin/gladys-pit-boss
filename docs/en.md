# Pit Boss

Pit Boss pellet smokers and grills: temperature, setpoint, probes, ignition. The integration talks to the grill **directly on your home network**: no account, no cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Pit Boss** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Your grill must be a WiFi model whose HTTP interface is enabled (`http.enable`); models running the ESP-IDF 16.x firmware have no HTTP server and password-protected grills are not supported yet. Give the grill a fixed IP address in your router.

| Field                 | Meaning                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------- |
| Grill address         | IP address (or host name) of the grill                                                      |
| Temperature unit      | Unit of the values in Gladys (readings are converted if the grill panel uses the other one) |
| Allow remote ignition | Off by default: lighting the grill starts a fire, enable it only if you accept that risk    |
| Refresh interval      | Seconds between two reads (60 minimum)                                                      |

Save, then use **Test the connection**. In the Discovery tab, add the grill: it is identified by the hardware id it reports, so changing its IP address later does not create a new device.

## Usage

The grill device exposes the grill temperature, the setpoint (you can change it), the two meat probes (only when plugged), the power switch (turning it off always works; turning it on needs _Allow remote ignition_), and the _Out of pellets_ and _Error_ alerts.

The setpoint is rounded to 5 degrees and kept in the range the control boards accept; the board ignores values it does not know.

## Scenes and dashboards

**Triggers**: _Grill turned on or off_ (filter on the new state), _Grill error_ (filter on the type: no pellets, fan, igniter, auger, too hot), _Probe target reached_ (probe 1 reached the target set on the grill). Each one fires once per transition.

**Actions**: _Set the grill temperature_, _Turn the grill off_, _Light the grill_ (fails unless remote ignition is allowed), _Refresh the grill now_.

**Widget** _Pit Boss grill_: live grill, setpoint and probe temperatures, power, alerts, and a shutdown button while the grill is on.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-pit-boss/issues).
