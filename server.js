const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT || 8000);
const publicDir = __dirname;
const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8"
};

function serveStaticFile(request, response) {
    const requestPath = request.url === "/" ? "/index.html" : request.url;
    const safePath = path.normalize(decodeURIComponent(requestPath)).replace(/^(\.\.[/\\])+/, "");
    const filePath = path.join(publicDir, safePath);

    if (!filePath.startsWith(publicDir)) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            response.writeHead(404);
            response.end("Not found");
            return;
        }

        response.writeHead(200, {
            "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream"
        });
        response.end(content);
    });
}

const server = http.createServer((request, response) => {
    if (request.method !== "GET") {
        response.writeHead(405);
        response.end("Method not allowed");
        return;
    }

    serveStaticFile(request, response);
});

server.listen(PORT, () => {
    console.log(`IntelliTranslate running at http://127.0.0.1:${PORT}`);
});
