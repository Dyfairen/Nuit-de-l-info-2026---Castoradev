#define _POSIX_C_SOURCE 200809L

#include <arpa/inet.h>
#include <ctype.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <pthread.h>
#include <signal.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/time.h>
#ifdef __linux__
#include <sys/sendfile.h>
#endif
#include <unistd.h>
#include <zlib.h>

#define IO_BUF_SIZE 16384
#define REQ_BUF_SIZE 8192
#define PATH_BUF_SIZE 1024

static const char *g_www_root = "/www";

static const char *SECURITY_HEADERS =
    "X-Content-Type-Options: nosniff\r\n"
    "X-Frame-Options: DENY\r\n"
    "Referrer-Policy: strict-origin-when-cross-origin\r\n"
    "Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()\r\n"
    "Strict-Transport-Security: max-age=31536000; includeSubDomains\r\n"
    "Cross-Origin-Opener-Policy: same-origin-allow-popups\r\n"
    "Content-Security-Policy: default-src 'self'; "
    "script-src 'self' https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: https://*.googleusercontent.com https://www.gstatic.com https://*.wikimedia.org; "
    "font-src 'self'; "
    "connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com "
    "https://securetoken.googleapis.com https://firebaseinstallations.googleapis.com "
    "https://content-firebaseappcheck.googleapis.com https://www.google.com; "
    "frame-src https://*.firebaseapp.com https://*.web.app https://www.google.com https://recaptcha.google.com; "
    "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\r\n";

static volatile sig_atomic_t g_running = 1;

static void handle_signal(int sig) {
  (void)sig;
  g_running = 0;
}

static bool write_all(int fd, const void *buf, size_t len) {
  const char *p = (const char *)buf;
  size_t off = 0;
  while (off < len) {
    ssize_t n = write(fd, p + off, len - off);
    if (n < 0) {
      if (errno == EINTR) continue;
      return false;
    }
    off += (size_t)n;
  }
  return true;
}

static bool mem_casestr(const char *haystack, size_t hlen, const char *needle) {
  size_t nlen = strlen(needle);
  if (nlen == 0) return true;
  if (hlen < nlen) return false;
  for (size_t pos = 0; pos <= hlen - nlen; pos++) {
    size_t i = 0;
    while (i < nlen && tolower((unsigned char)haystack[pos + i]) == tolower((unsigned char)needle[i])) {
      i++;
    }
    if (i == nlen) return true;
  }
  return false;
}

static bool ends_with(const char *s, const char *suffix) {
  size_t slen = strlen(s);
  size_t suflen = strlen(suffix);
  if (slen < suflen) return false;
  return strcmp(s + slen - suflen, suffix) == 0;
}

static const char *mime_type_for(const char *path) {
  if (ends_with(path, ".html")) return "text/html; charset=utf-8";
  if (ends_with(path, ".js") || ends_with(path, ".mjs")) return "application/javascript; charset=utf-8";
  if (ends_with(path, ".css")) return "text/css; charset=utf-8";
  if (ends_with(path, ".svg")) return "image/svg+xml";
  if (ends_with(path, ".webp")) return "image/webp";
  if (ends_with(path, ".png")) return "image/png";
  if (ends_with(path, ".jpg") || ends_with(path, ".jpeg")) return "image/jpeg";
  if (ends_with(path, ".woff2")) return "font/woff2";
  if (ends_with(path, ".woff")) return "font/woff";
  if (ends_with(path, ".ttf")) return "font/ttf";
  if (ends_with(path, ".json")) return "application/json; charset=utf-8";
  if (ends_with(path, ".pdf")) return "application/pdf";
  return "application/octet-stream";
}

static const char *cache_control_for(const char *rel) {
  if (strncmp(rel, "/assets/", 8) == 0) return "public, max-age=31536000, immutable";
  if (strcmp(rel, "/index.html") == 0) return "no-cache";
  return "public, max-age=3600";
}

static bool is_safe_path(const char *path) {
  if (path[0] != '/') return false;
  for (const char *p = path; *p != '\0'; p++) {
    unsigned char c = (unsigned char)*p;
    if (c < 0x20 || c == 0x7f || c == '%' || c == '\\') return false;
  }
  if (strstr(path, "..") != NULL) return false;
  return true;
}

static bool is_regular_file(const char *path, off_t *size_out) {
  struct stat st;
  if (stat(path, &st) != 0) return false;
  if (!S_ISREG(st.st_mode)) return false;
  if (size_out) *size_out = st.st_size;
  return true;
}

static bool accepts_gzip(const char *headers) {
  const char *line = headers;
  while (line && *line) {
    const char *eol = strstr(line, "\r\n");
    size_t len = eol ? (size_t)(eol - line) : strlen(line);
    if (len == 0) break;
    if (len > 16 && mem_casestr(line, len, "Accept-Encoding:") && mem_casestr(line, len, "gzip")) {
      return true;
    }
    if (!eol) break;
    line = eol + 2;
  }
  return false;
}

static void send_error(int fd, int status, const char *reason) {
  char buf[512];
  int n = snprintf(buf, sizeof(buf),
                   "HTTP/1.1 %d %s\r\n"
                   "Content-Type: text/plain; charset=utf-8\r\n"
                   "Content-Length: %zu\r\n"
                   "Connection: close\r\n\r\n%s",
                   status, reason, strlen(reason), reason);
  if (n > 0) write_all(fd, buf, (size_t)n);
}

static bool stream_raw_file(int client_fd, int file_fd, off_t file_size) {
#ifdef __linux__
  off_t offset = 0;
  while (offset < file_size) {
    size_t chunk = (size_t)(file_size - offset);
    ssize_t sent = sendfile(client_fd, file_fd, &offset, chunk);
    if (sent < 0) {
      if (errno == EINTR || errno == EAGAIN) continue;
      if (errno == EINVAL || errno == ENOSYS) break;
      return false;
    }
    if (sent == 0) break;
  }
  if (offset >= file_size) return true;
  if (lseek(file_fd, offset, SEEK_SET) < 0) return false;
#else
  (void)file_size;
#endif
  char buf[IO_BUF_SIZE];
  for (;;) {
    ssize_t r = read(file_fd, buf, sizeof(buf));
    if (r < 0) {
      if (errno == EINTR) continue;
      return false;
    }
    if (r == 0) return true;
    if (!write_all(client_fd, buf, (size_t)r)) return false;
  }
}

static bool stream_gunzip_file(int client_fd, int file_fd) {
  unsigned char in[IO_BUF_SIZE];
  unsigned char out[IO_BUF_SIZE];
  z_stream zs;
  memset(&zs, 0, sizeof(zs));
  if (inflateInit2(&zs, 16 + MAX_WBITS) != Z_OK) return false;

  bool ok = true;
  int ret = Z_OK;
  do {
    ssize_t r = read(file_fd, in, sizeof(in));
    if (r < 0) {
      if (errno == EINTR) continue;
      ok = false;
      break;
    }
    if (r == 0) break;

    zs.avail_in = (uInt)r;
    zs.next_in = in;
    do {
      zs.avail_out = sizeof(out);
      zs.next_out = out;
      ret = inflate(&zs, Z_NO_FLUSH);
      if (ret == Z_STREAM_ERROR || ret == Z_DATA_ERROR || ret == Z_MEM_ERROR || ret == Z_NEED_DICT) {
        ok = false;
        break;
      }
      size_t have = sizeof(out) - zs.avail_out;
      if (have > 0 && !write_all(client_fd, out, have)) {
        ok = false;
        break;
      }
    } while (zs.avail_out == 0 && ok);
  } while (ret != Z_STREAM_END && ok);

  inflateEnd(&zs);
  return ok;
}

static void handle_client(int client_fd) {
  struct timeval tv = { .tv_sec = 5, .tv_usec = 0 };
  setsockopt(client_fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof(tv));
  setsockopt(client_fd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof(tv));

  char req[REQ_BUF_SIZE];
  size_t total = 0;
  while (total < sizeof(req) - 1) {
    ssize_t r = read(client_fd, req + total, sizeof(req) - 1 - total);
    if (r < 0) {
      if (errno == EINTR) continue;
      close(client_fd);
      return;
    }
    if (r == 0) break;
    total += (size_t)r;
    req[total] = '\0';
    if (strstr(req, "\r\n\r\n") != NULL) break;
  }

  if (total == 0) {
    close(client_fd);
    return;
  }

  char method[16] = {0};
  char target[PATH_BUF_SIZE] = {0};
  if (sscanf(req, "%15s %1023s", method, target) != 2) {
    send_error(client_fd, 400, "Bad Request");
    close(client_fd);
    return;
  }

  bool is_head = strcmp(method, "HEAD") == 0;
  bool is_get = strcmp(method, "GET") == 0;
  if (!is_get && !is_head) {
    send_error(client_fd, 405, "Method Not Allowed");
    close(client_fd);
    return;
  }

  char *q = strchr(target, '?');
  if (q) *q = '\0';

  if (!is_safe_path(target)) {
    send_error(client_fd, 400, "Bad Request");
    close(client_fd);
    return;
  }

  const char *rel = (strcmp(target, "/") == 0) ? "/index.html" : target;

  char disk_path[PATH_BUF_SIZE];
  char disk_gz_path[PATH_BUF_SIZE];
  off_t file_size = 0;
  bool use_gz_file = false;
  bool found = false;

  if (snprintf(disk_path, sizeof(disk_path), "%s%s", g_www_root, rel) < (int)sizeof(disk_path) &&
      is_regular_file(disk_path, &file_size)) {
    found = true;
    use_gz_file = false;
  } else if (snprintf(disk_gz_path, sizeof(disk_gz_path), "%s%s.gz", g_www_root, rel) < (int)sizeof(disk_gz_path) &&
             is_regular_file(disk_gz_path, &file_size)) {
    found = true;
    use_gz_file = true;
  } else {
    /* Fallback SPA pour React Router (/gacha, /casino, /collection, /login...) */
    rel = "/index.html";
    if (snprintf(disk_path, sizeof(disk_path), "%s/index.html", g_www_root) < (int)sizeof(disk_path) &&
        is_regular_file(disk_path, &file_size)) {
      found = true;
      use_gz_file = false;
    } else if (snprintf(disk_gz_path, sizeof(disk_gz_path), "%s/index.html.gz", g_www_root) < (int)sizeof(disk_gz_path) &&
               is_regular_file(disk_gz_path, &file_size)) {
      found = true;
      use_gz_file = true;
    }
  }

  if (!found) {
    send_error(client_fd, 404, "Not Found");
    close(client_fd);
    return;
  }

  const char *open_path = use_gz_file ? disk_gz_path : disk_path;
  int file_fd = open(open_path, O_RDONLY);
  if (file_fd < 0) {
    send_error(client_fd, 500, "Internal Server Error");
    close(client_fd);
    return;
  }

  bool client_gzip = accepts_gzip(req);
  const char *mime = mime_type_for(rel);
  const char *cache = cache_control_for(rel);

  char hdr[4096];
  int hlen = 0;
  if (!use_gz_file) {
    hlen = snprintf(hdr, sizeof(hdr),
                    "HTTP/1.1 200 OK\r\n"
                    "Content-Type: %s\r\n"
                    "Content-Length: %lld\r\n"
                    "Cache-Control: %s\r\n"
                    "%s"
                    "Connection: close\r\n\r\n",
                    mime, (long long)file_size, cache, SECURITY_HEADERS);
  } else if (client_gzip) {
    hlen = snprintf(hdr, sizeof(hdr),
                    "HTTP/1.1 200 OK\r\n"
                    "Content-Type: %s\r\n"
                    "Content-Encoding: gzip\r\n"
                    "Vary: Accept-Encoding\r\n"
                    "Content-Length: %lld\r\n"
                    "Cache-Control: %s\r\n"
                    "%s"
                    "Connection: close\r\n\r\n",
                    mime, (long long)file_size, cache, SECURITY_HEADERS);
  } else {
    /* Client sans gzip (ex. curl brut) : décompression à la volée avec Connection: close */
    hlen = snprintf(hdr, sizeof(hdr),
                    "HTTP/1.1 200 OK\r\n"
                    "Content-Type: %s\r\n"
                    "Vary: Accept-Encoding\r\n"
                    "Cache-Control: %s\r\n"
                    "%s"
                    "Connection: close\r\n\r\n",
                    mime, cache, SECURITY_HEADERS);
  }

  if (hlen > 0 && write_all(client_fd, hdr, (size_t)hlen) && is_get) {
    if (!use_gz_file || client_gzip) {
      stream_raw_file(client_fd, file_fd, file_size);
    } else {
      stream_gunzip_file(client_fd, file_fd);
    }
  }

  close(file_fd);
  close(client_fd);
}

static void *worker_thread(void *arg) {
  int fd = (int)(intptr_t)arg;
  handle_client(fd);
  return NULL;
}

static int run_healthcheck(int port) {
  int fd = socket(AF_INET, SOCK_STREAM, 0);
  if (fd < 0) return 1;

  struct timeval tv = { .tv_sec = 2, .tv_usec = 0 };
  setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof(tv));
  setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof(tv));

  struct sockaddr_in addr;
  memset(&addr, 0, sizeof(addr));
  addr.sin_family = AF_INET;
  addr.sin_port = htons((uint16_t)port);
  addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

  if (connect(fd, (struct sockaddr *)&addr, sizeof(addr)) != 0) {
    close(fd);
    return 1;
  }

  const char *probe = "HEAD / HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n";
  if (!write_all(fd, probe, strlen(probe))) {
    close(fd);
    return 1;
  }

  char resp[64] = {0};
  ssize_t r = read(fd, resp, sizeof(resp) - 1);
  close(fd);
  if (r <= 0) return 1;

  return (strncmp(resp, "HTTP/1.", 7) == 0 && strstr(resp, " 200 ") != NULL) ? 0 : 1;
}

int main(int argc, char **argv) {
  int port = 80;
  const char *env_port = getenv("PORT");
  if (env_port && *env_port) {
    int p = atoi(env_port);
    if (p > 0 && p <= 65535) port = p;
  }
  const char *env_root = getenv("WWW_ROOT");
  if (env_root && *env_root) g_www_root = env_root;

  if (argc > 1 && strcmp(argv[1], "--healthcheck") == 0) {
    return run_healthcheck(port);
  }

  signal(SIGPIPE, SIG_IGN);
  struct sigaction sa;
  memset(&sa, 0, sizeof(sa));
  sa.sa_handler = handle_signal;
  sigaction(SIGTERM, &sa, NULL);
  sigaction(SIGINT, &sa, NULL);

  int srv = socket(AF_INET, SOCK_STREAM, 0);
  if (srv < 0) {
    perror("socket");
    return 1;
  }

  int opt = 1;
  setsockopt(srv, SOL_SOCKET, SO_REUSEADDR, &opt, sizeof(opt));

  struct sockaddr_in addr;
  memset(&addr, 0, sizeof(addr));
  addr.sin_family = AF_INET;
  addr.sin_port = htons((uint16_t)port);
  addr.sin_addr.s_addr = htonl(INADDR_ANY);

  if (bind(srv, (struct sockaddr *)&addr, sizeof(addr)) != 0) {
    perror("bind");
    close(srv);
    return 1;
  }

  if (listen(srv, 128) != 0) {
    perror("listen");
    close(srv);
    return 1;
  }

  while (g_running) {
    int client_fd = accept(srv, NULL, NULL);
    if (client_fd < 0) {
      if (errno == EINTR) continue;
      break;
    }

    pthread_t tid;
    pthread_attr_t attr;
    pthread_attr_init(&attr);
    pthread_attr_setdetachstate(&attr, PTHREAD_CREATE_DETACHED);
    pthread_attr_setstacksize(&attr, 64 * 1024);
    if (pthread_create(&tid, &attr, worker_thread, (void *)(intptr_t)client_fd) != 0) {
      close(client_fd);
    }
    pthread_attr_destroy(&attr);
  }

  close(srv);
  return 0;
}
