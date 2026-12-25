# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| 0.1.x | Yes |

## Reporting a Vulnerability

Please **do not open a public issue** for security vulnerabilities.

Report privately through GitHub Security Advisories:

<https://github.com/halilogia/pixel-enemy-engine/security/advisories/new>

Include the affected version or commit, steps to reproduce, impact, and any suggested fix. You can expect an initial acknowledgment within a few days; please allow time for a fix and coordinated disclosure before publishing details.

## Scope

Pixel Enemy Engine is a zero-dependency Node.js sprite renderer and static HTML player. Relevant reports include:

- unsafe file writes or path traversal in the CLI render commands,
- cross-site scripting in the generated `out/player.html` or embedded sprite metadata,
- accidental secret exposure in repository files or workflows.

General bugs and feature requests belong in the public issue tracker.
