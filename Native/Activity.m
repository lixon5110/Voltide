#import "Activity.h"
#include <libproc.h>
#include <mach/mach_time.h>

static NSString *smallIcon(NSImage *image) {
    if (!image) return @"";
    NSBitmapImageRep *rep = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:nil
        pixelsWide:56 pixelsHigh:56 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO
        colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
    NSGraphicsContext *context = [NSGraphicsContext graphicsContextWithBitmapImageRep:rep];
    if (!context) return @"";
    [NSGraphicsContext saveGraphicsState];
    NSGraphicsContext.currentContext = context;
    [image drawInRect:NSMakeRect(0,0,56,56) fromRect:NSZeroRect operation:NSCompositingOperationCopy fraction:1.0];
    [NSGraphicsContext restoreGraphicsState];
    NSData *png = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    return [png base64EncodedStringWithOptions:0] ?: @"";
}

@implementation VTActivity {
    // The UI owns _last, _generation and the immutable result. Sampling
    // and bitmap encoding use a separate queue so scrolling stays responsive.
    dispatch_queue_t _reader;
    NSUInteger _generation;
    NSTimeInterval _last;
    NSDictionary *_previous, *_icons;
    uint64_t _tick;
}
- (instancetype)init {
    if ((self = [super init])) {
        _reader = dispatch_queue_create("io.github.lixon5110.Voltide.activity",
            dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL,QOS_CLASS_UTILITY,0));
    }
    return self;
}
- (void)clear {
    if (!_last && !_leaders) return;
    _generation++;
    _leaders = nil;
    _last = 0;
    dispatch_async(_reader, ^{
        self->_previous = nil;
        self->_icons = nil;
        self->_tick = 0;
    });
}
- (void)sampleIfDue:(void (^)(NSArray *))deliver {
    NSTimeInterval now = NSProcessInfo.processInfo.systemUptime;
    if (_last && now-_last < 4.75) return;
    _last = now;
    NSUInteger generation = _generation;
    NSArray *apps = NSWorkspace.sharedWorkspace.runningApplications;
    dispatch_async(_reader, ^{
        @autoreleasepool {
            NSArray *rows = [self readApplications:apps];
            dispatch_async(dispatch_get_main_queue(), ^{
                if (generation != self->_generation) return;
                self->_leaders = rows;
                deliver(rows);
            });
        }
    });
}
- (NSArray *)readApplications:(NSArray<NSRunningApplication *> *)apps {
    // libproc task times are in Mach ticks, not wall clock nanoseconds.
    uint64_t now = mach_absolute_time();
    mach_timebase_info_data_t clock;
    mach_timebase_info(&clock);
    BOOL valid = _tick && now > _tick && (now - _tick) * (double)clock.numer/clock.denom < 14.e9;
    NSMutableDictionary *current = [NSMutableDictionary dictionary];
    NSMutableArray *ranked = [NSMutableArray array];
    for (NSRunningApplication *app in apps) {
        if (app.activationPolicy != NSApplicationActivationPolicyRegular || app.terminated ||
            app.processIdentifier <= 0 || app.processIdentifier == NSProcessInfo.processInfo.processIdentifier) continue;
        struct proc_taskinfo info = {0};
        if (proc_pidinfo(app.processIdentifier, PROC_PIDTASKINFO, 0, &info, sizeof(info)) != sizeof(info)) continue;
        uint64_t cpu = info.pti_total_user + info.pti_total_system;
        NSString *key = [NSString stringWithFormat:@"%d-%@-%@",app.processIdentifier,app.launchDate,app.bundleIdentifier];
        NSNumber *before = _previous[key];
        current[key] = @(cpu);
        if (!valid || !before || before.unsignedLongLongValue > cpu) continue;
        double pct = 100. * (cpu-before.unsignedLongLongValue) / (now-_tick);
        if (pct >= .05 && pct <= NSProcessInfo.processInfo.processorCount * 105.)
            [ranked addObject:@{@"key":key,@"app":app,@"cpu":@(round(pct*10)/10)}];
    }
    _tick = now;
    _previous = current;
    [ranked sortUsingComparator:^NSComparisonResult(NSDictionary *a, NSDictionary *b) {
        return [b[@"cpu"] compare:a[@"cpu"]];
    }];
    NSMutableArray *results = [NSMutableArray array];
    NSMutableDictionary *icons = [NSMutableDictionary dictionary];
    for (NSDictionary *row in ranked) {
        NSRunningApplication *app = row[@"app"];
        if (!app.localizedName.length) continue;
        NSString *key = row[@"key"];
        icons[key] = _icons[key] ?: smallIcon(app.icon);
        [results addObject:@{@"name":app.localizedName,@"cpu":row[@"cpu"],@"icon":icons[key]}];
        if (results.count == 2) break;
    }
    _icons = icons;
    return valid ? [results copy] : nil;
}
@end
