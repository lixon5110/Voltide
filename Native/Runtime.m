#import "Runtime.h"
#import "Power.h"
#import "ServiceScripts.h"
#import <JavaScriptCore/JavaScriptCore.h>

@interface VTRuntime ()
@property (strong) JSContext *context;
@property (copy) NSString *service;
@end

@implementation VTRuntime

- (instancetype)init {
    self = [super init];
    if (!self) return nil;
    NSFileManager *fm = NSFileManager.defaultManager;
#ifdef VT_RUNTIME_TEST
    NSString *root = NSProcessInfo.processInfo.environment[@"VT_TEST_ROOT"];
    if (!root.length) return nil;
    NSURL *directory = [NSURL fileURLWithPath:root isDirectory:YES];
    NSURL *url = [NSURL fileURLWithPath:@"Core/engine.js"];
#else
    NSURL *url = [NSBundle.mainBundle URLForResource:@"engine" withExtension:@"js"];
    NSURL *directory = [[fm URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask]
                         .firstObject URLByAppendingPathComponent:@"Voltide" isDirectory:YES];
#endif
    [fm createDirectoryAtURL:directory withIntermediateDirectories:YES
                  attributes:@{NSFilePosixPermissions:@0700} error:nil];
    NSURL *file = [directory URLByAppendingPathComponent:@"state.json"];
    NSString *saved = [NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:nil];
    JSContext *ctx = [[JSContext alloc] init];
    self.context = ctx;
    ctx.exceptionHandler = ^(JSContext *context, JSValue *exception) {
        NSLog(@"Voltide engine error at line %@: %@",exception[@"line"],exception[@"message"]);
        context.exception = exception;
    };
    __weak VTRuntime *weakSelf = self;
    ctx[@"transport"] = ^NSString *(NSString *method, NSString *path, NSString *body) {
        return VTExchange(weakSelf.service, method, path, body);
    };
    ctx[@"saveState"] = ^BOOL(NSString *text) {
        return [text writeToURL:file atomically:YES encoding:NSUTF8StringEncoding error:nil];
    };
    ctx[@"edition"] = VTBundleLanguage();
    ctx[@"initialState"] = VTParse(saved) ? saved : @"null";
    NSString *code = url ? [NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:nil] : nil;
    if (!code.length) return nil;
    [ctx evaluateScript:code withSourceURL:url];
    JSValue *setup = [ctx evaluateScript:
        @"const step = Voltide.create(JSON.parse(initialState),"
          "(method,path,body) => JSON.parse(transport(method,path,body == null ? '' : JSON.stringify(body))),"
          "m => !!saveState(JSON.stringify(m)), edition);"
          "globalThis.runStep = raw => JSON.stringify(step(JSON.parse(raw)));"
          "true;"];
    if (!setup.toBool) return nil;
    return self;
}

- (NSDictionary *)step:(NSDictionary *)action host:(NSDictionary *)host {
#ifdef VT_RUNTIME_TEST
    self.service = @"missing";
#else
    self.service = VTService();
#endif
    NSDictionary *input = @{@"action":action, @"host":host,
        @"now":@((long long)(NSDate.date.timeIntervalSince1970 * 1000.0)),
        @"hardware":VTReadPower(), @"service":self.service};
    JSValue *result = [self.context[@"runStep"] callWithArguments:@[VTJSON(input)]];
    id state = VTParse(result.toString);
    return [state isKindOfClass:NSDictionary.class] ? state : nil;
}

- (NSString *)changeInstallation:(BOOL)install {
    // The only privileged actions are fixed scripts compiled into the binary.
    // The web view cannot supply script text, a path, an argument, or a URL.
    NSString *program = [NSString stringWithUTF8String:install ? VT_install : VT_uninstall];
    NSString *script = @"on run argv\n"
        "set job to item 1 of argv\n"
        "try\n"
        "do shell script (\"/usr/bin/env -i PATH=/usr/bin:/bin:/usr/sbin:/sbin HOME=/var/root /bin/sh -c \" & quoted form of job) with administrator privileges\n"
        "return \"0\"\n"
        "on error errText number errCode\n"
        "return errCode as text\n"
        "end try\n"
        "end run";
#ifdef VT_RUNTIME_TEST
    // Check syntax, never invoke the installer from the test binary.
    NSAppleScript *source = [[NSAppleScript alloc] initWithSource:script];
    NSDictionary *details = nil;
    BOOL valid = program.length && [source compileAndReturnError:&details];
    if (!valid) NSLog(@"Installer script syntax error: %@",details);
    return valid ? nil : @"invalid";
#else
    NSTask *job = [[NSTask alloc] init];
    job.executableURL = [NSURL fileURLWithPath:@"/usr/bin/osascript"];
    job.arguments = @[@"-e", script, program];
    job.standardInput = NSFileHandle.fileHandleWithNullDevice;
    NSPipe *output = [NSPipe pipe];
    job.standardOutput = output;
    job.standardError = NSFileHandle.fileHandleWithNullDevice;
    NSString *fallback = install ? @"installFailed" : @"removeFailed";
    if (![job launchAndReturnError:nil]) return fallback;
    NSData *data = [output.fileHandleForReading readDataToEndOfFile];
    [job waitUntilExit];
    if (job.terminationStatus != 0 || !data.length) return fallback;
    NSString *reply = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    NSString *code = [reply stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
    if ([code isEqual:@"0"]) return nil;
    if ([code isEqual:@"-128"]) return @"cancelled";
    if (!install || !code.length) return fallback;
    NSDictionary *issues = @{@"10":@"serviceExists", @"12":@"serviceUnavailable",
        @"61":@"serviceDownload", @"62":@"serviceChecksum", @"64":@"serviceStart"};
    return issues[code] ?: fallback;
#endif
}
@end
