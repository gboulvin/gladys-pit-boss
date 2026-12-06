// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+). The manifest `widgets` field
// declares the identity; at runtime the integration returns a DECLARATIVE
// content that the core renders with its own theme.
//
// Each entry of WIDGETS exposes:
//   - get(gladys, { settings, language, units, config }): the content;
//   - action(gladys, { actionKey, params, settings, config }) (optional): a
//     tapped `button`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, getLastReading, grill } from './devices/grill.js';

const logger = createLogger({ name: 'widgets' });

export const GRILL_STATUS_WIDGET = 'grill_status';

const ACTIONS = { TURN_OFF: 'turn_off' };

const ERROR_LABELS = {
  generic: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  high_temp: { en: 'Too hot', fr: 'Trop chaud', de: 'Zu heiß', es: 'Demasiado caliente' },
  fan: { en: 'Fan', fr: 'Ventilateur', de: 'Lüfter', es: 'Ventilador' },
  igniter: { en: 'Igniter', fr: 'Allumeur', de: 'Zünder', es: 'Encendedor' },
  auger: { en: 'Auger', fr: 'Vis sans fin', de: 'Förderschnecke', es: 'Sinfín' },
  no_pellets: { en: 'No pellets', fr: 'Plus de pellets', de: 'Keine Pellets', es: 'Sin pellets' },
};

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGETS = {
  [GRILL_STATUS_WIDGET]: {
    async get(gladys) {
      logger.debug(`onWidgetGet <- ${GRILL_STATUS_WIDGET}`);
      if (!grill.isAvailable()) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              variant: 'body',
              text: text(
                'Set the grill address in the integration configuration.',
                "Renseignez l'adresse du grill dans la configuration de l'intégration.",
                'Geben Sie die Grilladresse in der Konfiguration der Integration ein.',
                'Indique la dirección de la parrilla en la configuración de la integración.',
              ),
            },
          ],
        };
      }
      const reading = getLastReading();
      const tile = (key, label, icon) => ({
        type: 'value',
        label,
        icon,
        device_feature: grill.featureExternalId(gladys, key),
      });
      const activeErrors = reading
        ? Object.entries(reading.errors)
            .filter(([, active]) => active)
            .map(([name]) => ERROR_LABELS[name])
        : [];
      const components = [
        // Live tiles: they follow the published states, no TTL involved.
        tile(FEATURE.TEMPERATURE, text('Grill', 'Grill', 'Grill', 'Parrilla'), 'thermometer'),
        tile(FEATURE.SETPOINT, text('Setpoint', 'Consigne', 'Soll', 'Objetivo'), 'target'),
        tile(FEATURE.PROBE_1, text('Probe 1', 'Sonde 1', 'Fühler 1', 'Sonda 1'), 'activity'),
        tile(FEATURE.PROBE_2, text('Probe 2', 'Sonde 2', 'Fühler 2', 'Sonda 2'), 'activity'),
        {
          type: 'status',
          items: [
            {
              label: text('Power', 'Alimentation', 'Betrieb', 'Encendido'),
              icon: 'power',
              value: reading?.isOn
                ? text('On', 'Allumé', 'An', 'Encendido')
                : text('Off', 'Éteint', 'Aus', 'Apagado'),
              color: reading?.isOn ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
            },
            {
              label: text('Alerts', 'Alertes', 'Warnungen', 'Alertas'),
              icon: 'alert-triangle',
              value:
                activeErrors.length > 0
                  ? activeErrors[0]
                  : text('None', 'Aucune', 'Keine', 'Ninguna'),
              color: activeErrors.length > 0 ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
            },
          ],
        },
      ];
      if (reading?.isOn) {
        // `params` are declared here: the handler never receives user input.
        components.push({
          type: 'button',
          label: text('Turn the grill off', 'Éteindre le grill', 'Grill ausschalten', 'Apagar'),
          icon: 'power',
          style: 'danger',
          action: { key: ACTIONS.TURN_OFF },
        });
      }
      return { ttl_seconds: 60, components };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${GRILL_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.TURN_OFF) {
        await grill.turnOff(config);
        return text(
          'Shutdown sent.',
          'Extinction envoyée.',
          'Ausschalten gesendet.',
          'Apagado enviado.',
        );
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget NOW instead of waiting
 * for the content TTL. Fire-and-forget, rate-limited core-side.
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
