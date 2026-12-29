# Calque Studio standalone concept

Open `index.html` directly in a modern browser. The entire folder can also be served by a static host. No build, app server, authentication, or network connection is needed.

The design follows a fictional exhibition called Flora from a workshop to opening night. Its poppy, petal and swallowtail are original generated cutouts. The wordmark and studio symbols follow Calque’s identity. The self-hosted fonts are DM Sans and Instrument Serif. Their licenses are in `assets/`.

## Preview policy

Use concept software renders here until the product UI is ready for public presentation. Keep the current app screenshots out of the landing page and the film during design review. The page labels the previews as interface concepts.

To integrate approved imagery later, replace the eight `studio-*.jpg` and two `workspace-*.jpg` files. They share a 2160 × 1350 canvas. Review alt text and camera positions in `motion.js` when the subject changes. The demo is a preview viewer. It does not open the production workspace.

## Interaction

- Select a studio or open `?studio=deck#studios` for a particular preview.
- Ctrl or Command + K opens the studio directory. Use the arrow keys to navigate, then Enter to choose. Escape returns to the page.
- Watch film plays ten scenes with title cards. The viewer supports pause, resume, scene selection, zoom, and left and right arrow keys.
- System appearance controls light and dark styling. Reduced motion keeps the previews static and removes scroll effects.


## Scroll scenes

The hero cutouts travel into Frame. The empty artboard in frame-empty.jpg and the finished studio-frame.jpg must use identical geometry. The Deck sequence uses the same botanical layers and follows native scroll. Previous and next controls work with reduced motion as well.
