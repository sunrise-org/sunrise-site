import { clamp, hex, mix, Pixels, rng, type RGB } from "./core.ts";

type Point = readonly [number, number];

function polygon(px: Pixels, points: Point[], color: RGB) {
  const low = Math.max(0, Math.floor(Math.min(...points.map((p) => p[1]))));
  const high = Math.min(px.h - 1, Math.ceil(Math.max(...points.map((p) => p[1]))));
  for (let y = low; y <= high; y++) {
    const edges: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) edges.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    edges.sort((a, b) => a - b);
    for (let i = 0; i + 1 < edges.length; i += 2) px.rect(Math.ceil(edges[i]), y, Math.floor(edges[i + 1]) - Math.ceil(edges[i]) + 1, 1, color);
  }
}

function line(px: Pixels, a: Point, b: Point, color: RGB, width = 1) {
  const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
  for (let i = 0; i <= steps; i++) px.rect(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps, width, width, color);
}

function pine(px: Pixels, x: number, ground: number, height: number, color: RGB, random: () => number) {
  line(px, [x, ground], [x + height * 0.025, ground - height], color, height > 70 ? 2 : 1);
  for (let y = 5; y < height; y += 2) {
    const spread = y / height * height * 0.24, crown = ground - height + y;
    const reach = spread * (0.4 + random() * 0.6);
    line(px, [x, crown], [x - reach, crown + 1 + random() * 3], color);
    line(px, [x + 1, crown], [x + reach * (0.6 + random() * 0.5), crown + 2 + random() * 3], color);
    if (y % 6 < 2) polygon(px, [[x-reach,crown+3],[x-reach*.4,crown-2],[x,crown-5],[x+reach*.7,crown+1],[x+reach,crown+4]], color);
  }
}

// Authored ridgelines and brushed silhouettes; layers move without repainting the scenery.
export function dawnLayers(w: number, h: number) {
  let px = new Pixels(w, h);
  const random = rng(717), phone = h > w;
  const sky = hex("#cd764b"), light = hex("#f8bf70"), ink = hex("#203139");
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const glow = Math.exp(-(((x / w - 0.66) / 0.4) ** 2 + ((y / h - 0.3) / 0.29) ** 2));
    const c = mix(sky, light, glow * 0.85);
    px.set(x, y, mix(c, hex("#7c554e"), clamp(y / h - 0.4) * 0.9));
  }

  // A rough cloud canopy frames the warm sky, with a broken dry-brush edge.
  for (let x = 0; x < w; x++) {
    const edge = h * (.13 + Math.sin(x / w * 8) * .045 + Math.sin(x / w * 37) * .012);
    for (let y = 0; y < edge; y++) {
      const at = (y*w+x)*4, old: RGB = [px.data[at],px.data[at+1],px.data[at+2]];
      const opacity = clamp((edge-y) / (h*.02) + (random()-.5)*.6);
      px.set(x,y,mix(old,mix(hex("#233c43"),hex("#36443d"),y/edge),opacity));
    }
  }
  const skyArt = px, sun = new Pixels(w,h);
  const sunX=w*(phone?.65:.075), sunY=h*(phone?.24:.4), sunR=h*(phone?.065:.075);
  for(let y=Math.max(0,Math.floor(sunY-sunR*3));y<Math.min(h,sunY+sunR*3);y++) for(let x=Math.max(0,Math.floor(sunX-sunR*3));x<Math.min(w,sunX+sunR*3);x++) {
    const dx=x-sunX,dy=y-sunY,d=Math.hypot(dx,dy),at=(y*w+x)*4;
    const rim=sunR+Math.sin(Math.atan2(dy,dx)*19)*.45;
    const color=d<rim?mix(hex("#ffe9af"),hex("#f7cf83"),clamp(d/sunR)*.2):hex("#f5c77e");
    sun.data.set([...color,d<rim?255:Math.round(Math.exp(-d*d/(sunR*sunR*3))*.3*255)],at);
  }
  px = new Pixels(w,h);
  const ridges: Point[][] = [
    [[0,.5],[.05,.46],[.1,.47],[.16,.35],[.21,.39],[.27,.34],[.33,.42],[.38,.46],[.45,.49],[.52,.51],[.59,.48],[.65,.43],[.71,.39],[.77,.42],[.84,.33],[.9,.36],[.96,.45],[1,.42]],
    [[0,.55],[.08,.5],[.16,.52],[.24,.47],[.32,.51],[.42,.56],[.5,.59],[.58,.55],[.67,.48],[.75,.52],[.82,.49],[.9,.56],[1,.51]],
    [[0,.66],[.1,.6],[.18,.63],[.26,.58],[.36,.64],[.47,.7],[.58,.68],[.68,.62],[.79,.59],[.9,.64],[1,.6]],
    [[0,.78],[.1,.71],[.22,.72],[.34,.79],[.46,.83],[.58,.79],[.71,.72],[.83,.74],[1,.7]],
  ];
  if (phone) ridges.forEach((ridge,index)=>{
    const scale=[.6,.75,.9,1][index];
    ridges[index]=ridge.map(([x,y])=>[x,y*scale] as Point);
  });
  const tones = ["#c27844", "#aa573e", "#7f3e3c", "#49363b"].map(hex);
  const groundAt = (ridge: Point[], x: number) => {
    const at = x / w;
    let i = 0; while (i < ridge.length - 2 && ridge[i + 1][0] < at) i++;
    const a = ridge[i], b = ridge[i + 1];
    return h * (a[1] + (b[1] - a[1]) * (at - a[0]) / (b[0] - a[0]));
  };
  ridges.forEach((ridge, index) => {
    const edge: Point[] = [];
    for (let x = 0; x <= w; x += 2) edge.push([x, groundAt(ridge, x) + (random() - 0.5) * 2.4]);
    polygon(px, [...edge, [w,h], [0,h]], tones[index]);
    const count = index === 0 ? 25 : index * 34;
    for (let i = 0; i < count; i++) {
      const x = random() * w, ground = groundAt(ridge, x) + 3 + random() * h * 0.04;
      const height = (8 + random() * (index + 1) * 22) * (phone ? .8 : 1);
      pine(px, x, ground, height, mix(tones[index], ink, .12 + index * .07), random);
    }
    // Short, directional marks break up the flat mountain colour like dry pigment.
    for (let i = 0; i < w * 15; i++) {
      const x = random() * w, y = groundAt(ridge, x) + random() * h * .17;
      line(px, [x,y], [x + 1 + random() * 4,y + 1], mix(tones[index], light, random() * .09));
    }
  });

  const meadow: Point[] = [[0,h*.88],[w*.18,h*.82],[w*.36,h*.88],[w*.53,h*.86],[w*.71,h*.82],[w*.86,h*.85],[w,h*.82],[w,h],[0,h]];
  polygon(px, meadow, hex("#303a38"));
  for (let i = 0; i < 18; i++) {
    const x = i < 10 ? random() * w * .18 : w * (.89 + random() * .11);
    pine(px, x, h * (.93 + random() * .1), h * (.13 + random() * .23), hex("#293536"), random);
  }

  const terrain = px;
  px = new Pixels(w,h);
  for (let i = 0; i < w * 2; i++) {
    const x = random() * w, ground = h * (.87 + random() * .16), height = 6 + random() * h * .12;
    const bend = (random() - .5) * height * .7, tone = mix(hex("#273738"), hex("#8c805f"), random() * .55);
    const middle: Point = [x + bend * .3, ground - height * .55], end: Point = [x + bend, ground - height];
    line(px, [x,ground], middle, tone); line(px, middle, end, tone);
    if (i % 3 === 0) for (let k = 0; k < 6; k++) {
      const at = k / 6, xx = end[0] - bend * at * .2, yy = end[1] + height * .2 * at;
      line(px, [xx,yy], [xx + 2 + random() * 3,yy + 2], tone);
    }
  }

  const grass = px;
  for (const layer of [skyArt,terrain,grass]) for (let i = 0; i < layer.data.length; i += 4) {
    if (!layer.data[i+3]) continue;
    const grain = (random() - .5) * 9;
    layer.data[i] += grain; layer.data[i+1] += grain; layer.data[i+2] += grain;
  }
  return {sky:skyArt,sun,terrain,grass};
}

