# PlotLead CRM

A zero-dependency, browser-ready Real Estate Lead Management CRM with multi-Google Sheets live syncing, Kanban pipeline, automated Today follow-ups, project inventory tracking with cover photos, analytics, and Meta Ads Dataset (Conversions API) integration.

## Quick Start

- **Windows App Mode**: Double-click `Start PlotLead CRM.bat` to open in a clean standalone browser window.
- **Any OS / Browser**: Open `index.html` directly in Chrome, Edge, Firefox, or Safari.
- No installation, Node.js, or build step required.

## Key Features

- **Multi-Google Sheets Live Sync**: Connect multiple spreadsheets or tabs (`Anyone with the link → Viewer` or published CSV). Uses JSONP so live syncing works even over `file://`.
- **Dynamic Meta Lead Form Parsing**: Fixed buyer columns (`full_name`, `phone_number`, `email`, `Remarks`) always map cleanly (including stripping Meta's `p:` phone prefix and preserving extra remark columns), while changing form questions in any language (English, Tamil, etc.) are captured automatically and merged across sheets.
- **Smart Re-Sync**: Updates remarks and form answers for existing leads without creating duplicates.
- **All Leads & Lead Pipeline**: Search across names, phones, remarks, and form answers; filter by stage/project/source/sheet; drag-and-drop Kanban board; bulk actions; slide-over buyer detail drawer.
- **Automated Follow-ups**: Auto-creates a **Today** follow-up for newly imported leads, with full edit modal and 1-click presets (`Today`, `Tomorrow`, `+3 Days`, `Next Week`).
- **Projects**: Cover image upload (auto-compressed) or URL, plot inventory progress bars, direct Google Sheet linking, and campaign-based lead auto-linking.
- **Meta Ads Dataset (Conversions API)**: Supports both **Web Dataset (`website`)** and **CRM Dataset (`system_generated`)**, SHA-256 hashing for live dispatch, stage-to-event mapping, payload JSON inspector, single/batch retries, and simulation mode.
- **Import & Export**: Drag-and-drop CSV import, CSV exports, and full JSON backup/restore.

## Data Storage & Privacy

All CRM records, project images, sheet URLs, and settings are stored locally inside your browser's `localStorage` (`plotlead_crm_v2`). Use **Import & Export → Backup JSON** regularly to save a backup copy on your PC.
