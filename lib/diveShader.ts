/** Seconds from the first frame to the moment the next section stands still. */
export const DIVE_SECONDS = 1.1;
/** When water hides the whole screen, going down the page and coming back up. */
export const COVERED_SECONDS = { sinking: 0.57, rising: 0.19 };

type Ink = [red: number, green: number, blue: number];
/**
 * Every border between two sections has its own scene, in page order. These are the
 * two colours of its light.
 */
export const DIVE_SCENES: [Ink, Ink][] = [
  // Tide
  [
    [0.16, 0.32, 1.0],
    [0.56, 0.24, 1.0],
  ],
  // Bubbles
  [
    [0.1, 0.46, 1.0],
    [0.36, 0.26, 1.0],
  ],
  // Whirlpool
  [
    [0.7, 0.2, 0.98],
    [0.22, 0.28, 1.0],
  ],
  // Aurora
  [
    [0.08, 0.62, 0.8],
    [0.5, 0.26, 1.0],
  ],
  // Current
  [
    [0.06, 0.36, 0.96],
    [0.12, 0.62, 0.98],
  ],
  // Drop
  [
    [0.3, 0.46, 1.0],
    [0.66, 0.5, 1.0],
  ],
];

/**
 * The camera goes through a water surface. Going down, the old page tips away
 * above it and the next page rises out of the dark. Coming up, the old page sinks
 * and the next one waits in the air. The scene decides what the surface looks like.
 * Positions are in screen heights from the middle of the screen, with y up.
 *
 * Every scene is a shader of its own, because one for all takes seconds to prepare.
 */
export const diveFragment = (scene: number) => `#version 300 es
precision highp float;
uniform vec2 size;
uniform float time;
uniform float seed;        // a new shape every time
uniform float mirror;      // 1 or -1, flips the shape
uniform bool rising;       // up the page instead of down
uniform vec3 inkA;
uniform vec3 inkB;
uniform sampler2D leaving;
uniform sampler2D arriving;
uniform vec4 leavingBox;   // where the picture sits: left, top, width, height
uniform vec4 arrivingBox;
uniform float density;     // picture pixels for every screen pixel
uniform sampler2D leavingLive;    // what a canvas on the page shows right now
uniform sampler2D arrivingLive;
uniform vec4 leavingLiveBox;      // no width means no canvas
uniform vec4 arrivingLiveBox;
out vec4 color;

const int TIDE = 0;
const int BUBBLES = 1;
const int WHIRLPOOL = 2;
const int AURORA = 3;
const int CURRENT = 4;
const int DROP = 5;
const int scene = ${scene}; // the position in DIVE_SCENES
const float END = ${DIVE_SECONDS.toFixed(2)};
const float LENS = 1.5;
const vec3 DEEP = vec3(0.010, 0.013, 0.036);
const vec2 EYE = vec2(0.0, -0.03); // middle of the whirlpool and the drop

float span(float from, float to) {
  return clamp((time - from) / (to - from), 0.0, 1.0);
}

float soft(float from, float to) {
  return smoothstep(from, to, time);
}

float eased(float at) {
  return at * at * (3.0 - 2.0 * at);
}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 x = vec2(1.0, 0.0);
  return mix(mix(hash(i), hash(i + x.xy), u.x), mix(hash(i + x.yx), hash(i + x.xx), u.x), u.y);
}

vec2 spin(vec2 v, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

vec4 over(vec4 top, vec4 below) {
  return top + below * (1.0 - top.a);
}

// Joins two shapes like drops that touch.
float melt(float a, float b, float reach) {
  float h = max(reach - abs(a - b), 0.0) / reach;
  return min(a, b) - h * h * reach * 0.25;
}

/* ---------- The surface ---------- */

struct Surface {
  float off;    // distance to it, positive where the old page still is
  vec2 normal;  // points towards the old page
  float along;  // position along it
  float late;   // 0 where the next page shows first, 1 where it shows last
  float rim;    // how soft it is
};

// One tilted, bowed and restless line.
Surface tide(vec2 p, float aspect) {
  float way = rising ? -1.0 : 1.0;
  float across = p.x / aspect;
  float sweep = rising ? span(0.14, 0.64) : span(0.02, 0.55);
  sweep = mix(sweep, eased(sweep), 0.75);
  float line = mix(-0.98, 0.92, sweep);
  line += across * mix(0.46, 0.22, sweep) + 0.42 * (across + 0.16) * (across + 0.16);
  line *= way;
  line += 0.022 * sin(p.x * 4.6 + time * 7.0 + seed) + 0.012 * sin(p.x * 10.3 - time * 9.0 + seed * 2.0);
  line += 0.05 * (noise(vec2(p.x * 2.4 + seed, time * 2.6)) - 0.5);
  return Surface((p.y - line) * way, vec2(0.0, way), p.x, clamp(0.5 - p.y, 0.0, 1.0), 0.004);
}

// Domes of foam that ride on a line.
float foam(vec2 p, float line, float tilt, float width, float layer) {
  float nearest = 9.0;
  float column = floor(p.x / width);
  for (int i = -1; i <= 1; i++) {
    vec2 id = vec2(column + float(i), layer + floor(seed * 9.0));
    float grow = hash(id);
    vec2 middle = vec2((id.x + 0.25 + 0.5 * hash(id + 2.7)) * width, 0.0);
    middle.y = line + tilt * middle.x + width * (0.9 * grow - 0.35) + 0.02 * sin(time * 9.0 + id.x * 2.0);
    nearest = min(nearest, length(p - middle) - width * mix(0.42, 0.72, grow));
  }
  return nearest;
}

// Down: a rising wall of foam. Up: bubbles that open like windows to the next page.
Surface bubbleWall(vec2 p, float aspect) {
  float row = clamp(0.5 - p.y, 0.0, 1.0);
  float off;
  if (!rising) {
    float sweep = span(0.02, 0.55);
    float line = mix(-1.0, 0.86, mix(sweep, eased(sweep), 0.6));
    float tilt = -0.16;
    off = p.y - line - tilt * p.x;
    off = melt(off, foam(p, line, tilt, 0.30, 1.0), 0.05);
    off = melt(off, foam(p, line + 0.05, tilt, 0.13, 2.0), 0.03);
  } else {
    off = 9.0;
    for (int i = 0; i < 12; i++) {
      vec2 cell = vec2(float(i % 4), float(i / 4));
      vec2 id = cell + floor(seed * 9.0);
      vec2 at = (cell + 0.5 + 0.6 * (vec2(hash(id), hash(id + 5.3)) - 0.5)) / vec2(4.0, 3.0);
      vec2 middle = vec2((at.x - 0.5) * aspect, 0.5 - at.y);
      middle.y += 0.10 * span(0.1, 0.7);
      float born = 0.13 + 0.08 * cell.y + 0.09 * hash(id + 9.1);
      float age = clamp((time - born) / 0.36, 0.0, 1.0);
      float radius = 0.66 * max(1.0, aspect / 2.2) * age * mix(age, 1.0, 0.45) - 0.6 * (1.0 - span(born - 0.12, born));
      off = melt(off, length(p - middle) - radius, 0.06);
    }
  }
  return Surface(off, vec2(0.0, 1.0), p.x, row, 0.004);
}

// Three arms around the middle. Down: it opens. Up: the old page drains away.
Surface whirlpool(vec2 p, float corner) {
  vec2 d = p - EYE;
  float r = length(d);
  float arms = sin(3.0 * atan(d.y, d.x) + 5.5 * log(r + 0.06) + (rising ? 13.0 : -15.0) * time + seed);
  arms *= 0.10 * smoothstep(0.0, 0.35, r);
  float grow = rising ? eased(span(0.14, 0.64)) : pow(span(0.03, 0.56), 1.45);
  float radius = rising ? mix(corner + 0.2, -0.22, grow) : mix(-0.14, corner + 0.14, grow);
  float way = rising ? -1.0 : 1.0;
  float off = (r - radius) * way - arms;
  float late = clamp(r / corner, 0.0, 1.0);
  return Surface(off, d / max(r, 0.001) * way, p.x + p.y * 0.8, rising ? 1.0 - late : late * 0.7, 0.004);
}

// Water that rushes in from the side, with fingers.
Surface current(vec2 p, float aspect) {
  float way = rising ? -1.0 : 1.0;
  float sweep = rising ? span(0.14, 0.64) : span(0.02, 0.55);
  sweep = mix(sweep, eased(sweep), 0.7);
  float x = p.x * way;
  float front = mix(aspect * 0.5 + 0.44, -aspect * 0.5 - 0.44, sweep);
  float fingers = 0.26 * (noise(vec2(p.y * 2.6 + seed, time * 1.6)) - 0.5)
                + 0.13 * (noise(vec2(p.y * 9.0 + seed * 3.0, time * 3.2)) - 0.5);
  float off = (front - x + 0.34 * p.y + fingers) * 0.94;
  return Surface(off, normalize(vec2(-way, 0.34)), p.y, clamp(0.5 - x / aspect, 0.0, 1.0) * 0.8, 0.004);
}

// No edge at all, only a curtain of light that passes.
Surface aurora(vec2 p) {
  float way = rising ? -1.0 : 1.0;
  float sweep = rising ? span(0.12, 0.64) : span(0.02, 0.55);
  float line = mix(-0.92, 0.98, mix(sweep, eased(sweep), 0.6));
  float folds = 0.36 * (noise(vec2(p.x * 1.9 + seed, time * 0.9)) - 0.5)
              + 0.16 * (noise(vec2(p.x * 7.0 + seed * 3.0, time * 1.8)) - 0.5);
  return Surface(p.y * way - line - folds, vec2(0.0, way), p.x, clamp(0.5 - p.y, 0.0, 1.0), 0.11);
}

// Where the drop is. Down: it falls in. Up: it leaps out again.
vec2 dropAt() {
  if (rising) return EYE + vec2(0.0, 0.95 * pow(span(0.50, 0.76), 1.3));
  float fall = span(0.0, 0.15);
  return EYE + vec2(0.0, 0.62 * (1.0 - fall * fall));
}

float dropRadius(float corner) {
  if (rising) return mix(corner + 0.12, 0.034, eased(span(0.12, 0.54)));
  // It keeps growing after it covered the screen, so every ring leaves the picture.
  return time < 0.15 ? -0.5 : (corner + 0.05) * pow((time - 0.14) / 0.42, 0.9);
}

// One ring that grows from the impact, or closes until only the drop is left.
Surface ring(vec2 p, float corner) {
  float way = rising ? -1.0 : 1.0;
  vec2 d = p - (rising ? dropAt() : EYE);
  float r = length(d);
  float late = clamp(r / corner, 0.0, 1.0);
  return Surface((r - dropRadius(corner)) * way, d / max(r, 0.001) * way, p.x + p.y * 0.8, rising ? 1.0 - late : late * 0.6, 0.004);
}

Surface surfaceAt(vec2 p, float aspect, float corner) {
  if (scene == BUBBLES) return bubbleWall(p, aspect);
  if (scene == WHIRLPOOL) return whirlpool(p, corner);
  if (scene == CURRENT) return current(p, aspect);
  if (scene == AURORA) return aurora(p);
  if (scene == DROP) return ring(p, corner);
  return tide(p, aspect);
}

/* ---------- The pages ---------- */

// Where the ray through p meets a page that is turned (lean, yaw, roll) and moved
// (right, up, away).
vec2 onPage(vec2 p, vec3 turn, vec3 move) {
  vec3 c = cos(turn);
  vec3 s = sin(turn);
  mat3 roll = mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
  mat3 yaw = mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y);
  mat3 lean = mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x);
  mat3 page = lean * yaw * roll;
  vec3 middle = move + vec3(0.0, 0.0, LENS);
  vec3 ray = vec3(p, LENS);
  vec3 hit = ray * dot(page[2], middle) / dot(page[2], ray) - middle;
  return vec2(0.5 + dot(hit, page[0]) * size.y / size.x, 0.5 - dot(hit, page[1]));
}

vec2 leavingAt(vec2 p, float corner) {
  float go = span(0.0, rising ? 0.62 : 0.56);
  float fall = go * mix(0.45, 1.0, go);
  float way = rising ? -1.0 : 1.0;
  vec3 turn = vec3(0.52, 0.0, 0.0);
  vec3 move = vec3(0.0, 0.20, 0.10);
  if (scene == TIDE && rising) {
    turn = vec3(-0.46, 0.0, 0.0);
    move = vec3(0.0, -0.30, 0.34);
  } else if (scene == BUBBLES) {
    turn = rising ? vec3(-0.14, 0.0, -0.10 * mirror) : vec3(0.22, 0.0, 0.13 * mirror);
    move = rising ? vec3(0.0, -0.14, 0.55) : vec3(0.0, 0.34, 0.16);
  } else if (scene == WHIRLPOOL) {
    vec2 d = p - EYE;
    float r = length(d);
    d = spin(d, mirror * (rising ? -3.4 : 2.3) * fall * exp(-r * 1.5));
    p = EYE + d * (1.0 + (rising ? 1.7 : 0.8) * fall * exp(-r * 1.1));
    turn = vec3(0.0);
    move = vec3(0.0, 0.0, 0.12);
  } else if (scene == CURRENT) {
    turn = vec3(0.0, 0.62 * way, 0.05 * mirror);
    move = vec3(-0.55 * way, 0.0, 0.22);
  } else if (scene == AURORA) {
    p.y -= way * fall * fall * (0.05 + 0.55 * noise(vec2(p.x * 17.0, seed)));
    turn = vec3(0.12 * way, 0.0, 0.0);
    move = vec3(0.0, 0.0, 0.06);
  } else if (scene == DROP) {
    turn = vec3(0.0);
    move = vec3(0.0, 0.0, 0.14);
    if (rising) {
      vec2 d = p - dropAt();
      float radius = dropRadius(corner);
      float bulge = length(d) / max(radius, 0.001);
      p = EYE + d * min((corner + 0.12) / radius, 7.0) * (1.0 + 0.35 * fall * bulge * bulge * bulge);
    }
  }
  return onPage(p, turn * fall, move * fall);
}

vec2 arrivingAt(vec2 p, float drift) {
  float way = rising ? -1.0 : 1.0;
  vec3 turn = vec3(-0.34, 0.0, 0.0);
  vec3 move = vec3(0.0, -0.30, 0.42);
  if (scene == TIDE && rising) {
    turn = vec3(0.30, 0.0, 0.0);
    move = vec3(0.0, 0.34, 0.30);
  } else if (scene == BUBBLES) {
    turn = rising ? vec3(0.0) : vec3(-0.18, 0.0, -0.16 * mirror);
    move = rising ? vec3(0.0, 0.08, -0.30) : vec3(0.0, -0.34, 0.34);
  } else if (scene == WHIRLPOOL) {
    vec2 d = p - EYE;
    d = spin(d, mirror * (rising ? 1.5 : -2.6) * drift * exp(-length(d) * 1.3));
    p = EYE + d;
    turn = vec3(0.0);
    move = vec3(0.0, 0.0, rising ? -0.28 : 0.75);
  } else if (scene == CURRENT) {
    turn = vec3(0.0, -0.55 * way, 0.0);
    move = vec3(0.62 * way, 0.0, 0.30);
  } else if (scene == AURORA) {
    p.y += way * drift * (0.10 + 0.60 * (noise(vec2(p.x * 13.0, seed + 4.0)) - 0.25));
    turn = vec3(0.0);
    move = vec3(0.0, 0.0, 0.10);
  } else if (scene == DROP) {
    turn = vec3(0.0);
    move = vec3(0.0, 0.0, rising ? -0.22 : 0.55);
  }
  return onPage(p, turn * drift, move * drift);
}

vec4 pageAt(sampler2D page, vec4 box, vec2 at, vec2 blur) {
  at = (at - box.xy) / box.zw;
  vec2 rim = 0.002 / box.zw;
  vec2 inside = smoothstep(-rim, vec2(0.0), at) * (1.0 - smoothstep(vec2(1.0), 1.0 + rim, at));
  float shown = inside.x * inside.y;
  if (shown <= 0.0) return vec4(0.0);
  if (max(blur.x, blur.y) < 0.0004) return textureLod(page, at, 0.0) * shown;
  float level = log2(max(sqrt(blur.x * blur.y) * size.y * density * 0.55, 1.0));
  vec4 sum = textureLod(page, at, level) * 2.0;
  for (int i = 0; i < 10; i++) {
    float turn = float(i) * 2.39996;
    vec2 off = sqrt((float(i) + 0.5) / 10.0) * blur * vec2(cos(turn) * size.y / size.x, sin(turn));
    sum += textureLod(page, at + off / box.zw, level);
  }
  return sum / 12.0 * shown;
}

// The name and the keyboard have their own canvas, which the pictures of the page miss.
vec4 withLive(vec4 page, sampler2D live, vec4 box, vec2 at) {
  if (box.z <= 0.0) return page;
  at = (at - box.xy) / box.zw;
  if (any(lessThan(at, vec2(0.0))) || any(greaterThan(at, vec2(1.0)))) return page;
  return over(textureLod(live, at, 0.0), page);
}

// Fast water smears the page along the way it flows.
vec2 smear(float amount) {
  if (scene == CURRENT) return amount * vec2(4.5, 0.4);
  if (scene == AURORA) return amount * vec2(0.4, 4.0);
  return vec2(amount);
}

/* ---------- What floats in the water ---------- */

// Turns the screen so that everything flows along y.
vec2 flowAt(vec2 p) {
  float way = rising ? -1.0 : 1.0;
  vec2 d = p - EYE;
  if (scene == WHIRLPOOL) return vec2(0.45 * log(length(d) + 0.05), -0.30 * mirror * way * atan(d.y, d.x));
  if (scene == CURRENT) return vec2(p.y, -p.x * way);
  if (scene == DROP) return vec2(0.5 * atan(d.y, d.x), length(d) * way);
  return vec2(p.x, p.y * way);
}

// Specks in the water. They race past while the camera falls and slow down with it.
float motes(vec2 p, float cell, float near, float amount) {
  float left = 1.0 - span(0.0, END);
  p.y -= near * (1.0 - left * left * left);
  float streak = 1.0 + 9.0 * near * left * left;
  vec2 grid = vec2(cell, cell * (1.0 + 1.6 * near));
  vec2 id = floor(p / grid) + floor(near * 91.0) + floor(seed * 9.0);
  if (hash(id) > amount) return 0.0;
  vec2 middle = 0.25 + 0.5 * vec2(hash(id + 3.1), hash(id + 7.7));
  vec2 d = (fract(p / grid) - middle) * grid / cell;
  d.y /= streak;
  float radius = mix(0.025, 0.085, pow(hash(id + 1.3), 2.0));
  return exp(-dot(d, d) / (radius * radius)) * mix(0.25, 1.0, hash(id + 9.2)) / sqrt(streak);
}

// Round bubbles, or drops on the glass. xy bends what is behind them, z is their light.
vec3 beads(vec2 p, float cell, float climb, float amount, float layer) {
  float left = 1.0 - span(0.0, END);
  p.y -= climb * (1.0 - left * left * left);
  p.x += 0.10 * cell * sin(p.y / cell * 1.3 + layer);
  vec2 id = floor(p / cell) + layer * 17.0 + floor(seed * 9.0);
  if (hash(id) > amount) return vec3(0.0);
  float radius = mix(0.14, 0.42, pow(hash(id + 1.3), 1.6));
  vec2 middle = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * (1.0 - 2.0 * radius);
  vec2 d = (fract(p / cell) - 0.5 - middle) / radius;
  float r = length(d);
  if (r > 1.0) return vec3(0.0);
  vec2 shine = d - vec2(-0.36, 0.40);
  float light = smoothstep(0.55, 0.96, r) * (1.0 - smoothstep(0.96, 1.0, r)) * (0.35 + 0.65 * smoothstep(-0.6, 0.9, d.y));
  return vec3(-d * r * r * radius * cell * 1.3, light * 0.7 + exp(-dot(shine, shine) * 22.0) * 0.9);
}

/* ---------- Light on the surface ---------- */

// Thin strands of light twist along it. x is sharp, y is the glow around them.
vec2 strands(float off, float along, float loose) {
  vec2 lit = vec2(0.0);
  for (int i = 0; i < 7; i++) {
    float k = float(i);
    float twist = 0.040 * sin(along * (2.3 + k * 0.8) + k * 2.1 + seed + time * (3.0 + k * 0.6))
                + 0.014 * sin(along * (7.0 + k * 1.9) - time * (6.0 + k) + k);
    float gap = abs(off - loose * twist * (0.35 + 0.65 * noise(vec2(along * 1.7 + k * 5.0, seed))));
    float weight = 0.25 + 0.75 * noise(vec2(along * 4.0 + k * 7.0 + time * 2.0, k + seed));
    lit += weight * vec2(pow(0.0022 / (gap + 0.0022), 1.35), pow(0.02 / (gap + 0.02), 2.0));
  }
  return lit;
}

// Rings that follow the first one.
vec2 ripples(float off) {
  vec2 lit = vec2(0.0);
  float way = rising ? -1.0 : 1.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    float gap = abs(off + way * k * (0.045 + 0.02 * k));
    lit += vec2(1.5 * pow(0.0026 / (gap + 0.0026), 1.3), pow(0.02 / (gap + 0.02), 2.0)) / (1.0 + k * 0.8);
  }
  return lit;
}

// Hanging curtains of light. xyz is their colour.
vec3 curtains(vec2 p, float off) {
  vec3 sum = vec3(0.0);
  float way = rising ? -1.0 : 1.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float fold = 0.10 * sin(p.x * (2.2 + k) + time * (2.0 + k * 0.5) + seed + k * 2.0) + 0.05 * sin(p.x * (7.0 + k * 2.0) - time * 3.0 + k);
    float height = off + (k - 1.5) * 0.13 + fold;
    float ray = noise(vec2(p.x * 26.0 + fold * 60.0 + k * 9.0, time * 2.0 + k));
    float body = smoothstep(-0.015, 0.03, height) * exp(-max(height, 0.0) * mix(9.0, 4.0, ray));
    sum += mix(inkA * vec3(0.8, 1.15, 1.0), inkB, clamp(height * 3.2 + k * 0.12, 0.0, 1.0)) * body * (0.25 + 0.75 * ray * ray);
  }
  return sum;
}

void main() {
  vec2 screen = gl_FragCoord.xy / size;
  float aspect = size.x / size.y;
  float corner = length(vec2(aspect * 0.5, 0.53));
  vec2 p = vec2((screen.x - 0.5) * aspect, screen.y - 0.5);

  // The current always comes from its own side, so only its slope can flip.
  vec2 flip = scene == CURRENT ? vec2(1.0, mirror) : vec2(mirror, 1.0);
  Surface surface = surfaceAt(p * flip, aspect, corner);
  float off = surface.off;
  vec2 slope = vec2(dFdx(off), dFdy(off));
  vec2 normal = scene == BUBBLES ? slope / max(length(slope), 0.000001) : surface.normal * flip;
  float under = 1.0 - smoothstep(-surface.rim, surface.rim, off); // on the new side
  float wet = rising ? 1.0 - under : under;
  float deep = max(rising ? off : -off, 0.0);
  vec3 tint = mix(inkA, inkB, smoothstep(0.1, 0.9, screen.x + 0.25 * (noise(p * 2.0 + seed) - 0.5)));

  // Water clings to what it touches, so both pages stretch towards the surface.
  float touch = exp(-off * off / 0.022);
  if (scene != TIDE) touch *= soft(0.0, 0.12) * (1.0 - soft(0.60, 0.90));
  vec2 bent = p;
  if (scene != AURORA) {
    bent -= normal * off * 0.55 * touch;
    bent += vec2(normal.y, -normal.x) * touch * 0.016 * sin(dot(p, normal) * 46.0 + surface.along * 9.0 + time * 16.0);
  }
  if (scene == DROP) {
    float swell = sin(off * 44.0) * exp(-abs(off) * (rising ? 9.0 : 5.0));
    bent += normal * swell * 0.022 * (1.0 - soft(0.50, 0.80)) * soft(0.10, 0.2);
  }
  bent += wet * (1.0 - soft(0.5, 0.95)) * soft(0.0, 0.1) * 0.007 * vec2(sin(p.y * 17.0 + time * 9.0), cos(p.x * 13.0 + time * 8.0));

  // Bubbles pass between the camera and the page. After surfacing, drops run down the glass.
  float beadLight = 0.0;
  if (scene == BUBBLES) {
    vec3 bead = beads(p, 0.40, 0.9, 0.42, 1.0) + beads(p + 0.4, 0.21, 1.3, 0.40, 2.0) + beads(p + 0.7, 0.10, 1.8, 0.34, 3.0);
    float around = max(wet, exp(-abs(off) * 6.0)) * soft(0.0, 0.12);
    bent += bead.xy * around * (1.0 - soft(0.50, 0.76));
    beadLight = bead.z * around * (1.0 - soft(0.56, 0.92));
  } else if (scene == TIDE && rising) {
    vec3 bead = beads(p, 0.12, -0.34, 0.13, 5.0) + beads(p + 0.3, 0.055, -0.16, 0.20, 6.0);
    float around = under * soft(0.22, 0.34) * (1.0 - soft(0.56, 0.84));
    bent += bead.xy * around * 2.2;
    beadLight = bead.z * around * 0.55;
  }

  vec4 seen = vec4(0.0);
  if (time < (rising ? 0.80 : 0.62)) {
    float go = span(0.0, 0.56);
    float fall = go * mix(0.45, 1.0, go);
    vec2 at = leavingAt(bent, corner);
    float dim = rising ? 1.0 - 0.80 * soft(0.0, 0.34) : 1.0 - 0.88 * soft(0.0, 0.26);
    seen = pageAt(leaving, leavingBox, at, smear(0.010 * fall)) * dim;
    seen = withLive(seen, leavingLive, leavingLiveBox, at);
  }

  // Under water it is dark, apart from light that falls in from the surface.
  float waterLeft = 1.0 - soft(0.60, 1.04);
  float slant = p.x - p.y * 0.3 + seed;
  float rays = noise(vec2(slant * 2.6, time * 1.2)) * (0.4 + 0.6 * noise(vec2(slant * 9.0, time * 1.8 + 4.0)));
  vec3 water = DEEP + tint * (0.34 * exp(-deep * 5.5) + 0.10 * rays * exp(-deep * 1.3));

  // The next page still drifts while it is already readable.
  float late = surface.late;
  float shown = rising ? soft(0.22 + late * 0.24, 0.50 + late * 0.24) : soft(0.40 + late * 0.16, 0.76 + late * 0.16);
  float left = 1.0 - span((rising ? 0.22 : 0.34) + late * 0.05, END);
  vec4 page = vec4(0.0);
  if (shown > 0.0 && under > 0.0) {
    vec2 at = arrivingAt(bent, left * left * left);
    page = pageAt(arriving, arrivingBox, at, smear(0.014 * (1.0 - shown) * (1.0 - shown)));
    page = withLive(page, arrivingLive, arrivingLiveBox, at);
    page.rgb *= mix(tint * 0.8 + 0.12, vec3(1.0), smoothstep(0.35, 1.0, shown));
  }

  if (rising) {
    // The old page goes under where it stands. The next one is already in the air.
    float flooded = soft(0.0, 0.18);
    vec4 sunk = vec4(seen.rgb * mix(vec3(1.0), tint * 0.9 + 0.2, flooded), seen.a);
    color = mix(over(sunk, vec4(water, 1.0) * flooded), page * shown, under);
  } else {
    seen *= exp(-deep * 7.0) * (1.0 - soft(0.44, 0.60));
    vec4 below = over(vec4(seen.rgb * mix(tint, vec3(1.0), 0.45), seen.a * 0.6), vec4(water, 1.0)) * waterLeft;
    color = mix(seen, over(page * shown, below), under);
  }

  vec3 pale = mix(tint, vec3(0.80, 0.85, 1.0), 0.62);
  float start = soft(0.0, 0.07);
  vec3 light = tint * 0.20 * exp(-abs(off) * 9.0);
  if (scene == AURORA) {
    light += curtains(p, off) * 0.75 * soft(0.0, 0.2) * (1.0 - soft(0.62, 1.0));
  } else {
    vec2 lit;
    if (scene == DROP) lit = ripples(off) * (rising ? 1.0 - soft(0.74, 0.80) : soft(0.13, 0.18));
    else if (scene == BUBBLES) lit = strands(off, surface.along, 0.5) * 0.72;
    else lit = strands(off, surface.along, scene == CURRENT ? 1.5 : 1.0);
    float spray = motes(flowAt(p) + 0.13, 0.020, 0.80, 0.55) * exp(-off * off / 0.012);
    light += pale * lit.x * 0.62 + tint * lit.y * 0.20 + pale * spray * 0.9;
  }
  light *= start;
  if (scene == DROP) {
    // The drop itself, with the trail it leaves.
    vec2 d = p - dropAt();
    float flying = rising ? soft(0.46, 0.52) : 1.0 - soft(0.13, 0.18);
    float trail = exp(-abs(d.x) / 0.004) * smoothstep(0.0, 0.03, -d.y * (rising ? 1.0 : -1.0)) * exp(-abs(d.y) * 7.0);
    light += pale * flying * (exp(-dot(d, d) / 0.00035) * 1.2 + trail * 0.7 + 0.25 * exp(-length(d) * 16.0));
  }
  vec2 flow = flowAt(p);
  float specks = motes(flow, 0.050, 0.55, 0.50) * 0.8 + motes(flow + 0.37, 0.028, 0.35, 0.45) * 0.6 + motes(flow + 0.71, 0.110, 0.90, 0.30) * 0.7;
  light += pale * specks * wet * (0.35 + 0.65 * exp(-deep * 2.0)) * (1.0 - soft(0.6, scene == DROP ? 0.86 : 1.05)) * 0.95 * (rising ? soft(0.02, 0.2) : 1.0);
  light += pale * beadLight * 0.7;
  light *= 1.0 - soft(0.9, 1.05);

  color.rgb += light;
  color.a = clamp(max(color.a, max(light.r, max(light.g, light.b))), 0.0, 1.0);
  // Dark gradients show steps without a little grain.
  color.rgb += (hash(gl_FragCoord.xy + time) - 0.5) / 255.0 * waterLeft * wet * soft(0.0, 0.1);
  color.rgb = max(color.rgb, 0.0);
}`;
