# N5 — Lumina Assistant V4 (candidate)

The current workflow is the shared N3/N4 Job, Asset, History and Natural Edit architecture, not the legacy synchronous Gemini modal. See [V4 upgrade and acceptance](docs/N5_FULL_V4_ASSISTANT.md) and [V3 implementation](docs/N5_FULL_V3_IMPLEMENTATION.md).

Configure `GEMINI_API_KEY`, `GEMINI_TEXT_MODEL` and `GEMINI_IMAGE_MODEL` on the server. Do not commit keys or change database credentials. Built-in recognized commands use no Gemini API. Ambiguous requests require explicit Gemini Text consent; image editing or generation requires separate Gemini Image consent. The user must explicitly apply the preview to persist its layer/history changes.
