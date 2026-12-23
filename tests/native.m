#import <Foundation/Foundation.h>
#import <IOKit/ps/IOPSKeys.h>
#import <JavaScriptCore/JavaScriptCore.h>
#include <math.h>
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
        // Exercise the exact ObjC -> NSJSONSerialization -> JSCore path.
        // A test that constructs {present:true} directly in JS misses @1.
        NSDictionary *slot = @{@kIOPSTypeKey:@kIOPSInternalBatteryType,@kIOPSIsPresentKey:@NO,
            @kIOPSCurrentCapacityKey:@0,@kIOPSMaxCapacityKey:@100,@kIOPSVoltageKey:@10001};
        NSDictionary *ups = @{@kIOPSTypeKey:@kIOPSUPSType,@kIOPSTransportTypeKey:@kIOPSInternalType,
            @kIOPSIsPresentKey:@YES,@kIOPSCurrentCapacityKey:@100,@kIOPSMaxCapacityKey:@100};
        NSDictionary *iops = @{@kIOPSTransportTypeKey:@kIOPSInternalType,@kIOPSIsPresentKey:@YES,
            @kIOPSPowerSourceStateKey:@kIOPSACPowerValue,@kIOPSCurrentCapacityKey:@2400,
            @kIOPSMaxCapacityKey:@4800,@kIOPSDesignCapacityKey:@6000,@kIOPSVoltageKey:@11980,
            @kIOPSCurrentKey:@(-250),@kIOPSBatteryHealthKey:@kIOPSGoodValue,
            @kIOPSBatteryHealthConditionKey:@kIOPSCheckBatteryValue};
        NSDictionary *intel = VTTestPower(@{@"BatteryInstalled":@NO,@"CurrentCapacity":@93,
            @"MaxCapacity":@100,@"Voltage":@12220},@[slot,ups,iops]);
        NSDictionary *pack = VTTestPower(@{@"BatteryInstalled":@YES,@"ExternalConnected":@YES,
            @"Voltage":@12140,@"Temperature":@(NAN),@"IsCharging":@YES,@"AppleRawMaxCapacity":@0,@"DesignCapacity":@0,
            @"BatteryData":@{@"AppleRawCurrentCapacity":@4193,@"AppleRawMaxCapacity":@5824,
            @"DesignCapacity":@6068,@"CycleCount":@126,@"DesignCycleCount9C":@1000}},@[slot,ups]);
        NSDictionary *empty = VTTestPower(@{},@[ups,slot]);
        if (![VTJSON(pack[@"present"]) isEqual:@"true"] || ![VTJSON(pack[@"plugged"]) isEqual:@"true"] ||
            ![VTJSON(intel[@"present"]) isEqual:@"true"] || ![VTJSON(empty[@"present"]) isEqual:@"false"]) return 41;
        ctx[@"samples"] = VTJSON(@[pack,intel,empty,VTTestPower(@{@"Voltage":@12200},@[]),
            VTTestPower(@{@"CurrentCapacity":@0,@"MaxCapacity":@100},@[]),
            VTTestPower(@{},@[@{@kIOPSTypeKey:@kIOPSInternalBatteryType},
                @{@kIOPSTypeKey:@kIOPSInternalBatteryType,@kIOPSCurrentCapacityKey:@82,@kIOPSMaxCapacityKey:@100}])]);
        ok = [ctx evaluateScript:
            @"const [a,b,c,d,e,f]=JSON.parse(samples).map(Voltide.battery);"
             "a.ready && a.charging && a.percent===72 && a.voltage===12.14 && a.rating.value===95 && a.temperature===null"
             " && b.ready && b.percent===50 && b.voltage===11.98 && b.watts===-3 && b.health===80"
             " && b.condition==='check' && b.rating.value===69 && b.capacity===null"
             " && !c.ready && !c.present && c.percent===null && c.rating.value===null"
             " && d.present && !d.ready && d.voltage===12.2 && e.ready && e.percent===0 && f.percent===82"];
        if (ctx.exception || ![ok toBool]) { NSLog(@"Battery source regression: %@",ctx.exception); return 42; }
        NSLog(@"Battery detection, hardware fallback, JSON booleans and health scores passed.");
        VTLiveMeter *meter = [VTLiveMeter new];
        NSDictionary *live = [meter electric:@{@"present":@YES,@"millivolts":@12140,
            @"instantMilliamps":@(-280),@"plugged":@YES,@"inputMilliwatts":@22910,
            @"inputMillivolts":@20120,@"loadMilliwatts":@27000}];
        if (![VTMenuTitle(@{},live) isEqual:@"12.14 V  −3.40 W"]) return 11;
        if (![VTMenuTitle(@{@"prefs":@{@"statusStyle":@"live"}},live) isEqual:@"12.14 V  27.00 W"]) return 28;
        NSDictionary *testMenu = @{@"b":@{@"present":@YES,@"percent":@80},
            @"prefs":@{@"statusStyle":@"adapter",@"showLevel":@YES}};
        if (![VTMenuTitle(testMenu,live) isEqual:@"80%  20.12 V  22.91 W"]) return 12;
        if (![VTMeterTooltip(testMenu,live,VTChinese) containsString:@"−3.40 W"]) return 13;
        if (![VTMenuTitle(@{},[meter electric:@{}]) isEqual:@"— V  — W"]) return 14;
        if (![meter read][@"labels"][@"live"]) return 15;
        [meter invalidate]; [meter invalidate];
        if (![meter read][@"labels"][@"battery"]) return 43;
        NSDictionary *legacy = @{@kIOPSVoltageKey:@11980,@kIOPSCurrentKey:@(-250),
            @kIOPSPowerSourceStateKey:@kIOPSACPowerValue,@kIOPSIsPresentKey:@YES};
        NSDictionary *frame = [meter electric:VTTestMeterSource(@{},legacy)];
        if (![VTMenuTitle(@{@"prefs":@{@"statusStyle":@"live",@"language":@"en"}},frame) isEqual:@"11.98 V  Batt −3.00 W"]) return 16;
        if (![VTMenuTitle(@{@"prefs":@{@"statusStyle":@"live"},@"host":@{@"systemLanguage":@"en"}},frame) isEqual:@"11.98 V  电池 −3.00 W"]) return 17;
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
        if (![VTMenuTitle(@{@"prefs":@{@"statusStyle":@"live",@"language":@"auto"},@"host":ja},frame) isEqual:@"11.98 V  電池 −3.00 W"]) return 26;
        if (![VTMeterTooltip(testMenu,live,VTJapanese) containsString:@"消費電力   27.00 W"]) return 27;
        if (VTLanguageFor(nil,ja) != VTChinese ||
            VTLanguageFor(@{},@{@"systemLanguage":@"en"}) != VTChinese ||
            VTLanguageFor(nil,@{@"edition":@"en",@"systemLanguage":@"ja"}) != VTEnglish ||
            VTLanguageFor(nil,@{@"edition":@"ja",@"systemLanguage":@"zh"}) != VTJapanese) return 29;
        NSLog(@"English, Japanese, Simplified Chinese and system language selection passed.");
        VTTrace *trace = [VTTrace new];
        NSArray *a = [trace append:live time:1000 interval:1];
        if (a.count != 11 || [a[10] boolValue] || [trace append:live time:1267 interval:1]) return 30;
        if (![[trace append:frame time:2000 interval:1][10] boolValue]) return 31;
        [trace interrupt];
        if ([[trace append:live time:3000 interval:1][10] boolValue]) return 32;
        if ([[trace append:frame time:6000 interval:1][10] boolValue]) return 33;
        if (![[trace append:@{@"watts":@0} time:11000 interval:5][10] boolValue]) return 34;
        NSString *csv = VTTraceCSV([trace rowsForMinutes:1]);
        if (![csv containsString:@"1970-01-01T00:00:01.000Z,-3.4,12.14,-280,27,22.91,20.12,"] ||
            ![csv containsString:@"1970-01-01T00:00:11.000Z,0,,,,,,,0,,1\r\n"]) return 35;
        [trace append:live time:500 interval:1]; // clock rollback
        if ([trace rowsForMinutes:30].count != 1) return 36;
        for (long long i=1; i<=3700; ++i) [trace append:live time:(i+1)*500 interval:1];
        if ([trace rowsForMinutes:30].count != 3601 || [trace rowsForMinutes:5].count != 601 ||
            [trace rowsForMinutes:1].count != 121 || [trace rowsForMinutes:2].count) return 37;
        if (![VTTraceCSV(@[a]).lowercaseString hasSuffix:@",0\r\n"]) return 38;
        [trace clear];
        if ([trace rowsForMinutes:1].count) return 39;
        NSLog(@"Rolling 30-minute power trace, gaps, zero readings, timestamps, CSV and erase passed.");
        NSLog(@"Read-only live meter, menu bar labels, power direction and sensor loss passed.");
        VTRuntime *runtime = [[VTRuntime alloc] init];
        if (!runtime) return 5;
        NSDictionary *first = [runtime step:@{@"type":@"refresh"} host:VTDevice()];
        if (![first[@"connection"] isEqual:@"missing"] || ![first[@"prefs"][@"threshold"] isEqual:@37]) return 6;
        if (![first[@"prefs"][@"language"] isEqual:@"zh"] || ![first[@"prefs"][@"statusStyle"] isEqual:@"battery"]) return 40;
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
