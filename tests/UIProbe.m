#import "UIProbe.h"
#import "Power.h"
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
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,NSEC_PER_SEC), dispatch_get_main_queue(), ^{
        [web evaluateJavaScript:frame[@"check"] completionHandler:^(id result,NSError *err) {
            if (err || ![result boolValue]) fail(err.localizedDescription ?: @"unexpected DOM");
            [web takeSnapshotWithConfiguration:nil completionHandler:^(NSImage *image,NSError *error) {
                if (error || !image) fail(error.localizedDescription ?: @"snapshot missing");
                NSBitmapImageRep *rep = [NSBitmapImageRep imageRepWithData:image.TIFFRepresentation];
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
    JSValue *json = [ctx evaluateScript:@"let f=voltideFixture(); f.host.preview=true; "
       "f.now=new Date(2026,3,6,18,0).getTime();"
       "f.store={history:voltideHistory(f.now),prefs:{appearance:'light'}}; f.restart();"
       "let light=JSON.stringify(f.run());let night=JSON.stringify(f.pref('appearance','dark'));"
       "JSON.stringify([JSON.parse(light),JSON.parse(night)]);"];
    NSArray *models = VTParse(json.toString);
    if (models.count != 2) fail(ctx.exception.toString ?: @"JSCore sample unavailable");
    NSString *match = @"document.querySelector('.percent').textContent.trim()==='72%' && "
                       "document.querySelector('.limitValue').textContent==='80%' && ";
    NSString *main = [match stringByAppendingString:
        @"document.querySelectorAll('.stat').length===4 && document.querySelector('.hero').offsetHeight>=165"
         " && document.querySelectorAll('.curve').length>0 && document.documentElement.dataset.theme==="];
    NSArray *frames = @[
        @{@"model":models[0],@"name":@"overview",@"check":[main stringByAppendingString:@"'light'"]},
        @{@"model":models[1],@"name":@"dark",@"check":[main stringByAppendingString:@"'dark'"]},
        @{@"model":models[0],@"name":@"menu",@"panel":@YES,@"check":[match stringByAppendingString:
           @"document.querySelector('.menuPanel').clientWidth===336 && document.querySelector('.menuFoot').offsetHeight>0"]}
    ];
    takeFrame(frames,show,90);
}
