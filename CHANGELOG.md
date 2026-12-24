# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-06

### Added

- Pit Boss grill device over the local network (HTTP RPC): grill temperature, setpoint, two meat probes, power, out-of-pellets and error alerts.
- Remote ignition, disabled unless "Allow remote ignition" is enabled.
- Scene triggers (grill on/off, grill error, probe target reached), scene actions (set temperature, turn off, light, refresh) and a `grill_status` dashboard widget.
- "Test the connection" action, and English, French, German and Spanish texts and documentation.

### Removed

- The template demo devices, the Open-Meteo weather example and their tests.

[Unreleased]: https://github.com/gboulvin/gladys-pit-boss/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-pit-boss/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-pit-boss/releases/tag/v1.1.0
