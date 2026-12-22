#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>

// Run only on the clean, ephemeral macOS build host. This launches the app
// copied from the mounted disk image, without a test harness or service.
static BOOL hasMainWindow(pid_t pid) {
    NSArray *windows = CFBridgingRelease(CGWindowListCopyWindowInfo(
        kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements,kCGNullWindowID));
    for (NSDictionary *entry in windows) {
        if ([entry[(__bridge NSString *)kCGWindowOwnerPID] intValue] != pid) continue;
        NSDictionary *bounds = entry[(__bridge NSString *)kCGWindowBounds];
        if ([bounds[@"Width"] doubleValue] >= 630 && [bounds[@"Height"] doubleValue] >= 500) return YES;
    }
    return NO;
}

static void pump(void) {
    [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.15]];
}

int main(int argc, char **argv) {
    @autoreleasepool {
        NSDictionary *env = NSProcessInfo.processInfo.environment;
        if (argc!=2 || ![env[@"RUNNER_ENVIRONMENT"] isEqual:@"github-hosted"] ||
            ![env[@"GITHUB_ACTIONS"] isEqual:@"true"]) return 2;
        for (NSString *path in @[@"/var/run/batt.sock",
             @"/Library/LaunchDaemons/io.github.lixon5110.Voltide.batt.plist",
             [@"~/Library/Application Support/Voltide/state.json" stringByExpandingTildeInPath]]) {
            if ([NSFileManager.defaultManager fileExistsAtPath:path]) return 3;
        }
        [NSApplication.sharedApplication setActivationPolicy:NSApplicationActivationPolicyProhibited];
        NSTask *task = [NSTask new];
        task.executableURL = [NSURL fileURLWithPath:[NSString stringWithUTF8String:argv[1]]];
        NSError *error = nil;
        if (![task launchAndReturnError:&error]) { NSLog(@"Launch failed: %@",error); return 4; }
        pid_t pid = task.processIdentifier;
        NSDate *until = [NSDate dateWithTimeIntervalSinceNow:25];
        NSRunningApplication *app = nil;
        int seen = 0;
        while (task.isRunning && until.timeIntervalSinceNow > 0 && seen < 12) {
            pump();
            app = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
            if ([app.bundleIdentifier isEqual:@"io.github.lixon5110.Voltide"] &&
                app.finishedLaunching && hasMainWindow(pid)) seen++;
        }
        BOOL ok = (seen == 12) && task.isRunning;
        NSLog(@"Retail application launched with visible window: %@",ok?@"YES":@"NO");
        if (task.isRunning) {
            [app terminate];
            until = [NSDate dateWithTimeIntervalSinceNow:10];
            while (task.isRunning && until.timeIntervalSinceNow > 0) pump();
        }
        if (task.isRunning) { [task terminate]; return 5; }
        if (!ok || task.terminationStatus != 0) return 6;
        NSLog(@"Standard quit completed without a charging service.");
        return 0;
    }
}
