# Seatscape: pick your seat in 3D

A concert hall you can fly around in your browser. Hover a section to see its price and how many seats are left, click it to zoom in, pick a seat, and the camera takes you to that seat so you see the stage exactly as you would on the night. Book it and you get a ticket.

The event, the hall and the brand (Aurora Strings, Lumen Hall, Seatscape) are made up for this demo.

## Try it

Double-click `index.html`. It opens in Chrome, Edge, Firefox or Safari, works offline, and needs no install.

1. Drag to turn the whole hall 360°, and scroll to zoom.
2. Hover a section: it lights up with its number, price and seats left.
3. Click it: the camera glides to that section. Free seats light up, taken seats have a person in them.
4. Click a free seat: the camera flies to it and shows you the stage from there. Drag to look all around you, scroll to zoom in on the stage.
5. Press **Book seat**: you get a demo ticket with section, row, seat, date and a barcode.
6. Press **Back** or Esc to go up one step. Click a price in the list to jump to that area.

Works on phones too (tap, drag, pinch to zoom).

## What's inside

- 2,440 seats in 19 sections over 4 price areas: Front Rows $150, Stalls $70, Mezzanine $45, Balcony $25
- Full 360° camera in the hall, in a section and from your seat, with smooth eased flights between them
- Theatre chairs with padded velvet seats, curved stitched backs, wooden armrests and brass seat numbers. Near seats use the detailed chair, far seats a light one, so it stays smooth
- Wood panels, gold rails, stage curtains, a grand piano and an orchestra
- A dark concert mood with warm stage, wall and aisle lights, drawn simply so it runs smoothly on ordinary laptops
- An audience in the taken seats, and live seat counts that go down when you book
- One file, no server, no outside links

## Built with

- [Three.js](https://threejs.org) for the 3D hall and its materials
- Plain JavaScript, HTML and CSS
- esbuild to pack everything into one `index.html`
- The Inter font (SIL Open Font License), built into the page

## Change it and rebuild

The code is in `src/`:

- `src/data.js`: the event, prices, and how the rows and sections are laid out
- `src/scene.js`: the hall, stage, lights, seats and audience
- `src/textures.js`: wood, carpet and light textures drawn in code
- `src/chair.js`: the theatre chair (detailed and light versions)
- `src/main.js`: hover, clicks, camera flights, booking and the ticket
- `src/index.html`: the page and its styles

```
npm install
npm run build
```

This writes a new `index.html`.

## Note

This is a demo. No payment is taken and the ticket is not valid for entry.

Made by Saja.
