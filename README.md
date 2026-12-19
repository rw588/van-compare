# Bigger than a Berlingo

Compare camper conversion layouts in right-hand-drive vans a size up from a Citroën Berlingo.
Everything is drawn to one scale and checked against your height.

Live site: https://rw588.github.io/van-compare/

Plain HTML, CSS and JavaScript with no build step. Open `index.html` to run it locally.

- `js/data.js`: van dimensions, mpg and sources. Add a van by copying an entry.
- `js/layouts.js`: conversion layouts and the fit checks. Layouts resize to each van.
- `js/app.js`: drawings, grid, chart and controls.
- `node tests/check.js`: checks that no furniture overlaps or leaves the load bay.

Dimensions are published maximums and some mpg figures are estimates. Measure the real van before cutting anything.
