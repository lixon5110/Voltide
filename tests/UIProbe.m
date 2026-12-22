#import "UIProbe.h"
#import "Power.h"
#import <JavaScriptCore/JavaScriptCore.h>

// Build-only harness. Never linked into the distribution binary.
static void fail(NSString *reason) {
    NSLog(@"UI probe failed: %@",reason);
    exit(1);
}

static void capture(WKWebView *web, NSString *output) {
    [web takeSnapshotWithConfiguration:nil completionHandler:^(NSImage *image,NSError *error) {
        if (error || !image) fail(error.localizedDescription ?: @"snapshot missing");
        NSBitmapImageRep *rep = [NSBitmapImageRep imageRepWithData:image.TIFFRepresentation];
        NSData *png = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
        if (png.length < 5000 || ![png writeToFile:output atomically:YES]) fail(@"snapshot is empty");
        NSLog(@"Native WebKit view rendered to %@",output);
        exit(0);
    }];
}

static void waitForPage(WKWebView *web, NSDictionary *sample, BOOL (^ready)(NSDictionary *), NSInteger tries) {
    if (!tries) fail(@"main frame did not send its ready message");
    if (!ready(sample)) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_MSEC * 200), dispatch_get_main_queue(), ^{
            waitForPage(web, sample, ready, tries-1);
        });
        return;
    }
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        [web evaluateJavaScript:
          @"document.querySelector('.percent').textContent.trim() === '72%' && "
           "document.querySelector('.limitValue').textContent === '80%' && "
           "document.querySelectorAll('.stat').length === 4 && "
           "document.querySelector('.hero').offsetHeight >= 165"
             completionHandler:^(id result,NSError *err) {
            if (err || ![result boolValue]) fail(err.localizedDescription ?: @"unexpected DOM");
            capture(web,@"build/native-overview.png");
        }];
    });
}

void VTStartProbe(WKWebView *web, BOOL (^ready)(NSDictionary *sample)) {
    JSContext *ctx = [JSContext new];
    for (NSString *name in @[@"engine",@"fixture"]) {
        NSURL *src = [NSBundle.mainBundle URLForResource:name withExtension:@"js"];
        [ctx evaluateScript:[NSString stringWithContentsOfURL:src encoding:NSUTF8StringEncoding error:nil]];
    }
    JSValue *json = [ctx evaluateScript:@"let f=voltideFixture(); f.host.preview=true; "
       "for(let i=0;i<288;i++){f.hardware.percent=Math.round(62+18*Math.sin(i/25));f.run();f.now+=300000;}"
       "f.hardware.percent=72; JSON.stringify(f.run());"];
    NSDictionary *sample = VTParse(json.toString);
    if (!sample) fail(ctx.exception.toString ?: @"JSCore sample unavailable");
    waitForPage(web, sample, ready, 150);
}
