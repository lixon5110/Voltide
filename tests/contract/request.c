// A process per request lets the synchronous policy engine call the production
// transport from Node. This test only accepts a private, user-owned test socket.
#include "LocalHTTP.h"
#include <curl/curl.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>
#ifndef VT_TEST
#error Use scripts/contract.sh
#endif
int main(int argc, char **argv) {
    const char prefix[] = "/tmp/voltide-fixture-";
    struct stat st;
    if (argc != 5 || strncmp(argv[1], prefix, sizeof(prefix)-1) ||
        lstat(argv[1], &st) || !S_ISSOCK(st.st_mode) || st.st_uid != geteuid()) return 2;
    if (curl_global_init(CURL_GLOBAL_DEFAULT) != CURLE_OK) return 3;
    VTReply r = {0};
    bool ok = VTRequest(argv[1], argv[2], argv[3], argv[4], &r);
    if (!ok) fprintf(stderr,"%s %s returned %ld\n",argv[2],argv[3],r.status);
    fwrite(r.bytes,1,r.size,stdout);
    curl_global_cleanup();
    return ok ? 0 : 1;
}
