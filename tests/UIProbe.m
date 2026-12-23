#import "UIProbe.h"
#import "Power.h"
#import <IOKit/ps/IOPSKeys.h>
#import <JavaScriptCore/JavaScriptCore.h>

// Build-only harness. Never linked into Voltide.app.
static void fail(NSString *reason) {
    NSLog(@"UI probe failed: %@",reason);
    exit(1);
}

static void takeFrame(NSArray *frames, VTProbeView show, NSInteger tries) {
    if (!frames.count) exit(0);
    if (!tries) fail(@"web view did not send its ready message");
    NSDictionary *frame = frames.firstObject;
    WKWebView *web = show(frame[@"model"], [frame[@"panel"] boolValue]);
    if (!web) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_MSEC * 200), dispatch_get_main_queue(), ^{
            takeFrame(frames,show,tries-1);
        });
        return;
    }
    if (frame[@"page"]) {
        NSString *nav = [NSString stringWithFormat:@"VoltideUI.go('%@')",frame[@"page"]];
        [web evaluateJavaScript:nav completionHandler:nil];
    }
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        BOOL dark = [frame[@"model"][@"prefs"][@"appearance"] isEqual:@"dark"];
        NSAppearanceName appearance = [web.effectiveAppearance bestMatchFromAppearancesWithNames:
                                      @[NSAppearanceNameAqua,NSAppearanceNameDarkAqua]];
        if (dark != [appearance isEqual:NSAppearanceNameDarkAqua])
            fail([NSString stringWithFormat:@"Unexpected AppKit appearance for %@: %@",frame[@"name"],appearance]);
        [web evaluateJavaScript:frame[@"check"] completionHandler:^(id result,NSError *err) {
            if (err || ![result boolValue]) {
                NSLog(@"Failed frame %@ with check %@",frame[@"name"],frame[@"check"]);
                fail(err.localizedDescription ?: @"unexpected DOM");
            }
            [web takeSnapshotWithConfiguration:nil completionHandler:^(NSImage *image,NSError *error) {
                if (error || !image) fail(error.localizedDescription ?: @"snapshot missing");
                NSBitmapImageRep *rep = [NSBitmapImageRep imageRepWithData:image.TIFFRepresentation];
                // Only inspect WebKit here. The host draws glass behind this
                // layer, so clear areas should retain alpha in its snapshot.
                NSColor *backdrop = [rep colorAtX:3 y:3];
                NSLog(@"%@ WebKit background alpha %.3f",frame[@"name"],backdrop.alphaComponent);
                NSData *png = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
                NSString *path = [NSString stringWithFormat:@"build/native-%@.png",frame[@"name"]];
                if (png.length < 5000 || ![png writeToFile:path atomically:YES]) fail(@"snapshot is empty");
                NSLog(@"Native WebKit view rendered to %@",path);
                takeFrame([frames subarrayWithRange:NSMakeRange(1,frames.count-1)],show,70);
            }];
        }];
    });
}

void VTStartProbe(VTProbeView show) {
    JSContext *ctx = [JSContext new];
    for (NSString *name in @[@"engine",@"fixture"]) {
        NSURL *src = [NSBundle.mainBundle URLForResource:name withExtension:@"js"];
        [ctx evaluateScript:[NSString stringWithContentsOfURL:src encoding:NSUTF8StringEncoding error:nil]];
    }
    // Exercise the native dictionary and JSON bridge all the way to the
    // macOS status item and WebKit. The CI machines lack a physical pack.
    ctx[@"rawFixture"] = VTJSON(VTTestPower(@{
        @"BatteryInstalled":@YES,@"Voltage":@12140,@"InstantAmperage":@1740,
        @"ExternalConnected":@YES,@"IsCharging":@YES,@"Temperature":@3070,
        @"AppleRawCurrentCapacity":@4193,@"AppleRawMaxCapacity":@5824,@"NominalChargeCapacity":@5916,
        @"DesignCapacity":@6068,@"CycleCount":@126,@"DesignCycleCount9C":@1000,
        @"AdapterDetails":@{@"Watts":@70,@"Current":@3500,@"Voltage":@20000},
        @"PowerTelemetryData":@{@"SystemPowerIn":@37570,@"SystemLoad":@16450,
            @"SystemVoltageIn":@20110,@"SystemCurrentIn":@1868}
    },@[@{@kIOPSTypeKey:@kIOPSInternalBatteryType,@kIOPSCurrentCapacityKey:@72,
           @kIOPSMaxCapacityKey:@100,@kIOPSBatteryHealthKey:@kIOPSGoodValue}]));
    JSValue *json = [ctx evaluateScript:
       @"const raw=JSON.parse(rawFixture);if(raw.present!==true)throw Error('Invalid battery presence');"
        "const models=[[],['dark'],['hold'],['battery'],['mix'],['intel','en'],['ja'],['en']].map(options=>{"
        " const f=voltidePreview(new Set(options));"
        " if(!options.length||options.includes('intel')) f.hardware={...raw,lowPower:false};"
        " return f.run()"
        "});JSON.stringify(models)"];
    NSArray *models = VTParse(json.toString);
    if (models.count != 8) fail(ctx.exception.toString ?: @"JSCore sample unavailable");
    NSString *match = @"document.querySelector('.percent').textContent.trim()==='72%' && "
                       "document.querySelector('.limitValue').textContent==='80%' && ";
    NSString *main = [match stringByAppendingString:
        @"document.querySelectorAll('.spec').length===3 && document.querySelector('.levelMeter').offsetHeight>=20"
         " && document.querySelectorAll('.navitem').length===11 && document.querySelectorAll('.traceCanvas').length===6"
         " && document.querySelector('.scoreLink b').textContent==='95'"
         " && document.querySelector('.trace-watts .lineTrace').getAttribute('d').length>100"
         " && document.querySelector('.content').scrollHeight>document.querySelector('.content').clientHeight"
         " && document.querySelector('.flowArt.split') && document.querySelector('[data-live=voltage]').textContent==='12.14 V'"
         " && document.documentElement.dataset.theme==="];
    NSString *panel = @"document.querySelector('.menuPanel').clientWidth===402 && "
        "document.querySelector('.flow').getBoundingClientRect().bottom<=innerHeight && "
        "document.querySelector('.gridButton').offsetHeight>=28 && ";
    NSArray *frames = @[
        @{@"model":models[0],@"name":@"overview",@"check":[main stringByAppendingString:@"'light'"]},
        @{@"model":models[1],@"name":@"dark",@"check":[main stringByAppendingString:@"'dark'"]},
        @{@"model":models[6],@"name":@"ja",@"check":[main stringByAppendingString:
          @"'light' && document.documentElement.lang==='ja' && document.querySelector('.state').textContent==='充電中'"]},
        @{@"model":models[7],@"name":@"en",@"check":[main stringByAppendingString:
          @"'light' && document.documentElement.lang==='en' && document.querySelector('.state').textContent==='Charging'"]},
        @{@"model":models[0],@"name":@"power",@"page":@"power",@"check":
          @"document.querySelector('.pulseView .lineTrace').getAttribute('d').length>100 && "
           "document.querySelector('[data-result=current]').textContent==='+21.12 W' && "
           "document.querySelector('[data-result=incoming]').textContent.endsWith('Wh')"},
        @{@"model":models[0],@"name":@"health",@"page":@"health",@"check":
          @"document.querySelector('.scoreNumber').textContent==='95' && "
           "document.querySelector('.scoreCard dd').textContent==='96%' && "
           "document.querySelector('.scoreCard .scoreInk').getBoundingClientRect().width>85"},
        @{@"model":models[5],@"name":@"intel-health",@"page":@"health",@"check":
          @"document.querySelector('.scoreNumber').textContent==='95' && "
           "document.querySelector('.scoreCard h2').textContent==='Battery health score'"},
        @{@"model":models[1],@"name":@"dark-health",@"page":@"health",@"check":
          @"document.documentElement.dataset.theme==='dark' && !!document.querySelector('.scoreTicks')"},
        @{@"model":models[1],@"name":@"dark-power",@"page":@"power",@"check":
          @"document.documentElement.dataset.theme==='dark' && !!document.querySelector('.traceWindow .liveDot')"},
        @{@"model":models[1],@"name":@"dark-settings",@"page":@"settings",@"check":
          @"document.querySelector('.appearancePicker select').value==='dark' && "
           "document.querySelector('.appearanceChoices [aria-pressed=true]').dataset.val==='dark'"},
        @{@"model":models[1],@"name":@"dark-menu",@"panel":@YES,@"check":[panel stringByAppendingString:
          @"innerHeight===280 && document.documentElement.dataset.theme==='dark' && !!document.querySelector('.ribbon.in')"]},
        @{@"model":models[6],@"name":@"ja-menu",@"panel":@YES,@"check":[panel stringByAppendingString:
          @"innerHeight===280 && document.querySelector('.menuTop').textContent.includes('今回だけ満充電')"]},
        @{@"model":models[0],@"name":@"menu",@"panel":@YES,@"check":[panel stringByAppendingString:
          @"innerHeight===280 && document.querySelectorAll('.ribbon').length===2 && document.querySelector('.flowValue').textContent==='16.45 W'"]},
        @{@"model":models[2],@"name":@"ac",@"panel":@YES,@"check":[panel stringByAppendingString:
          @"innerHeight===204 && !!document.querySelector('.flowArt.adapter')"]},
        @{@"model":models[3],@"name":@"battery",@"panel":@YES,@"check":[panel stringByAppendingString:
          @"innerHeight===204 && document.querySelector('.flowArt.battery .flowValue').textContent==='17.56 W'"]},
        @{@"model":models[4],@"name":@"mixed",@"panel":@YES,@"check":[panel stringByAppendingString:
          @"innerHeight===280 && document.querySelectorAll('.flowArt.merge .ribbon').length===2"]},
        @{@"model":models[5],@"name":@"intel",@"panel":@YES,@"check":[panel stringByAppendingString:
          @"innerHeight===280 && !!document.querySelector('.limitChip.monitor') && !document.querySelector('#meterLimit')"]},
        @{@"model":models[0],@"name":@"reopened",@"check":[main stringByAppendingString:@"'light'"]}
    ];
    takeFrame(frames,show,90);
}
