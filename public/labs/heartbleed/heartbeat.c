// A model of the Heartbleed pattern: trust the length the peer claims.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define n2s(c, s) ((s = (((unsigned int)(c[0])) << 8) | (((unsigned int)(c[1])))), c += 2)

static unsigned char *server_memory;  // one heap block: the record, then other data

static int heartbeat(unsigned int record_length, unsigned char **reply, unsigned int *reply_len, int fixed) {
    unsigned char *p = server_memory;
    unsigned char *pl;
    unsigned int payload;
    p++;                       // skip type byte
    if (fixed && 1 + 2 > record_length) return 0;
    n2s(p, payload);           // the length the peer claims
    pl = p;
    if (fixed && 1 + 2 + payload > record_length) return 0;   // the 2014 fix, minus padding
    *reply = malloc(payload);
    memcpy(*reply, pl, payload);   // copies `payload` bytes, however many really arrived
    *reply_len = payload;
    return 1;
}

int main(int argc, char **argv) {
    unsigned int claimed = argc > 1 ? atoi(argv[1]) : 3;
    int fixed = argc > 2 && !strcmp(argv[2], "fixed");
    const char *rest = "user=alice;pass=hunter2;session=9f2c41";
    server_memory = calloc(1, 128);
    server_memory[0] = 1;                       // heartbeat request
    server_memory[1] = claimed >> 8; server_memory[2] = claimed & 0xff;
    memcpy(server_memory + 3, "HAT", 3);         // what really arrived: 6 bytes
    memcpy(server_memory + 6, rest, strlen(rest)); // someone else's data, next in memory
    unsigned char *reply = 0; unsigned int n = 0;
    if (!heartbeat(6, &reply, &n, fixed)) { printf("claimed %u bytes: dropped\n", claimed); return 0; }
    printf("claimed %u bytes, reply: ", claimed);
    for (unsigned int i = 0; i < n; i++) putchar(reply[i] >= 32 && reply[i] < 127 ? reply[i] : '.');
    putchar('\n');
    return 0;
}
