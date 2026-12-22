#import <Foundation/Foundation.h>
#import <JavaScriptCore/JavaScriptCore.h>
#import "Power.h"
#import <curl/curl.h>

// On a Mac build host, verify frameworks and the JSCore bridge without
// sending a single control command or assuming it has a battery.
int main(void) {
    @autoreleasepool {
        if (curl_global_init(CURL_GLOBAL_DEFAULT) != CURLE_OK) return 10;
        NSDictionary *power = VTReadPower();
        if (!power || !VTDevice()[@"model"] || !VTService()) return 1;
        JSContext *ctx = [[JSContext alloc] init];
        for (NSString *path in @[@"Core/engine.js",@"tests/fixture.js"]) {
            NSString *src = [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:nil];
            if (!src.length) return 2;
            [ctx evaluateScript:src];
            if (ctx.exception) { NSLog(@"%@",ctx.exception); return 3; }
        }
        ctx[@"input"] = VTJSON(power);
        JSValue *ok = [ctx evaluateScript:
            @"typeof Voltide.battery(JSON.parse(input)).present === 'boolean'"
             " && voltideFixture().run('limit', 85).c.limit === 85"];
        if (![ok toBool]) return 4;
        curl_global_cleanup();
    }
    return 0;
}
