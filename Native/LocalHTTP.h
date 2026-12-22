#pragma once
#include <stddef.h>
#include <stdbool.h>

#define VT_MAX_BODY 65536
#define VT_MANAGED_DIR "/Library/PrivilegedHelperTools/io.github.lixon5110.Voltide"
#define VT_MANAGED_SOCKET VT_MANAGED_DIR "/batt.sock"
#define VT_EXTERNAL_SOCKET "/var/run/batt.sock"

typedef struct {
    char bytes[VT_MAX_BODY + 1];
    size_t size;
    long status;
} VTReply;

// Only a fixed list of local service endpoints can be called. The caller owns reply.
bool VTRequest(const char *socketPath, const char *method, const char *path,
               const char *payload, VTReply *reply);
