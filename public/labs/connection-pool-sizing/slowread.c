/* LD_PRELOAD shim: every read Postgres makes from a data file takes READ_DELAY_US longer.
   Stands in for storage on the far side of a network. gcc -O2 -shared -fPIC -o slowread.so slowread.c -ldl */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <stdlib.h>
#include <sys/uio.h>
#include <time.h>
#include <unistd.h>
static void nap(size_t n) {
  static long us = -1; if (us < 0) { char *e = getenv("READ_DELAY_US"); us = e ? atol(e) : 0; }
  if (us > 0 && n % 8192 == 0) { struct timespec t = {us / 1000000, (us % 1000000) * 1000}; nanosleep(&t, 0); } }
ssize_t pread64(int fd, void *b, size_t n, off64_t o) { static ssize_t (*f)(int, void *, size_t, off64_t); if (!f) f = dlsym(RTLD_NEXT, "pread64"); nap(n); return f(fd, b, n, o); }
ssize_t pread(int fd, void *b, size_t n, off_t o) { return pread64(fd, b, n, o); }
ssize_t preadv64(int fd, const struct iovec *v, int c, off64_t o) { static ssize_t (*f)(int, const struct iovec *, int, off64_t); if (!f) f = dlsym(RTLD_NEXT, "preadv64"); nap(v[0].iov_len); return f(fd, v, c, o); }
