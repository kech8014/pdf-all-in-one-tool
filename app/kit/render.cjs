const { chromium } = (() => { try { return require("/opt/node22/lib/node_modules/playwright"); } catch { return require("playwright"); } })();
const http = require("http"), fs = require("fs"), path = require("path");
const FPS = +(process.env.FPS || 30), DIR = process.cwd();
const TYPES = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".svg": "image/svg+xml", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".wasm": "application/wasm", ".gltf": "model/gltf+json", ".glb": "model/gltf-binary", ".bin": "application/octet-stream", ".gz": "application/gzip" };
(async () => {
  const [, , a = "0", b = "", outDir = path.join(DIR, "frames")] = process.argv;
  fs.mkdirSync(outDir, { recursive: true });
  const srv = http.createServer((q, res) => { const f = path.join(DIR, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(d); }); }).listen(0);
  const port = srv.address().port;
  const browser = process.env.GPU
    ? await chromium.launch({ channel: process.env.CHANNEL || "chrome", args: ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=" + (process.env.ANGLE || "d3d11")] })
    : await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const LAND = process.env.AR === "land"; const page = await browser.newPage({ viewport: LAND ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 } });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  page.on("console", (m) => (["error","warning"].includes(m.type()) || process.env.LOG) && console.log("console", m.text()));
  await page.goto(`http://localhost:${port}/${process.env.PAGE || "index.html"}?rs=${process.env.RS || 0.8}&fps=${FPS}${process.env.AR === "land" ? "&ar=land" : ""}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  if (process.env.DBG) await page.evaluate((c) => { window.DBG = c; }, process.env.DBG.split(";;"));
  console.log("webgl", await page.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); const x = g && g.getExtension("WEBGL_debug_renderer_info"); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : "unknown"; }));
  const dur = await page.evaluate(() => window.DURATION);
  const frames = a === "still" ? b.split(",").map((s) => Math.round(+s * FPS)) : Array.from({ length: Math.min(Math.round(dur * FPS), +b || Infinity) - +a }, (_, i) => +a + i);
  const t0 = Date.now();
  for (const f of frames.filter((f) => !fs.existsSync(path.join(outDir, `${String(f).padStart(5, "0")}.png`)))) {
    await page.evaluate((t) => window.render(t), f / FPS);
    await page.screenshot({ timeout: 0, path: path.join(outDir, `${String(f).padStart(5, "0")}.png`) });
  }
  console.log("frames", frames.length, "in", ((Date.now() - t0) / 1000).toFixed(0), "s");
  await browser.close(); srv.close();
})();
