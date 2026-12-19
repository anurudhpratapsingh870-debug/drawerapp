# Bugs — Studio 9: `atlas`
| ID | Severity | Area | Expected vs Actual | Screenshot | Fix |
| --- | --- | --- | --- | --- | --- |
| `BUG-ATL-001` | **Minor** | Connector Routing | Dashed cross-link avoids card interiors. Actual: orange dashed line (`Shared template metadata`) runs vertically right behind two blue cards. | `atlas_default_light_desktop.png`, `atlas_default_dark_desktop.png` | Route cross-links along outer gutter corridors with orthogonal elbows around card bounds. |
| `BUG-ATL-002` | **Polish** | Owner Name Truncation | Readable names. Actual: `Samir R...`, `Devon Pat...`, `Kira Sa...`, `Elena R...` truncate right beside priority badges. | `atlas_default_light_desktop.png` | Widen cards slightly or display compact initials avatar (`SR`, `DP`) + full name in tooltip. |
