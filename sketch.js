// p5.js sketch: glyph fully made of white circles, with hover repulsion.
// Controls:
// - Type a character to change the glyph
// - Backspace: reset to default glyph
// - R: regenerate dots
// - [ and ]: decrease / increase dot spacing
// - - and =: decrease / increase extrusion depth

/** @typedef {{ base: p5.Vector, pos: p5.Vector, vel: p5.Vector }} Dot */

let glyph = "2";
let dots = /** @type {Dot[]} */ ([]);

// Visual & layout
let rotateRad = -0.18; // slight tilt like the reference
let dotSpacing = 14; // base spacing (px)
let dotRadius = 5.0; // circle radius (px)
let bgColor;

// Extrusion (fake depth)
let depthLayers = 14;
let depthOffset; // p5.Vector

// Interaction physics
let hoverRadius = 90;
let repelStrength = 2.2;
let springK = 0.08;
let damping = 0.80;

// Offscreen buffer for sampling text fill
let pg;

function setup() {
  const c = createCanvas(windowWidth, windowHeight);
  c.parent("app");
  pixelDensity(1);

  bgColor = color(238);
  depthOffset = createVector(2.0, 1.6);

  pg = createGraphics(width, height);
  pg.pixelDensity(1);

  generateDots();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  pg = createGraphics(width, height);
  pg.pixelDensity(1);
  generateDots();
}

function draw() {
  background(bgColor);

  const center = createVector(width * 0.5, height * 0.5);
  const localMouse = screenToLocal(createVector(mouseX, mouseY), center, rotateRad);

  // Update physics in local (unrotated) space.
  for (const d of dots) {
    const toDot = p5.Vector.sub(d.pos, localMouse);
    const dist = toDot.mag();
    if (dist > 0.0001 && dist < hoverRadius) {
      const t = (hoverRadius - dist) / hoverRadius;
      const push = toDot.copy().normalize().mult(t * t * repelStrength);
      d.vel.add(push);
    }

    const spring = p5.Vector.sub(d.base, d.pos).mult(springK);
    d.vel.add(spring);
    d.vel.mult(damping);
    d.pos.add(d.vel);
  }

  // Draw rotated scene.
  push();
  translate(center.x, center.y);
  rotate(rotateRad);
  translate(-center.x, -center.y);

  noFill();
  stroke(10);
  strokeWeight(1);

  // Back-to-front extrusion
  for (let layer = depthLayers - 1; layer >= 0; layer--) {
    const ox = depthOffset.x * layer;
    const oy = depthOffset.y * layer;
    const alpha = map(layer, 0, depthLayers - 1, 220, 40);
    stroke(10, 10, 10, alpha);
    fill(255, 255, 255, 255);

    for (const d of dots) {
      circle(d.pos.x + ox, d.pos.y + oy, dotRadius * 2);
    }
  }

  pop();

  // Small HUD
  drawHint();
}

function drawHint() {
  push();
  noStroke();
  fill(10, 10, 10, 170);
  rect(16, 16, 420, 92, 12);
  fill(255);
  textSize(13);
  textLeading(18);
  textAlign(LEFT, TOP);
  text(
    `Glyph: "${glyph}"\nType: change glyph   [ / ]: spacing ${dotSpacing}\n- / =: depth ${depthLayers}   R: regenerate`,
    28,
    26
  );
  pop();
}

function generateDots() {
  dots = [];

  // Render glyph into pg on transparent background; sample brightness.
  pg.clear();
  pg.fill(255);
  pg.noStroke();
  pg.textAlign(CENTER, CENTER);
  pg.textStyle(NORMAL);

  // Fit text size to canvas (simple iterative fit).
  let ts = min(width, height) * 0.9;
  for (let i = 0; i < 5; i++) {
    pg.textSize(ts);
    const tw = max(1, pg.textWidth(glyph));
    const th = max(1, pg.textAscent() + pg.textDescent());
    const scale = min((width * 0.62) / tw, (height * 0.70) / th);
    ts *= scale;
  }
  pg.textSize(ts);

  const cx = width * 0.5;
  const cy = height * 0.50;
  pg.text(glyph, cx, cy);

  pg.loadPixels();

  // Derive dot radius from spacing for nicer packing.
  dotRadius = dotSpacing * 0.36;

  const stepX = dotSpacing;
  const stepY = dotSpacing * 0.86;
  const threshold = 10;

  let row = 0;
  for (let y = dotSpacing; y < height - dotSpacing; y += stepY) {
    const xOffset = (row % 2) * (stepX * 0.5);
    for (let x = dotSpacing + xOffset; x < width - dotSpacing; x += stepX) {
      const xi = constrain(floor(x), 0, width - 1);
      const yi = constrain(floor(y), 0, height - 1);
      const idx = 4 * (xi + yi * width); // red channel (text is white on transparent)
      const brightness = pg.pixels[idx];
      if (brightness > threshold) {
        const base = createVector(x, y);
        dots.push({
          base,
          pos: base.copy(),
          vel: createVector(0, 0),
        });
      }
    }
    row++;
  }
}

function keyTyped() {
  if (key === "r" || key === "R") {
    generateDots();
    return;
  }
  if (key === "[" || key === "]" || key === "-" || key === "=") return;

  // Accept a single printable character as glyph
  if (key && key.length === 1) {
    glyph = key;
    generateDots();
  }
}

function keyPressed() {
  if (keyCode === BACKSPACE) {
    glyph = "2";
    generateDots();
    return false;
  }

  if (key === "[") {
    dotSpacing = max(8, dotSpacing - 1);
    generateDots();
  } else if (key === "]") {
    dotSpacing = min(26, dotSpacing + 1);
    generateDots();
  } else if (key === "-") {
    depthLayers = max(1, depthLayers - 1);
  } else if (key === "=") {
    depthLayers = min(40, depthLayers + 1);
  }
}

/**
 * Converts screen point into local point under a transform:
 * translate(center), rotate(rot), translate(-center).
 */
function screenToLocal(p, center, rot) {
  const v = p5.Vector.sub(p, center);
  const c = cos(-rot);
  const s = sin(-rot);
  const x = v.x * c - v.y * s;
  const y = v.x * s + v.y * c;
  return createVector(x + center.x, y + center.y);
}

