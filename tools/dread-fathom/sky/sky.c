// Paints the skies of Dread Fathom: sunlight through air and haze, and thick monsoon cloud lit from inside out.
//   cc -O3 -march=native -ffast-math -fopenmp sky.c -o sky -lm
//   ./sky gold 4096 1024 out.f32      (gold, dusk, storm)
// Out: width x height x 3 floats (red, green, blue), bottom row at the horizon, elevation = asin(v * v),
// azimuth from -180 to 180 degrees with the ride pointing at 0 and + to the left. "storm" adds three more
// floats per pixel: how three separate flashes of lightning light the cloud.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define PI 3.14159265358979f
typedef struct { float x, y, z; } v3;
static inline v3 V(float x, float y, float z) { v3 r = {x, y, z}; return r; }
static inline v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline v3 mul(v3 a, float k) { return V(a.x * k, a.y * k, a.z * k); }
static inline v3 had(v3 a, v3 b) { return V(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float len(v3 a) { return sqrtf(dot(a, a)); }
static inline v3 nrm(v3 a) { return mul(a, 1.f / len(a)); }
static inline v3 vexp(v3 a) { return V(expf(-a.x), expf(-a.y), expf(-a.z)); }
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline v3 mixv(v3 a, v3 b, float t) { return V(mixf(a.x, b.x, t), mixf(a.y, b.y, t), mixf(a.z, b.z, t)); }
static inline float sm(float a, float b, float x) { float t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static inline float remap(float x, float a, float b, float c, float d) { return c + (x - a) / (b - a) * (d - c); }

// ---------------------------------------------------------------- noise, tiling, worked out once
static inline unsigned hash3(int x, int y, int z, unsigned s) { unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u + (unsigned)z * 2147483647u + s * 1274126177u; h = (h ^ (h >> 13)) * 1103515245u; h ^= h >> 16; h *= 2246822519u; return h ^ (h >> 13); }
static inline float h01(int x, int y, int z, unsigned s) { return hash3(x, y, z, s) / 4294967296.f; }
static inline int wrap(int i, int p) { i %= p; return i < 0 ? i + p : i; }
static float gdot(int x, int y, int z, unsigned s, float fx, float fy, float fz) { float a = h01(x, y, z, s) * 2 * PI, c = h01(x, y, z, s + 77) * 2 - 1, r = sqrtf(1 - c * c); return fx * r * cosf(a) + fy * c + fz * r * sinf(a); }
static float perlin(float x, float y, float z, int p, unsigned s) {
  int i = floorf(x), j = floorf(y), k = floorf(z); float f = x - i, g = y - j, h = z - k; float u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), w = h * h * h * (h * (h * 6 - 15) + 10), r[8];
  for (int n = 0; n < 8; n++) { int a = n & 1, b = (n >> 1) & 1, c = n >> 2; r[n] = gdot(wrap(i + a, p), wrap(j + b, p), wrap(k + c, p), s, f - a, g - b, h - c); }
  return mixf(mixf(mixf(r[0], r[1], u), mixf(r[2], r[3], u), v), mixf(mixf(r[4], r[5], u), mixf(r[6], r[7], u), v), w);
}
static float worley(float x, float y, float z, int p, unsigned s) {
  int i = floorf(x), j = floorf(y), k = floorf(z); float best = 9;
  for (int c = -1; c < 2; c++) for (int b = -1; b < 2; b++) for (int a = -1; a < 2; a++) { int X = wrap(i + a, p), Y = wrap(j + b, p), Z = wrap(k + c, p); float dx = i + a + h01(X, Y, Z, s) - x, dy = j + b + h01(X, Y, Z, s + 1) - y, dz = k + c + h01(X, Y, Z, s + 2) - z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
  return 1 - cl(sqrtf(best), 0, 1);
}
#define NB 160
#define ND 96
#define NW 1024
static float *Nb, *Nd, *Nw; // big shapes, small billows, where cloud is
static void noises(void) {
  Nb = malloc(NB * NB * NB * 4); Nd = malloc(ND * ND * ND * 4); Nw = malloc(NW * NW * 4);
#pragma omp parallel for schedule(dynamic)
  for (int k = 0; k < NB; k++) for (int j = 0; j < NB; j++) for (int i = 0; i < NB; i++) {
    float x = (float)i / NB, y = (float)j / NB, z = (float)k / NB, a = 1, p = 0, t = 0; int f = 5;
    for (int o = 0; o < 6; o++) { p += a * perlin(x * f, y * f, z * f, f, 11 + o); t += a; a *= .55f; f *= 2; } p = cl(.5f + p / t * 1.55f, 0, 1);
    float w = .60f * worley(x * 6, y * 6, z * 6, 6, 31) + .27f * worley(x * 13, y * 13, z * 13, 13, 41) + .13f * worley(x * 27, y * 27, z * 27, 27, 51);
    Nb[(k * NB + j) * NB + i] = cl(remap(p, 0, 1, w * .95f, 1), 0, 1);
  }
#pragma omp parallel for schedule(dynamic)
  for (int k = 0; k < ND; k++) for (int j = 0; j < ND; j++) for (int i = 0; i < ND; i++) { float x = (float)i / ND, y = (float)j / ND, z = (float)k / ND; Nd[(k * ND + j) * ND + i] = .60f * worley(x * 7, y * 7, z * 7, 7, 61) + .28f * worley(x * 15, y * 15, z * 15, 15, 71) + .12f * worley(x * 31, y * 31, z * 31, 31, 81); }
#pragma omp parallel for schedule(dynamic)
  for (int j = 0; j < NW; j++) for (int i = 0; i < NW; i++) { float x = (float)i / NW, y = (float)j / NW, a = 1, p = 0, t = 0; int f = 4; for (int o = 0; o < 8; o++) { p += a * perlin(x * f + .37f, y * f + .11f, .5f, f, 211 + o); t += a; a *= .56f; f *= 2; } Nw[j * NW + i] = cl(.5f + p / t * 1.7f, 0, 1); }
}
static inline float tri(const float *T, int n, float x, float y, float z) {
  x = (x - floorf(x)) * n; y = (y - floorf(y)) * n; z = (z - floorf(z)) * n; int i = (int)x, j = (int)y, k = (int)z; float f = x - i, g = y - j, h = z - k; if (i >= n) i = n - 1; if (j >= n) j = n - 1; if (k >= n) k = n - 1; int I = i + 1 == n ? 0 : i + 1, J = j + 1 == n ? 0 : j + 1, K = k + 1 == n ? 0 : k + 1;
#define A(a, b, c) T[((c) * n + (b)) * n + (a)]
  float q = mixf(mixf(A(i, j, k), A(I, j, k), f), mixf(A(i, J, k), A(I, J, k), f), g), r = mixf(mixf(A(i, j, K), A(I, j, K), f), mixf(A(i, J, K), A(I, J, K), f), g); return mixf(q, r, h);
}
static inline float bil(float x, float y) { x = (x - floorf(x)) * NW; y = (y - floorf(y)) * NW; int i = (int)x, j = (int)y; float f = x - i, g = y - j; i &= NW - 1; j &= NW - 1; int I = (i + 1) & (NW - 1), J = (j + 1) & (NW - 1); return mixf(mixf(Nw[j * NW + i], Nw[j * NW + I], f), mixf(Nw[J * NW + i], Nw[J * NW + I], f), g); }

// ---------------------------------------------------------------- air
#define RG 6360.f
#define RT 6460.f
static float hazeK = 1; static v3 sunD; static float sunPow = 20;
static const v3 bR = {5.802e-3f, 13.558e-3f, 33.1e-3f}, aO = {.650e-3f, 1.881e-3f, .085e-3f};
static inline void air(float h, v3 *R, float *Ms, v3 *ext) { float dr = expf(-h / 8.f), dm = (expf(-h / 1.2f) + .12f * expf(-h / 5.f)) * hazeK, oz = fmaxf(0, 1 - fabsf(h - 25) / 15); *R = mul(bR, dr); *Ms = 3.996e-3f * dm; float me = 4.44e-3f * dm; *ext = V(R->x + me + aO.x * oz, R->y + me + aO.y * oz, R->z + me + aO.z * oz); }
static inline float hit(v3 p, v3 d, float r) { float b = dot(p, d), c = dot(p, p) - r * r, D = b * b - c; return D < 0 ? -1 : -b + sqrtf(D); } // far side
static inline float hitN(v3 p, v3 d, float r) { float b = dot(p, d), c = dot(p, p) - r * r, D = b * b - c; return D < 0 ? -1 : -b - sqrtf(D); }
#define TH 64
#define TM 512
static v3 Tl[TH][TM], Ml[32][64];
static v3 transSlow(float h, float mu) { v3 p = V(0, RG + h, 0), d = V(sqrtf(fmaxf(0, 1 - mu * mu)), mu, 0); float g = hitN(p, d, RG); if (g > 0 && mu < 0) { float dip = g; (void)dip; return V(0, 0, 0); } float T = hit(p, d, RT); v3 o = V(0, 0, 0); int n = 300; for (int i = 0; i < n; i++) { float u = (i + .5f) / n, t = T * u * u, dt = T * 2 * u / n; v3 R, e; float M; air(fmaxf(0, len(add(p, mul(d, t))) - RG), &R, &M, &e); o = add(o, mul(e, dt)); } return vexp(o); }
static inline v3 trans(float h, float mu) { // height and cosine toward the light; fine near the horizon
  float a = sqrtf(cl(h / 100.f, 0, 1)) * (TH - 1), m = (mu + .25f) / 1.25f; m = cl(m < 0 ? 0 : sqrtf(m), 0, 1) * (TM - 1); int i = (int)a, j = (int)m; if (i > TH - 2) i = TH - 2; if (j > TM - 2) j = TM - 2; float f = a - i, g = m - j; return mixv(mixv(Tl[i][j], Tl[i][j + 1], g), mixv(Tl[i + 1][j], Tl[i + 1][j + 1], g), f); }
static inline v3 ms(float h, float mu) { float a = sqrtf(cl(h / 100.f, 0, 1)) * 31, m = cl(mu * .5f + .5f, 0, 1) * 63; int i = (int)a, j = (int)m; if (i > 30) i = 30; if (j > 62) j = 62; float f = a - i, g = m - j; return mixv(mixv(Ml[i][j], Ml[i][j + 1], g), mixv(Ml[i + 1][j], Ml[i + 1][j + 1], g), f); }
static void airTables(void) {
#pragma omp parallel for schedule(dynamic)
  for (int i = 0; i < TH; i++) for (int j = 0; j < TM; j++) { float a = (float)i / (TH - 1), m = (float)j / (TM - 1); Tl[i][j] = transSlow(a * a * 100 + .002f, m * m * 1.25f - .25f); }
#pragma omp parallel for schedule(dynamic)
  for (int i = 0; i < 32; i++) for (int j = 0; j < 64; j++) { // light that has bounced about in the air many times
    float a = i / 31.f, h = a * a * 100 + .01f, mu = j / 63.f * 2 - 1; v3 s = V(sqrtf(1 - mu * mu), mu, 0), p = V(0, RG + h, 0), L2 = V(0, 0, 0), F = V(0, 0, 0); int N = 8;
    for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { float c = 1 - 2 * (y + .5f) / N, r = sqrtf(1 - c * c), w = 2 * PI * (x + .5f) / N; v3 d = V(r * cosf(w), c, r * sinf(w)); float g = hitN(p, d, RG), T = g > 0 ? g : hit(p, d, RT), q = 0; v3 o = V(0, 0, 0); int n = 24; for (int k = 0; k < n; k++) { float dt = T / n; v3 P = add(p, mul(d, (k + .5f) * dt)), R, e; float M, H = len(P) - RG; air(fmaxf(0, H), &R, &M, &e); v3 at = vexp(add(o, mul(e, dt * .5f))); o = add(o, mul(e, dt)); v3 sc = V(R.x + M, R.y + M, R.z + M); L2 = add(L2, mul(had(had(at, sc), trans(fmaxf(0, H), dot(P, s) / len(P))), dt / (4 * PI))); F = add(F, mul(had(at, sc), dt)); } if (g > 0) { v3 P = add(p, mul(d, T)); float ms_ = dot(P, s) / len(P); if (ms_ > 0) L2 = add(L2, mul(had(vexp(o), trans(0, ms_)), ms_ * .08f / PI)); } (void)q; }
    float n = N * N; L2 = mul(L2, 1 / n); F = mul(F, 1 / n); Ml[i][j] = V(L2.x / (1 - F.x), L2.y / (1 - F.y), L2.z / (1 - F.z)); }
}
static inline float hg(float c, float g) { float d = 1 + g * g - 2 * g * c; return (1 - g * g) / (4 * PI * d * sqrtf(d)); }

// ---------------------------------------------------------------- cloud. Kilometres; x to the left, z along the ride, y up from the river
typedef struct { float x, z, r, top, lean, seed; } tower;
static struct { float cover, base, thick, sig; int nt; tower t[24]; float gapAz, gap0, gap1, gapK, cirrus, cirH, rain, scud; float up, upK, side, dir; } C;
static inline float height(v3 p) { return len(V(p.x, p.y + RG, p.z)) - RG; }
static float cover(float x, float z) {
  float d = sqrtf(x * x + z * z), a = atan2f(x, z) - C.gapAz; while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI;
  float w = bil(x / 61 + .13f, z / 61 + .71f) * .72f + bil(x / 17.3f + .4f, z / 17.3f + .2f) * .34f, gap = sm(C.gap0, C.gap1, d) * (.30f + .70f * expf(-a * a / .75f)) * C.gapK; // the deck breaks up out to sea
  return cl(w * 1.0f + C.cover - .5f - gap, 0, 1);
}
static float dens(v3 p, int fine) {
  float h = height(p), out = 0; if (h < .02f || h > 14.5f) return 0;
  if (h < C.base + C.thick * 1.7f) { // the low deck
    float c = cover(p.x, p.z); if (c > .02f) {
      float und = bil(p.x / 9.1f + .7f, p.z / 9.1f + .3f), b = C.base * (1 - .30f * (und - .5f)), top = C.thick * (.35f + 1.05f * c), q = (h - b) / top;
      if (q > -.35f && q < 1) { float s = tri(Nb, NB, p.x / 7.9f, h / 5.6f, p.z / 7.9f), g = sm(-.02f, .10f, q) * (1 - sm(.45f, 1, q)); float e = cl(remap(s, 1 - c * g, 1, 0, 1), 0, 1) * c;
        if (q < .12f) { float f = tri(Nb, NB, p.x / 3.1f + .3f, h / 1.7f, p.z / 3.1f + .6f); e = fmaxf(e, C.scud * cl(f - .70f, 0, 1) * 1.6f * sm(-.35f, -.12f, q) * (1 - sm(.0f, .12f, q)) * sm(.35f, .6f, c)); } // torn rags under it
        if (e > 0) { if (fine) { float w = tri(Nd, ND, p.x / 1.35f, h / 1.15f, p.z / 1.35f), k = mixf(1 - w, w, sm(.10f, .35f, q)); e = cl(remap(e, k * .34f, 1, 0, 1), 0, 1); } else e = cl(e - .12f, 0, 1); out += e * C.sig; } }
      if (C.rain > 0 && h < b + .1f && c > .55f) { float r = sm(.56f, .78f, bil(p.x / 23 + .9f, p.z / 23 + .05f)) * sm(.55f, .8f, c); if (r > 0) { float k = bil(p.x / 5.3f + h * .035f, p.z / 5.3f + h * .02f); out += C.rain * r * (.4f + 1.2f * k) * (.55f + .45f * sm(0, b, h)); } } } }
  for (int i = 0; i < C.nt; i++) { const tower *t = &C.t[i]; // towers: heaps on heaps, with a flat anvil when they reach the roof of the weather
    float X = p.x - t->x - t->lean * h * .22f, Z = p.z - t->z - t->lean * h * .1f, d2 = X * X + Z * Z, R = t->r; if (d2 > R * R * 9 || h > t->top * 1.06f || h < .5f) continue;
    float q = h / t->top, d = sqrtf(d2), col = R * (.62f + .30f * sinf(q * 7 + t->seed) * (1 - q) + .18f * sm(.0f, .25f, .25f - q)), anv = t->top > 8.5f ? R * 2.1f * sm(.80f, .93f, q) * (1 - sm(.965f, 1.05f, q)) : 0, rad = fmaxf(col * (1 - (t->top > 8.5f ? 0 : 1) * sm(.55f, 1.02f, q)), anv); if (rad < .05f) continue;
    float s = tri(Nb, NB, p.x / 5.2f + t->seed, h / 5.2f, p.z / 5.2f), k = 1 - d / rad + (s - .55f) * 1.55f * mixf(1, .55f, sm(.78f, .95f, q)) ; k *= sm(.5f, 1.1f, h); if (k <= 0) continue; float e = cl(k * 1.8f, 0, 1);
    if (fine) { float w = tri(Nd, ND, p.x / 1.9f, h / 1.9f, p.z / 1.9f); e = cl(remap(e, (1 - w) * .46f * (1 - .3f * e), 1, 0, 1), 0, 1); } else e = cl(e - .16f, 0, 1); out = fmaxf(out, e * C.sig * mixf(1.2f, .5f, sm(.8f, .95f, q))); }
  return out;
}
static float sunTau(v3 p, v3 s, int n, float s0, float g) { float t = 0, tau = 0, ds = s0; for (int i = 0; i < n; i++) { tau += dens(add(p, mul(s, t + ds * .5f)), i < 4) * ds; t += ds; ds *= g; if (tau > 60) break; } return tau; }
static float cirrus(v3 d, float *T) { // a thin high sheet, combed by the wind
  float t = hit(V(0, RG + .003f, 0), d, RG + C.cirH); *T = t; float x = d.x * t, z = d.z * t, a = x * .86f + z * .5f, b = -x * .5f + z * .86f; float w = bil(a / 160 + .2f, b / 46 + .8f), f = bil(a / 71 + w * .25f, b / 12 + .1f), f2 = bil(a / 19 + w * .3f + .5f, b / 4.1f + f * .3f), o = sm(.40f, .86f, w * .62f + f * .42f) * (.30f + .75f * f2); return o * C.cirrus; }

int main(int argc, char **argv) {
  const char *kind = argc > 1 ? argv[1] : "gold"; int W = argc > 2 ? atoi(argv[2]) : 1024, H = argc > 3 ? atoi(argv[3]) : 256; const char *out = argc > 4 ? argv[4] : "sky.f32"; int SPP = argc > 5 ? atoi(argv[5]) : 1; int storm = !strcmp(kind, "storm"), dusk = !strcmp(kind, "dusk"), CH = storm ? 6 : 3;
  float az, el; memset(&C, 0, sizeof C);
  if (!strcmp(kind, "gold")) { az = .50f; el = 6.4f * PI / 180; hazeK = 2.2f; C.cover = .74f; C.base = 1.05f; C.thick = 2.3f; C.sig = 30; C.gapAz = .46f; C.gap0 = 3.2f; C.gap1 = 10.5f; C.gapK = .82f; C.up = 1.05f; C.upK = .22f; C.side = .14f; C.dir = .72f; C.cirrus = .55f; C.cirH = 9; C.rain = .14f; C.scud = 1;
    tower T[] = {{-21, 25, 4.6f, 10.8f, .5f, 1.3f}, {-34, 30, 5.4f, 12.2f, .3f, 4.1f}, {-9, 44, 4.2f, 8.2f, .4f, 2.2f}, {-15, 38, 3.0f, 5.6f, .3f, 7.7f}, {36, 42, 5.0f, 9.6f, -.3f, 5.5f}, {5, 60, 3.6f, 4.9f, .2f, 3.6f}, {-44, 6, 5.5f, 11.5f, .4f, 6.1f}, {40, 8, 4.8f, 9.8f, .2f, 8.8f}, {-28, -30, 6, 12, .3f, 9.4f}, {24, -34, 5.4f, 11, .3f, 2.9f}}; C.nt = sizeof T / sizeof *T; memcpy(C.t, T, sizeof T); }
  else if (dusk) { az = .46f; el = -.55f * PI / 180; hazeK = 2.8f; C.cover = .63f; C.base = 1.05f; C.thick = 2.0f; C.sig = 28; C.gapAz = .42f; C.gap0 = 5; C.gap1 = 16; C.gapK = .60f; C.up = 1.25f; C.upK = .12f; C.side = .20f; C.dir = .50f; C.cirrus = .75f; C.cirH = 9.5f; C.rain = .18f; C.scud = 1;
    tower T[] = {{-19, 27, 4.8f, 11.2f, .5f, 1.9f}, {-31, 33, 5.6f, 12.4f, .3f, 4.6f}, {-7, 46, 4.4f, 8.0f, .4f, 2.7f}, {31, 45, 5.2f, 10.4f, -.3f, 5.1f}, {2, 66, 4.6f, 4.6f, .2f, 3.1f}, {-43, 9, 5.6f, 11.6f, .4f, 6.6f}, {39, 11, 5, 10.2f, .2f, 8.2f}, {-26, -31, 6, 12, .3f, 9.9f}, {25, -33, 5.4f, 11, .3f, 2.4f}}; C.nt = sizeof T / sizeof *T; memcpy(C.t, T, sizeof T); }
  else { az = .36f; el = 24 * PI / 180; hazeK = 3.2f; C.cover = .74f; C.base = .80f; C.thick = 2.3f; C.sig = 24; C.gapAz = .36f; C.gap0 = 1.0f; C.gap1 = 9; C.gapK = .24f; C.up = .42f; C.upK = .16f; C.side = .16f; C.dir = 1; C.cirrus = .4f; C.cirH = 9; C.rain = .30f; C.scud = 1.4f; 
    tower T[] = {{-16, 24, 5.2f, 12, .5f, 1.1f}, {-30, 27, 5.6f, 12.4f, .3f, 4.9f}, {25, 34, 5.4f, 11.4f, -.3f, 5.9f}, {3, 40, 5, 10.8f, .2f, 3.9f}, {-41, 4, 5.6f, 11.6f, .4f, 6.2f}, {37, 6, 5, 10.8f, .2f, 8.6f}}; C.nt = sizeof T / sizeof *T; memcpy(C.t, T, sizeof T); }
  sunD = V(sinf(az) * cosf(el), sinf(el), cosf(az) * cosf(el)); noises(); airTables();
  // what the whole sky, and the river under it, send up and down onto the cloud
  v3 eye = V(0, RG + .003f, 0), upL = ms(1.0f, sunD.y); v3 sunT = trans(.003f, sunD.y); v3 amb = mul(upL, 1); { v3 a = V(0, 0, 0); int n = 0; for (float e = .1f; e < 1.5f; e += .2f) for (float w = 0; w < 6.2f; w += .5f) { v3 d = V(sinf(w) * cosf(e), sinf(e), cosf(w) * cosf(e)), L = V(0, 0, 0), o = V(0, 0, 0); float T = hit(add(eye, V(0, 3, 0)), d, RT), mu = dot(d, sunD); for (int i = 0; i < 24; i++) { float u = (i + .5f) / 24, t = T * u * u, dt = T * 2 * u / 24; v3 P = add(add(eye, V(0, 3, 0)), mul(d, t)), R, x; float M, h = fmaxf(0, len(P) - RG); air(h, &R, &M, &x); v3 s = trans(h, dot(P, sunD) / len(P)), q = add(had(add(mul(R, .0597f * (1 + mu * mu)), V(M * hg(mu, .76f), M * hg(mu, .76f), M * hg(mu, .76f))), s), had(V(R.x + M, R.y + M, R.z + M), ms(h, dot(P, sunD) / len(P)))); L = add(L, mul(had(vexp(o), q), dt)); o = add(o, mul(x, dt)); } a = add(a, L); n++; } amb = mul(a, 1.f / n); }
  float *im = calloc((size_t)W * H * CH, 4); v3 flashP[3]; { float fa[3] = {-.55f, .30f, -1.75f}, fd[3] = {9.5f, 15, 7}, fh[3] = {2.0f, 2.6f, 1.7f}; for (int i = 0; i < 3; i++) flashP[i] = V(sinf(fa[i]) * fd[i], fh[i], cosf(fa[i]) * fd[i]); }
  float sunE = storm ? .30f : 1; // the storm sky is lit by a moon behind the cloud
#pragma omp parallel for schedule(dynamic, 2)
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) for (int sub = 0; sub < SPP; sub++) {
    float rx = h01(x, y, sub, 91), ry = h01(x, y, sub, 92); float v = (y + (sub + ry) / SPP) / H, sy = v * v, w = ((x + rx) / W - .5f) * 2 * PI, c = sqrtf(fmaxf(0, 1 - sy * sy)); v3 d = V(sinf(w) * c, sy, cosf(w) * c), L = V(0, 0, 0), fl = V(0, 0, 0); float mu = dot(d, sunD); float jit = h01(x, y, sub, 93);
    // the air along this line, with the shade the deck throws through it
    enum { NA = 56 }; float at[NA + 1]; v3 aL[NA + 1], aT[NA + 1]; float Tm = hit(eye, d, RT); aL[0] = V(0, 0, 0); aT[0] = V(1, 1, 1); at[0] = 0; v3 o = V(0, 0, 0); float pr = .0597f * (1 + mu * mu), pm = .93f * hg(mu, .77f) + .07f * hg(mu, -.2f);
    for (int i = 0; i < NA; i++) { float u0 = (float)i / NA, u1 = (i + 1.f) / NA; float t0 = Tm * u0 * u0 * u0, t1 = Tm * u1 * u1 * u1, dt = t1 - t0, t = t0 + dt * (.2f + .6f * jit); v3 P = add(eye, mul(d, t)), R, e; float M, h = fmaxf(0, len(P) - RG); air(h, &R, &M, &e); float ms_ = dot(P, sunD) / len(P), sh = 1; if (h < 3 && t < 120) { v3 q = V(P.x, P.y - RG, P.z); float tau = sunTau(add(q, mul(sunD, .3f)), sunD, 7, .5f, 1.75f); sh = expf(-tau * .35f) * .85f + .15f * expf(-tau * .03f); }
      v3 s = mul(trans(h, ms_), sh), m = mul(ms(h, ms_), .45f + .55f * sh), q = add(had(add(mul(R, pr), V(M * pm, M * pm, M * pm)), s), had(V(R.x + M, R.y + M, R.z + M), m)); v3 stp = mul(e, dt), tr = vexp(stp), in = V(q.x * (1 - tr.x) / e.x, q.y * (1 - tr.y) / e.y, q.z * (1 - tr.z) / e.z); aL[i + 1] = add(aL[i], had(aT[i], in)); aT[i + 1] = had(aT[i], tr); at[i + 1] = t1; }
    // the cloud
    float tc = 1, t = 0, tEnd = fminf(170, hit(eye, d, RG + 14.5f)), cT; int k = 0; v3 last = V(0, 0, 0); float cir = cirrus(d, &cT); { float t0 = hit(eye, d, RG + .25f); t = t0; }
    float ph[6]; { float g = 1; for (int i = 0; i < 6; i++) { ph[i] = .74f * hg(mu, .80f * g) + .26f * hg(mu, -.28f * g); g *= .58f; } }
#define AIR(tt, Lo, To) { while (k < NA - 1 && at[k + 1] < (tt)) k++; float f = cl(((tt) - at[k]) / (at[k + 1] - at[k]), 0, 1); Lo = mixv(aL[k], aL[k + 1], f); To = mixv(aT[k], aT[k + 1], f); }
    float base = .034f + .008f * jit; t += base * jit; int miss = 0;
    while (t < tEnd && tc > .004f) {
      float ds = base + .0072f * t; v3 p = mul(d, t); p.y += .003f; float D = dens(p, 1);
      if (D <= .001f) { miss++; t += ds * (miss > 6 ? 2.0f : 1); continue; } if (miss > 6) { t -= ds * 1.3f; miss = 0; if (t < 0) t = 0; p = mul(d, t); p.y += .003f; D = dens(p, 1); if (D <= .001f) { t += ds; continue; } } miss = 0;
      v3 Lo, To; AIR(t, Lo, To); L = add(L, mul(add(Lo, mul(last, -1)), tc)); last = Lo;
      float h = height(p), tau = sunTau(p, sunD, 10, .06f, 1.62f), tu = 0, tn = 0, du = .12f; for (int i = 0; i < 4; i++) { tu += dens(add(p, V(0, du * 1.2f, 0)), 0) * du; du *= 2.2f; } for (int i = 1; i < 4; i++) tn += dens(add(p, V(0, -.16f * i, 0)), 0) * .16f;
      v3 P = V(p.x, p.y + RG, p.z); v3 s = mul(trans(h, dot(P, sunD) / len(P)), sunE); float a = 1, b = 1, dir = 0; for (int i = 0; i < 6; i++) { dir += a * expf(-tau * b) * ph[i]; a *= .62f; b *= .36f; }
      v3 side = mul(ms(h, dot(P, sunD) / len(P)), sunE); v3 S = add(mul(s, dir * C.dir), add(mul(amb, sunE * (C.up * expf(-tu * C.upK) + .045f)), mul(add(mul(side, .9f), mul(amb, sunE * .5f)), C.side * expf(-tn * .20f))));
      float tr = expf(-D * ds), w0 = tc * (1 - tr); L = add(L, mul(had(To, S), w0));
      if (storm) { float f[3]; for (int i = 0; i < 3; i++) { v3 q = add(flashP[i], mul(p, -1)); float r = len(q), ta = 0; v3 n = mul(q, 1 / r); for (int j = 0; j < 6; j++) ta += dens(add(p, mul(n, r * (j + .5f) / 6)), 0) * r / 6; f[i] = (.55f * expf(-ta * .055f) + .45f * expf(-ta * .012f)) / (r * r + .5f); } fl = add(fl, mul(V(f[0], f[1], f[2]), w0 * To.y)); }
      tc *= tr; t += ds; }
    { // what is left: the high sheet, then clear air to space
      v3 Lo, To; if (cir > .001f && tc > .004f && cT > t * .0f) { AIR(cT, Lo, To); L = add(L, mul(add(Lo, mul(last, -1)), tc)); last = Lo; v3 P = add(eye, mul(d, cT)); v3 s = mul(trans(C.cirH, dot(P, sunD) / len(P)), sunE); float a = 1 - expf(-cir * .55f / (d.y + .16f)); v3 S = add(mul(s, .55f * hg(mu, .72f) + .30f * hg(mu, .1f)), mul(amb, sunE * .75f)); L = add(L, mul(had(To, S), tc * a)); tc *= 1 - a * .8f; }
      L = add(L, mul(add(aL[NA], mul(last, -1)), tc)); }
    if (storm) for (int i = 0; i < 1; i++) { float glow = .5f * tc; (void)glow; }
    float *q = im + (size_t)(y * W + x) * CH; float ws = 1.f / SPP; q[0] += L.x * sunPow * ws; q[1] += L.y * sunPow * ws; q[2] += L.z * sunPow * ws; if (storm) { q[3] += fl.x * ws; q[4] += fl.y * ws; q[5] += fl.z * ws; }
  }
  { float ta = 0, t = 0; while (t < 150) { float ds = .03f + .004f * t; v3 p = mul(sunD, t); p.y += .003f; ta += dens(p, 1) * ds; t += ds; } printf("disc %.3f  ", expf(-ta)); }
  FILE *f = fopen(out, "wb"); fwrite(im, 4, (size_t)W * H * CH, f); fclose(f); printf("%s sun %.3f %.3f %.3f  light %.4f %.4f %.4f  above %.4f %.4f %.4f\n", kind, sunD.x, sunD.y, sunD.z, sunT.x * sunPow, sunT.y * sunPow, sunT.z * sunPow, amb.x * sunPow, amb.y * sunPow, amb.z * sunPow); return 0;
}
