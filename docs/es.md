# Pit Boss

Parrillas y ahumadores de pellets Pit Boss: temperatura, consigna, sondas, encendido. La integración habla con la parrilla **directamente en su red local**: sin cuenta ni nube.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Pit Boss** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Su parrilla debe ser un modelo WiFi con la interfaz HTTP activada (`http.enable`); los modelos con firmware ESP-IDF 16.x no tienen servidor HTTP y las parrillas protegidas con contraseña aún no son compatibles. Asigne a la parrilla una dirección IP fija en su router.

| Campo                        | Significado                                                                                         |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Dirección de la parrilla     | Dirección IP (o nombre de host) de la parrilla                                                      |
| Unidad de temperatura        | Unidad de los valores en Gladys (las lecturas se convierten si el panel de la parrilla usa la otra) |
| Permitir el encendido remoto | Desactivado por defecto: encender la parrilla provoca fuego, actívelo solo si acepta ese riesgo     |
| Intervalo de actualización   | Segundos entre dos lecturas (mínimo 60)                                                             |

Guarde y use **Probar la conexión**. En la pestaña Descubrimiento, añada la parrilla: se identifica por su identificador de hardware, así que cambiar su IP no crea un dispositivo nuevo.

## Uso

El dispositivo expone la temperatura de la parrilla, la consigna (modificable), las dos sondas de carne (si están conectadas), el interruptor (apagar siempre funciona; encender requiere _Permitir el encendido remoto_) y las alertas _Sin pellets_ y _Error_.

La consigna se redondea a 5 grados y se limita al rango de las placas de control; la placa ignora los valores que no conoce.

## Escenas y paneles

**Disparadores**: _Parrilla encendida o apagada_ (filtro por nuevo estado), _Error de la parrilla_ (filtro por tipo: sin pellets, ventilador, encendedor, sinfín, demasiado caliente), _Objetivo de la sonda alcanzado_ (la sonda 1 alcanzó el objetivo fijado en la parrilla). Cada uno se dispara una vez por transición.

**Acciones**: _Ajustar la temperatura de la parrilla_, _Apagar la parrilla_, _Encender la parrilla_ (falla si el encendido remoto no está permitido), _Actualizar la parrilla ahora_.

**Widget** _Parrilla Pit Boss_: temperaturas en directo de parrilla, consigna y sondas, estado, alertas y un botón de apagado mientras la parrilla está encendida.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-pit-boss/issues).
