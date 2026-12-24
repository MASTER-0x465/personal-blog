export function paint(canvas, night = false) {
  canvas.width = 540;
  canvas.height = 170;
  const c = canvas.getContext("2d");
  let seed = 42;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function box(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.floor(x), Math.floor(y), w, h);
  }
  const grad = c.createLinearGradient(0, 0, 0, 128);
  (night
    ? ["#080e22", "#24265a", "#555798", "#ac9bdc"]
    : ["#26213c", "#744764", "#f67859", "#ffbe75"]
  ).forEach((v, i) => grad.addColorStop(i / 3, v));
  box(0, 0, 540, 170, grad);
  for (let i = 0; i < 160; i++) box(rand() * 540, rand() * 75, 1, 1, "#fff9");
  for (let i = 0; i < 28; i++)
    box(
      rand() * 540,
      48 + rand() * 49,
      Math.floor(rand() * 55) + 4,
      1,
      "#ffcfaa44",
    );
  for (let y = -30; y <= 30; y++) {
    const r = Math.floor(Math.sqrt(900 - y * y));
    if (y < 10 || y % 5 !== 0)
      box(410 - r, 77 + y, 2 * r + 1, 1, night ? "#edeaff" : "#ffe4a1");
  }
  for (const [layer, color] of [
    "#994f60",
    "#643951",
    "#342940",
    "#1b1a2a",
  ].entries()) {
    let drift = 0;
    for (let x = 0; x < 540; x++) {
      drift = drift * 0.94 + rand() * 3 - 1.5;
      const h =
        83 +
        layer * 11 +
        Math.sin(x / 27 + layer * 3) * 10 +
        Math.sin(x / 10 + layer) * 4 +
        drift +
        16 * Math.exp(-(((x - 410) / 36) ** 2));
      box(
        x,
        h,
        1,
        70,
        night ? ["#52467e", "#423366", "#302851", "#161832"][layer] : color,
      );
    }
  }
  box(0, 126, 540, 44, night ? "#353269" : "#a45462");
  for (let i = 0; i < 600; i++) {
    const y = rand() * 44;
    const lit = i % 4 === 0;
    box(
      lit ? 401 + (rand() - 0.5) * (18 + y) : rand() * 540,
      126 + y,
      1 + Math.floor(rand() * 18),
      1,
      lit ? (night ? "#dcd7ff99" : "#ffbd79bb") : "#261e4055",
    );
  }
  for (let x = 0; x < 540; x++) {
    const y =
      164 -
      Math.max(0, x - 445) * 0.55 -
      Math.max(0, 357 - x) * 0.36 +
      Math.sin(x / 11) * 3;
    box(x, y, 1, 170, "#141522");
    if (rand() < 0.23 && (x > 460 || x < 342)) {
      const height = Math.floor(
        (rand() + 0.25) * (x > 460 ? x - 455 : 350 - x) * 0.7,
      );
      for (let j = 0; j < height; j++) {
        const w = Math.floor(((j % 9) * 0.6 + j * 0.15) * rand());
        box(x - w, y - height + j + 3, w * 2 + 1, 1, "#141522");
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = 345 + i * 9,
      y = 47 + Math.floor(rand() * 10);
    box(x, y, 2, 1, "#302233");
    box(x + 2, y + 1, 2, 1, "#302233");
    box(x + 4, y, 2, 1, "#302233");
  }
}
