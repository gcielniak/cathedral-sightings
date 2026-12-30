# Lincoln Cathedral sightings

A phone web page that shows where the top of Lincoln Cathedral's central tower should be visible, shows your GPS position on that map, and records whether you can really see it.

- Static files, no build step and no server. It must be served over HTTPS, because browsers only give GPS positions to secure pages.
- To host it on GitHub Pages: Settings, Pages, Deploy from a branch, `main`, `/ (root)`.
- Reports stay in the phone's browser. "Send reports" shares or downloads them as a CSV file. Don't commit that file here if the repository is public, because it holds positions.
- After changing any map file, raise the number in `sw.js` (such as `sightings-4`) so phones fetch the new copy.

`near/` holds the 1 m close-up out to 2 miles, in 16 tiles, and `near/parts.png`, which adds the west towers and the east end within a quarter mile. The `view-*.png` files hold the 24 m map out to 30 miles.

`geo.json` turns latitude and longitude into metres from the tower, fitted to the OSTN15 grid transform (error under 0.4 m across the map).

Heights: Environment Agency LiDAR, © Environment Agency copyright and/or database right 2022, Open Government Licence v3.0. Roads, rivers and places: © OpenStreetMap contributors, Overture Maps Foundation.
