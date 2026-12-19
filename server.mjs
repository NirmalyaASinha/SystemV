import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename));
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 3040);

const BACKEND_HOST = process.env.BACKEND_HOST || "127.0.0.1";
const BACKEND_PORT = Number(process.env.BACKEND_PORT || 4100);

const BLOCKED_FILES = new Set([
  "SystemV_starter.zip",
  "SystemV_backend_admin.zip",
  "SystemV_course_content.zip",
  "server.mjs",
  "ecosystem.config.cjs",
  "caddy-systemv.conf",
  "caddy-systemv-domain.conf",
]);

const BLOCKED_DIRS = new Set(["backend", "content", "logs", "secrets"]);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".sv": "text/plain; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
  ".tsx": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const COMPRESSIBLE_EXTS = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".svg",
  ".sv",
  ".ts",
  ".tsx",
  ".md",
]);

function setBaseHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
}

function sendJson(req, res, statusCode, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  setBaseHeaders(res);
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Length", body.length);
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendText(req, res, statusCode, message) {
  const body = Buffer.from(message, "utf8");
  setBaseHeaders(res);
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Length", body.length);
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function serveFile(req, res, filePath, options = {}) {
  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      sendText(req, res, 404, "Not Found\n");
      return;
    }

    const ext = options.forceExt || path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const cacheControl = options.cacheControl || "no-cache";
    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    const shouldGzip =
      COMPRESSIBLE_EXTS.has(ext) &&
      acceptEncoding.includes("gzip") &&
      stats.size > 0;

    setBaseHeaders(res);
    res.statusCode = 200;
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", cacheControl);

    if (options.downloadName) {
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${options.downloadName.replace(/["\\\r\n]/g, "")}"`
      );
    }

    if (shouldGzip) {
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      const readStream = fs.createReadStream(filePath);
      const gzip = zlib.createGzip();
      readStream.on("error", () => {
        if (!res.headersSent) sendText(req, res, 500, "Internal Server Error\n");
        else res.destroy();
      });
      readStream.pipe(gzip).pipe(res);
      return;
    }

    res.setHeader("Content-Length", stats.size);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    const readStream = fs.createReadStream(filePath);
    readStream.on("error", () => {
      if (!res.headersSent) sendText(req, res, 500, "Internal Server Error\n");
      else res.destroy();
    });
    readStream.pipe(res);
  });
}

function proxyToBackend(req, res) {
  const headers = { ...req.headers, host: `${BACKEND_HOST}:${BACKEND_PORT}` };
  const proxyReq = http.request(
    {
      hostname: BACKEND_HOST,
      port: BACKEND_PORT,
      path: req.url,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );
  proxyReq.on("error", () => {
    if (!res.headersSent) {
      sendJson(req, res, 502, { error: "SystemV backend API unavailable" });
    } else {
      res.destroy();
    }
  });
  req.pipe(proxyReq);
}

const server = http.createServer((req, res) => {
  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  } catch {
    sendText(req, res, 400, "Bad Request\n");
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    sendText(req, res, 400, "Bad Request\n");
    return;
  }

  if (pathname.includes("\0")) {
    sendText(req, res, 400, "Bad Request\n");
    return;
  }

  // Proxy SystemV Backend API & Admin Console to 127.0.0.1:4100
  if (
    pathname.startsWith("/api/v1/") ||
    pathname === "/api/v1" ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  ) {
    proxyToBackend(req, res);
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    sendText(req, res, 405, "Method Not Allowed\n");
    return;
  }

  if (pathname === "/api/health") {
    sendJson(req, res, 200, {
      status: "ok",
      service: "systemv",
      port: PORT,
      linter: "client-side",
      uptime: Math.floor(process.uptime()),
    });
    return;
  }

  if (pathname === "/favicon.ico" || pathname === "/favicon.svg") {
    serveFile(req, res, path.join(ROOT_DIR, "favicon.svg"), {
      forceExt: ".svg",
      cacheControl: "public, max-age=86400",
    });
    return;
  }

  if (
    pathname === "/" ||
    pathname === "/index.html" ||
    pathname === "/login" ||
    pathname === "/signup"
  ) {
    serveFile(req, res, path.join(ROOT_DIR, "index.html"), {
      forceExt: ".html",
      cacheControl: "no-cache",
    });
    return;
  }

  // Block dotfiles anywhere in path
  const segments = pathname.split("/").filter(Boolean);
  if (segments.some((seg) => seg.startsWith("."))) {
    sendText(req, res, 403, "Forbidden\n");
    return;
  }

  const normalizedRel = path.normalize(pathname).replace(/^[/\\]+/, "");
  const resolvedPath = path.resolve(ROOT_DIR, normalizedRel);

  // Strict root containment check
  if (
    resolvedPath !== ROOT_DIR &&
    !resolvedPath.startsWith(ROOT_DIR + path.sep)
  ) {
    sendText(req, res, 403, "Forbidden\n");
    return;
  }

  const topRel = path.relative(ROOT_DIR, resolvedPath);
  const topSeg = topRel.split(path.sep)[0];
  if (
    BLOCKED_FILES.has(topRel) ||
    BLOCKED_DIRS.has(topSeg) ||
    path.basename(resolvedPath).toLowerCase().endsWith(".env")
  ) {
    sendText(req, res, 403, "Forbidden\n");
    return;
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  const isAsset = topRel.startsWith("assets" + path.sep);
  const isLabSv = topRel.startsWith("labs" + path.sep) && ext === ".sv";
  const cacheControl = isAsset ? "public, max-age=86400" : "no-cache";
  const downloadName =
    isLabSv && parsedUrl.searchParams.get("download") === "1"
      ? path.basename(resolvedPath)
      : null;

  serveFile(req, res, resolvedPath, { cacheControl, downloadName });
});

server.listen(PORT, HOST, () => {
  console.log(`SystemV server listening on http://${HOST}:${PORT}`);
});
