// A tiny local "GitHub" for the sync lesson: bare repos served over HTTPS (git smart-HTTP via
// `git http-backend` as CGI) on localhost, with a throwaway self-signed certificate.
// GitScribe's Settings only accept https:// addresses, so plain http won't do.
// The Electron app trusts the certificate through NODE_EXTRA_CA_CERTS (set by the lesson).
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

/** Start the server. Returns { url(repoName), port, cert, close() }. */
export async function startGitServer(baseDir) {
  const repos = path.join(baseDir, 'remote');
  fs.mkdirSync(repos, { recursive: true });
  const key = path.join(baseDir, 'srv-key.pem');
  const cert = path.join(baseDir, 'srv-cert.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost',
    '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  const backend = path.join(execFileSync('git', ['--exec-path']).toString().trim(), 'git-http-backend');

  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const u = new URL(req.url, 'https://localhost');
    const env = {
      ...process.env,
      GIT_PROJECT_ROOT: repos,
      GIT_HTTP_EXPORT_ALL: '1',
      REMOTE_USER: 'writer', // enables receive-pack (push)
      REMOTE_ADDR: '127.0.0.1',
      PATH_INFO: decodeURIComponent(u.pathname),
      QUERY_STRING: u.search.slice(1),
      REQUEST_METHOD: req.method,
      CONTENT_TYPE: req.headers['content-type'] || '',
      GATEWAY_INTERFACE: 'CGI/1.1',
      SERVER_PROTOCOL: 'HTTP/1.1',
    };
    if (req.headers['content-length']) env.CONTENT_LENGTH = req.headers['content-length'];
    if (req.headers['content-encoding']) env.HTTP_CONTENT_ENCODING = req.headers['content-encoding'];
    const cgi = spawn(backend, [], { env });
    req.pipe(cgi.stdin);
    let head = Buffer.alloc(0);
    let headersDone = false;
    cgi.stdout.on('data', (chunk) => {
      if (headersDone) return void res.write(chunk);
      head = Buffer.concat([head, chunk]);
      let idx = head.indexOf('\r\n\r\n');
      let sepLen = 4;
      if (idx < 0) { idx = head.indexOf('\n\n'); sepLen = 2; }
      if (idx < 0) return;
      headersDone = true;
      let status = 200;
      for (const line of head.slice(0, idx).toString().split(/\r?\n/)) {
        const m = /^([^:]+):\s*(.*)$/.exec(line);
        if (!m) continue;
        if (m[1].toLowerCase() === 'status') status = parseInt(m[2], 10);
        else res.setHeader(m[1], m[2]);
      }
      res.writeHead(status);
      res.write(head.slice(idx + sepLen));
    });
    cgi.stdout.on('end', () => res.end());
    cgi.stderr.on('data', (d) => process.env.GS_GIT_SERVER_DEBUG && process.stderr.write(d));
    cgi.on('error', () => { if (!res.headersSent) res.writeHead(500); res.end(); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  server.unref();
  const port = server.address().port;
  return {
    port,
    cert,
    repos,
    /** Create an empty bare repo and return its https address. */
    createRepo(name) {
      const dir = path.join(repos, name);
      execFileSync('git', ['init', '--bare', '-q', '-b', 'main', dir]);
      execFileSync('git', ['config', 'http.receivepack', 'true'], { cwd: dir });
      return `https://127.0.0.1:${port}/${name}`;
    },
    repoDir: (name) => path.join(repos, name),
    /** Stop accepting connections (the app sees ECONNREFUSED, i.e. "offline"); resume() restarts on the same port. */
    pause: () => new Promise((r) => { server.close(() => r()); server.closeAllConnections(); }),
    resume: () => new Promise((r) => server.listen(port, '127.0.0.1', r)),
    close: () => new Promise((r) => { if (!server.listening) return r(); server.close(() => r()); server.closeAllConnections(); }),
  };
}
