#import <Foundation/Foundation.h>
#import <JavaScriptCore/JavaScriptCore.h>
#import "Power.h"
#import "Runtime.h"
#ifndef VT_RUNTIME_TEST
#error Use scripts/check.sh to run the isolated native test
#endif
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
        VTRuntime *runtime = [[VTRuntime alloc] init];
        if (!runtime) return 5;
        NSDictionary *first = [runtime step:@{@"type":@"refresh"} host:VTDevice()];
        if (![first[@"connection"] isEqual:@"missing"] || ![first[@"prefs"][@"threshold"] isEqual:@37]) return 6;
        NSDictionary *updated = [runtime step:@{@"type":@"pref",@"key":@"threshold",@"value":@39} host:VTDevice()];
        if (updated[@"error"] != NSNull.null || ![updated[@"prefs"][@"threshold"] isEqual:@39]) return 7;
        VTRuntime *second = [VTRuntime new];
        NSDictionary *restored = [second step:@{@"type":@"refresh"} host:VTDevice()];
        if (![restored[@"prefs"][@"threshold"] isEqual:@39]) return 8;
        if (![second changeInstallation:YES] || ![second changeInstallation:NO]) return 9;
        NSLog(@"Runtime, JavaScriptCore, read-only IOKit, preference restore and script syntax passed.");
        curl_global_cleanup();
    }
    return 0;
}
