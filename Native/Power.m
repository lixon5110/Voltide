#import "Power.h"
#import <JavaScriptCore/JavaScriptCore.h>
#import "LocalHTTP.h"
#import <IOKit/IOKitLib.h>
#import <IOKit/ps/IOPowerSources.h>
#import <IOKit/ps/IOPSKeys.h>
#include <sys/stat.h>
#include <sys/sysctl.h>
#include <unistd.h>

NSString *VTJSON(id value) {
    NSData *data = [NSJSONSerialization dataWithJSONObject:value ?: NSNull.null
                                                  options:NSJSONWritingFragmentsAllowed error:nil];
    return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] ?: @"null";
}

id VTParse(NSString *text) {
    NSData *data = [text dataUsingEncoding:NSUTF8StringEncoding];
    return data ? [NSJSONSerialization JSONObjectWithData:data options:NSJSONReadingFragmentsAllowed error:nil] : nil;
}

static NSDictionary *registry(NSString *name) {
    io_service_t service = IOServiceGetMatchingService(kIOMainPortDefault, IOServiceMatching(name.UTF8String));
    if (!service) return @{};
    CFMutableDictionaryRef props = NULL;
    kern_return_t result = IORegistryEntryCreateCFProperties(service, &props, kCFAllocatorDefault, 0);
    IOObjectRelease(service);
    if (result != KERN_SUCCESS || !props) return @{};
    return CFBridgingRelease(props);
}

static NSDictionary *powerSource(void) {
    id info = CFBridgingRelease(IOPSCopyPowerSourcesInfo());
    if (!info) return @{};
    NSArray *sources = CFBridgingRelease(IOPSCopyPowerSourcesList((__bridge CFTypeRef)info));
    for (id source in sources) {
        NSDictionary *d = (__bridge NSDictionary *)IOPSGetPowerSourceDescription(
            (__bridge CFTypeRef)info, (__bridge CFTypeRef)source);
        if ([d[@kIOPSTypeKey] isEqual:@kIOPSInternalBatteryType]) return [d copy];
    }
    return @{};
}

static NSDictionary *dict(id val) { return [val isKindOfClass:NSDictionary.class] ? val : @{}; }
static NSNumber *num(id val) { return [val isKindOfClass:NSNumber.class] ? val : nil; }

// AppleSmartBattery has the instantaneous values on newer machines. IOPS
// also publishes pack mV and signed mA for internal batteries on older Macs.
// A zero current (e.g. while holding a limit) is a valid measurement.
static BOOL validVoltage(NSNumber *mv) {
    return mv && mv.doubleValue >= 1000 && mv.doubleValue <= 30000;
}
static BOOL validCurrent(NSNumber *ma) {
    return ma && ma.intValue >= -50000 && ma.intValue <= 50000;
}
static void fillFromSource(NSMutableDictionary *out, NSDictionary *ps) {
    if ((out[@"present"] && ![out[@"present"] boolValue]) ||
        (ps[@kIOPSIsPresentKey] && ![ps[@kIOPSIsPresentKey] boolValue])) return;
    NSNumber *mv = num(ps[@kIOPSVoltageKey]);
    if (!validVoltage(out[@"millivolts"]) && validVoltage(mv)) out[@"millivolts"] = mv;
    NSNumber *ma = num(ps[@kIOPSCurrentKey]);
    if (!validCurrent(out[@"instantMilliamps"]) && !validCurrent(out[@"milliamps"]) && validCurrent(ma))
        out[@"milliamps"] = @(ma.intValue);
    if (!out[@"plugged"] && ps[@kIOPSPowerSourceStateKey])
        out[@"plugged"] = @([ps[@kIOPSPowerSourceStateKey] isEqual:@kIOPSACPowerValue]);
}
#ifdef VT_RUNTIME_TEST
NSDictionary *VTTestMeterSource(NSDictionary *raw, NSDictionary *source) {
    NSMutableDictionary *out = [raw mutableCopy];
    fillFromSource(out,source);
    return out;
}
#endif

static BOOL lidClosed(void) {
    io_service_t root = IOServiceGetMatchingService(kIOMainPortDefault, IOServiceMatching("IOPMrootDomain"));
    if (!root) return NO;
    id value = CFBridgingRelease(IORegistryEntryCreateCFProperty(root,CFSTR("AppleClamshellState"),kCFAllocatorDefault,0));
    IOObjectRelease(root);
    return num(value).boolValue;
}

NSDictionary *VTReadPower(void) {
    NSDictionary *ps = powerSource();
    NSDictionary *r = registry(@"AppleSmartBattery");
    NSDictionary *cell = dict(r[@"BatteryData"]);
    NSDictionary *power = dict(r[@"PowerTelemetryData"]);
    NSDictionary *adapter = dict(r[@"AdapterDetails"]);
    NSMutableDictionary *out = [NSMutableDictionary dictionary];
    NSNumber *installed = num(r[@"BatteryInstalled"]), *visible = num(ps[@kIOPSIsPresentKey]);
    out[@"present"] = @((ps.count || r.count) && (!installed || installed.boolValue) &&
                         (!visible || visible.boolValue));
    out[@"charging"] = @([num(ps[@kIOPSIsChargingKey]) ?: num(r[@"IsCharging"]) boolValue]);
    out[@"full"] = @([num(r[@"FullyCharged"]) boolValue]);
    out[@"plugged"] = ps[@kIOPSPowerSourceStateKey] ? @([ps[@kIOPSPowerSourceStateKey] isEqual:@kIOPSACPowerValue])
        : @([num(r[@"ExternalConnected"]) boolValue]);
    out[@"lidClosed"] = @(lidClosed());
    double max = [num(ps[@kIOPSMaxCapacityKey]) doubleValue];
    if (max > 0 && num(ps[@kIOPSCurrentCapacityKey]))
        out[@"percent"] = @(100.0 * [ps[@kIOPSCurrentCapacityKey] doubleValue] / max);
    out[@"current"] = num(r[@"CurrentCapacity"]);
    out[@"max"] = num(r[@"MaxCapacity"]);
    out[@"rawMax"] = num(r[@"AppleRawMaxCapacity"]) ?: num(cell[@"AppleRawMaxCapacity"]);
    out[@"rawCurrent"] = num(r[@"AppleRawCurrentCapacity"]);
    out[@"nominal"] = num(r[@"NominalChargeCapacity"]) ?: num(cell[@"NominalChargeCapacity"]);
    out[@"design"] = num(r[@"DesignCapacity"]) ?: num(cell[@"DesignCapacity"]);
    out[@"temp"] = num(r[@"Temperature"]);
    out[@"millivolts"] = num(r[@"Voltage"]);
    NSNumber *amps = num(r[@"Amperage"]) ?: num(r[@"InstantAmperage"]);
    if (amps) out[@"milliamps"] = @(amps.intValue);
    NSNumber *instant = num(r[@"InstantAmperage"]);
    if (instant) out[@"instantMilliamps"] = @(instant.intValue);
    fillFromSource(out,ps);
    out[@"cycles"] = num(r[@"CycleCount"]);
    out[@"adapter"] = num(adapter[@"Watts"]);
    out[@"minutes"] = num(ps[[out[@"charging"] boolValue] ? @kIOPSTimeToFullChargeKey : @kIOPSTimeToEmptyKey]);
    NSNumber *currentIn = num(power[@"SystemCurrentIn"]);
    NSNumber *voltageIn = num(power[@"SystemVoltageIn"]);
    out[@"loadMilliwatts"] = num(power[@"SystemLoad"]);
    out[@"inputMilliwatts"] = num(power[@"SystemPowerIn"]);
    out[@"inputMillivolts"] = voltageIn;
    out[@"inputMilliamps"] = currentIn;
    return out;
}

static NSString *sysString(const char *key) {
    char buf[256] = {0};
    size_t len = sizeof(buf);
    if (sysctlbyname(key, buf, &len, NULL, 0)) return @"";
    buf[sizeof(buf)-1] = 0;
    return [NSString stringWithUTF8String:buf] ?: @"";
}

static BOOL isAppleSilicon(void) {
    int value = 0;
    size_t size = sizeof(value);
    return !sysctlbyname("hw.optional.arm64", &value, &size, NULL, 0) && value == 1;
}

NSDictionary *VTDevice(void) {
    NSOperatingSystemVersion v = NSProcessInfo.processInfo.operatingSystemVersion;
    NSString *model = sysString("hw.model");
    NSString *chip = sysString("machdep.cpu.brand_string");
    NSString *device = @"Mac";
    if ([model hasPrefix:@"MacBookPro"]) device = @"MacBook Pro";
    else if ([model hasPrefix:@"MacBookAir"]) device = @"MacBook Air";
    else if ([model hasPrefix:@"MacBook"]) device = @"MacBook";
    else if (isAppleSilicon()) {
        io_registry_entry_t product = IORegistryEntryFromPath(kIOMainPortDefault, "IODeviceTree:/product");
        if (product) {
            id name = CFBridgingRelease(IORegistryEntryCreateCFProperty(product,CFSTR("product-name"),kCFAllocatorDefault,0));
            IOObjectRelease(product);
            if ([name isKindOfClass:NSData.class]) name = [[NSString alloc] initWithData:name encoding:NSUTF8StringEncoding];
            if ([name isKindOfClass:NSString.class]) {
                if ([name hasPrefix:@"MacBook Pro"]) device = @"MacBook Pro";
                else if ([name hasPrefix:@"MacBook Air"]) device = @"MacBook Air";
                else if ([name hasPrefix:@"MacBook Neo"]) device = @"MacBook Neo";
            }
        }
    }
    return @{@"model":model, @"device":device, @"chip":chip, @"silicon":@(isAppleSilicon()),
             @"os":[NSString stringWithFormat:@"macOS %ld.%ld.%ld",v.majorVersion,v.minorVersion,v.patchVersion],
             @"systemLanguage":VTSystemLanguage(NSLocale.preferredLanguages),
             @"version":[NSBundle.mainBundle objectForInfoDictionaryKey:@"CFBundleShortVersionString"] ?: @"dev"};
}

NSString *VTService(void) {
    if (!isAppleSilicon()) return @"intel";
    BOOL installed = [NSFileManager.defaultManager fileExistsAtPath:
        @"/Library/LaunchDaemons/io.github.lixon5110.Voltide.batt.plist"];
    const char *path = installed ? VT_MANAGED_SOCKET : VT_EXTERNAL_SOCKET;
    struct stat st;
    if (lstat(path, &st)) {
        if (errno == EACCES) return @"denied";
        return installed ? @"offline" : @"missing";
    }
    if (!S_ISSOCK(st.st_mode) || st.st_uid != 0 || access(path, W_OK)) return @"denied";
    return installed ? @"managed" : @"external";
}

NSString *VTExchange(NSString *service, NSString *method, NSString *endpoint, NSString *payload) {
    const char *socket = [service isEqual:@"managed"] ? VT_MANAGED_SOCKET :
        [service isEqual:@"external"] ? VT_EXTERNAL_SOCKET : NULL;
    VTReply reply = {0};
    BOOL ok = VTRequest(socket, method.UTF8String, endpoint.UTF8String, payload.UTF8String, &reply);
    if (!ok) return VTJSON(@{@"ok":@NO, @"error":reply.status == 404 ? @"version" :
        reply.status >= 400 ? @"rejected" : @"connection"});
    NSString *text = [[NSString alloc] initWithBytes:reply.bytes length:reply.size encoding:NSUTF8StringEncoding];
    id data = VTParse(text);
    if (!data) return VTJSON(@{@"ok":@NO,@"error":@"protocol"});
    return VTJSON(@{@"ok":@YES,@"data":data});
}

// Sampling a few registry properties is independent of the 15 s policy cycle.
// Reusing the registry entry keeps the one-second path small. Reconnect when
// the service goes away, for example after a hardware or sleep transition.
static id liveValue(io_registry_entry_t entry, CFStringRef key) {
    return CFBridgingRelease(IORegistryEntryCreateCFProperty(entry,key,kCFAllocatorDefault,0));
}

@implementation VTLiveMeter {
    io_service_t _battery;
    JSValue *_convert;
}
- (instancetype)init {
    self = [super init];
    if (!self) return nil;
#ifdef VT_RUNTIME_TEST
    NSURL *url = [NSURL fileURLWithPath:@"Core/engine.js"];
#else
    NSURL *url = [NSBundle.mainBundle URLForResource:@"engine" withExtension:@"js"];
#endif
    NSString *source = url ? [NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:nil] : nil;
    if (!source.length) return nil;
    JSContext *context = [JSContext new];
    [context evaluateScript:source withSourceURL:url];
    _convert = context[@"Voltide"][@"electric"];
    if (context.exception || !_convert || _convert.isUndefined) return nil;
    return self;
}
- (void)dealloc {
    if (_battery) IOObjectRelease(_battery);
}
- (NSDictionary *)electric:(NSDictionary *)properties {
    NSDictionary *frame = [[_convert callWithArguments:@[properties ?: @{}]] toDictionary];
    return [frame[@"labels"] isKindOfClass:NSDictionary.class] ? frame : nil;
}
- (NSDictionary *)read {
    if (!_battery) _battery = IOServiceGetMatchingService(kIOMainPortDefault, IOServiceMatching("AppleSmartBattery"));
    NSMutableDictionary *raw = [NSMutableDictionary dictionary];
    NSNumber *installed = _battery ? num(liveValue(_battery, CFSTR("BatteryInstalled"))) : nil;
    NSNumber *mv = _battery ? num(liveValue(_battery, CFSTR("Voltage"))) : nil;
    if (!_battery || (installed && !installed.boolValue) || (!installed && !mv)) {
        if (_battery) IOObjectRelease(_battery);
        _battery = IO_OBJECT_NULL;
        if (!installed) fillFromSource(raw,powerSource());
        return [self electric:raw];
    }
    raw[@"millivolts"] = mv;
    NSNumber *now = num(liveValue(_battery,CFSTR("InstantAmperage")));
    if (validCurrent(now)) raw[@"instantMilliamps"] = @(now.intValue);
    else {
        NSNumber *ma = num(liveValue(_battery,CFSTR("Amperage")));
        if (validCurrent(ma)) raw[@"milliamps"] = @(ma.intValue);
    }
    NSNumber *external = num(liveValue(_battery,CFSTR("ExternalConnected")));
    if (external) raw[@"plugged"] = @(external.boolValue);
    if (!validVoltage(mv) || (!raw[@"instantMilliamps"] && !raw[@"milliamps"]) || !external)
        fillFromSource(raw,powerSource());
    NSDictionary *power = dict(liveValue(_battery,CFSTR("PowerTelemetryData")));
    if (!raw[@"plugged"]) raw[@"plugged"] = @([num(power[@"SystemPowerIn"]) doubleValue] > 0);
    raw[@"loadMilliwatts"] = num(power[@"SystemLoad"]);
    raw[@"inputMilliwatts"] = num(power[@"SystemPowerIn"]);
    raw[@"inputMillivolts"] = num(power[@"SystemVoltageIn"]);
    raw[@"inputMilliamps"] = num(power[@"SystemCurrentIn"]);
    return [self electric:raw];
}
@end

static NSString *levelLabel(NSDictionary *state) {
    NSDictionary *b = state[@"b"];
    return [b[@"present"] boolValue] && num(b[@"percent"]) ? [NSString stringWithFormat:@"%@%%",b[@"percent"]] : @"—";
}
NSString *VTMenuTitle(NSDictionary *state, NSDictionary *meter) {
    NSDictionary *prefs = state[@"prefs"];
    NSString *style = prefs[@"statusStyle"] ?: @"live";
    if ([style isEqual:@"icon"]) return @"";
    if ([style isEqual:@"both"] || [style isEqual:@"percent"]) return levelLabel(state);
    NSDictionary *labels = dict((meter ?: state[@"b"])[@"labels"]);
    NSString *line = labels[style] ?: labels[@"live"] ?: @"— V  — W";
    if ([style isEqual:@"live"] && labels[@"liveZh"]) {
        VTLanguage language = VTLanguageFor(prefs,state[@"host"]);
        line = VTText(language,labels[@"liveZh"],line,labels[@"liveJa"] ?: line);
    }
    if ([prefs[@"showLevel"] boolValue])
        return [NSString stringWithFormat:@"%@  %@",levelLabel(state),line];
    return line;
}
NSString *VTMeterTooltip(NSDictionary *state, NSDictionary *meter, VTLanguage language) {
    NSDictionary *m = meter ?: state[@"b"];
    NSDictionary *labels = dict(m[@"labels"]);
    NSNumber *ma = num(m[@"current"]);
    NSString *current = ma ? [NSString stringWithFormat:@"%+.2f A",ma.doubleValue/1000.] : @"— A";
    NSString *title = [NSString stringWithFormat:@"Voltide   %@\n%@   %@   %@\n%@   %@\n%@   %@",
        levelLabel(state),VTText(language,@"电池",@"Battery",@"バッテリー"),labels[@"battery"] ?: @"—",current,
        VTText(language,@"系统功耗",@"System",@"消費電力"),labels[@"load"] ?: @"—",
        VTText(language,@"适配器输入",@"Adapter",@"アダプタ入力"),labels[@"adapter"] ?: @"—"];
    if ([m[@"estimatedLoad"] boolValue])
        return [title stringByAppendingString:VTText(language,@"\n≈ 为估算值",@"\n≈ is an estimate",@"\n≈ は推定値です")];
    return title;
}
