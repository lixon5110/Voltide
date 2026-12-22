#import <Foundation/Foundation.h>
#import <IOKit/ps/IOPSKeys.h>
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
        VTLiveMeter *meter = [VTLiveMeter new];
        NSDictionary *live = [meter electric:@{@"present":@YES,@"millivolts":@12140,
            @"instantMilliamps":@(-280),@"plugged":@YES,@"inputMilliwatts":@22910,
            @"inputMillivolts":@20120,@"loadMilliwatts":@27000}];
        if (![VTMenuTitle(@{},live) isEqual:@"12.14 V  27.00 W"]) return 11;
        NSDictionary *testMenu = @{@"b":@{@"present":@YES,@"percent":@80},
            @"prefs":@{@"statusStyle":@"adapter",@"showLevel":@YES}};
        if (![VTMenuTitle(testMenu,live) isEqual:@"80%  20.12 V  22.91 W"]) return 12;
        if (![VTMeterTooltip(testMenu,live,VTChinese) containsString:@"−3.40 W"]) return 13;
        if (![VTMenuTitle(@{},[meter electric:@{}]) isEqual:@"— V  — W"]) return 14;
        if (![meter read][@"labels"][@"live"]) return 15;
        NSDictionary *legacy = @{@kIOPSVoltageKey:@11980,@kIOPSCurrentKey:@(-250),
            @kIOPSPowerSourceStateKey:@kIOPSACPowerValue,@kIOPSIsPresentKey:@YES};
        NSDictionary *frame = [meter electric:VTTestMeterSource(@{},legacy)];
        if (![VTMenuTitle(@{},frame) isEqual:@"11.98 V  Batt −3.00 W"]) return 16;
        if (![VTMenuTitle(@{@"host":@{@"systemLanguage":@"zh"}},frame) isEqual:@"11.98 V  电池 −3.00 W"]) return 17;
        NSDictionary *valid = @{@"instantMilliamps":@0,@"millivolts":@12000,@"plugged":@NO};
        if (![VTTestMeterSource(valid,legacy) isEqual:valid]) return 18;
        frame = [meter electric:VTTestMeterSource(@{@"millivolts":@0,@"milliamps":@62000},legacy)];
        if (![frame[@"labels"][@"load"] isEqual:@"— W"] || ![frame[@"current"] isEqual:@(-250)]) return 19;
        if (VTTestMeterSource(@{@"present":@NO},legacy)[@"millivolts"]) return 20;
        if (VTTestMeterSource(@{},@{@kIOPSIsPresentKey:@NO,@kIOPSVoltageKey:@12140}).count) return 21;
        if (![VTSystemLanguage(@[@"fr-FR",@"ja-JP",@"en-US"]) isEqual:@"ja"]) return 22;
        if (![VTSystemLanguage(@[@"zh_Hans_CN",@"ja"]) isEqual:@"zh"]) return 23;
        if (![VTSystemLanguage(@[@"ko-KR"]) isEqual:@"en"]) return 24;
        NSDictionary *ja = @{@"systemLanguage":@"ja"};
        if (VTLanguageFor(@{@"language":@"auto"},ja) != VTJapanese ||
            VTLanguageFor(@{@"language":@"en"},ja) != VTEnglish) return 25;
        if (![VTMenuTitle(@{@"host":ja},frame) isEqual:@"11.98 V  電池 −3.00 W"]) return 26;
        if (![VTMeterTooltip(testMenu,live,VTJapanese) containsString:@"消費電力   27.00 W"]) return 27;
        NSLog(@"English, Japanese, Simplified Chinese and system language selection passed.");
        NSLog(@"Read-only live meter, menu bar labels, power direction and sensor loss passed.");
        VTRuntime *runtime = [[VTRuntime alloc] init];
        if (!runtime) return 5;
        NSDictionary *first = [runtime step:@{@"type":@"refresh"} host:VTDevice()];
        if (![first[@"connection"] isEqual:@"missing"] || ![first[@"prefs"][@"threshold"] isEqual:@37]) return 6;
        NSDictionary *updated = [runtime step:@{@"type":@"pref",@"key":@"threshold",@"value":@39} host:VTDevice()];
        if (updated[@"error"] != NSNull.null || ![updated[@"prefs"][@"threshold"] isEqual:@39]) return 7;
        VTRuntime *second = [VTRuntime new];
        NSDictionary *restored = [second step:@{@"type":@"refresh"} host:VTDevice()];
        if (![restored[@"prefs"][@"threshold"] isEqual:@39]) return 8;
        if ([second changeInstallation:YES] || [second changeInstallation:NO]) return 9;
        NSLog(@"Runtime, JavaScriptCore, read-only IOKit, preference restore and script syntax passed.");
        curl_global_cleanup();
    }
    return 0;
}
