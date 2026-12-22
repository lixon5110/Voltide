#include "LocalHTTP.h"
#include <curl/curl.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>

static bool allowed(const char *method, const char *path, const char *payload) {
    static const char *const reads[] = {
        "/version", "/config", "/compatibility", "/telemetry?power=0", "/adapter", "/battery-info", NULL
    };
    static const char *const actions[] = {
        "/charge-once/full", "/charge-once/limit", "/charge-once/cancel",
        "/calibration/start", "/calibration/pause", "/calibration/resume",
        "/calibration/cancel", NULL
    };
    const char *const *paths = NULL;
    if (!strcmp(method,"GET") && !*payload) paths = reads;
    if (!strcmp(method,"POST") && !*payload) paths = actions;
    if (paths) {
        for (; *paths; ++paths) if (!strcmp(*paths,path)) return true;
        return false;
    }
    if (strcmp(method,"PUT")) return false;
    if (!strcmp(path,"/adapter")) return !strcmp(payload,"true");
    if (!strcmp(path,"/adapter/disable"))
        return !strcmp(payload,"\"5m\"") || !strcmp(payload,"\"15m\"") || !strcmp(payload,"\"30m\"");
    if (!strcmp(path,"/magsafe-led")) {
        return !strcmp(payload,"\"disabled\"") || !strcmp(payload,"\"enabled\"")
            || !strcmp(payload,"\"always-off\"");
    }
    if (!strcmp(path,"/prevent-idle-sleep") || !strcmp(path,"/disable-charging-pre-sleep"))
        return !strcmp(payload,"true") || !strcmp(payload,"false");
    if (!strcmp(path,"/limit") || !strcmp(path,"/lower-limit-delta")) {
        size_t len = strlen(payload);
        if (!len || len > 3 || *payload == '0' || strspn(payload,"0123456789") != len) return false;
        int value = 0;
        while (*payload) value = 10 * value + (*payload++ - '0');
        return !strcmp(path,"/limit") ? value >= 10 && value <= 100 : value <= 20;
    }
    return false;
}

static size_t receive(char *src, size_t width, size_t count, void *ctx) {
    VTReply *r = ctx;
    if (!width || count > (VT_MAX_BODY - r->size) / width) return 0;
    size_t len = width * count;
    memcpy(r->bytes + r->size, src, len);
    r->size += len;
    r->bytes[r->size] = 0;
    return len;
}

bool VTRequest(const char *socketPath, const char *method, const char *path,
               const char *payload, VTReply *reply) {
    if (!reply) return false;
    reply->status = 0;
    reply->size = 0;
    reply->bytes[0] = 0;
    if (!socketPath || !method || !path || !payload || !allowed(method,path,payload)) return false;
    struct stat st;
#ifndef VT_TEST
    if (strcmp(socketPath, VT_MANAGED_SOCKET) && strcmp(socketPath, VT_EXTERNAL_SOCKET)) return false;
#endif
    if (lstat(socketPath, &st) || !S_ISSOCK(st.st_mode)) return false;
#ifndef VT_TEST
    if (st.st_uid != 0) return false;
#endif
    char url[128];
    int n = snprintf(url,sizeof(url),"http://localhost%s",path);
    if (n <= 0 || (size_t)n >= sizeof(url)) return false;
    CURL *curl = curl_easy_init();
    if (!curl) return false;
    struct curl_slist *headers = curl_slist_append(NULL,"Content-Type: application/json");
    bool ok = false;
    if (!headers) goto done;
    // Fail closed if the installed libcurl cannot use Unix-domain sockets.
#define SET(option, value) do { if (curl_easy_setopt(curl, option, value) != CURLE_OK) goto done; } while (0)
    SET(CURLOPT_UNIX_SOCKET_PATH, socketPath);
    SET(CURLOPT_PROXY, "");
    SET(CURLOPT_FOLLOWLOCATION, 0L);
    SET(CURLOPT_URL, url);
    SET(CURLOPT_NOSIGNAL, 1L);
    SET(CURLOPT_CONNECTTIMEOUT_MS, 700L);
    // Native charge-limit changes may wait for macOS to register the target.
    SET(CURLOPT_TIMEOUT_MS, !strcmp(method,"GET") ? 2500L : 6500L);
    SET(CURLOPT_WRITEFUNCTION, receive);
    SET(CURLOPT_WRITEDATA, reply);
    SET(CURLOPT_HTTPHEADER, headers);
    if (strcmp(method,"GET")) {
        SET(CURLOPT_CUSTOMREQUEST, method);
        SET(CURLOPT_POSTFIELDS, payload);
        SET(CURLOPT_POSTFIELDSIZE, (long)strlen(payload));
    }
    if (curl_easy_perform(curl) == CURLE_OK &&
        curl_easy_getinfo(curl,CURLINFO_RESPONSE_CODE,&reply->status) == CURLE_OK) {
        ok = reply->status >= 200 && reply->status < 300;
    }
done:
    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);
    return ok;
#undef SET
}
