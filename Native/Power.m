#import "Power.h"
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
    out[@"present"] = @([num(ps[@kIOPSIsPresentKey]) ?: num(r[@"BatteryInstalled"])
                           ?: @(ps.count > 0 || r.count > 0) boolValue]);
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
    out[@"cycles"] = num(r[@"CycleCount"]);
    out[@"adapter"] = num(adapter[@"Watts"]);
    out[@"minutes"] = num(ps[[out[@"charging"] boolValue] ? @kIOPSTimeToFullChargeKey : @kIOPSTimeToEmptyKey]);
    NSNumber *currentIn = num(power[@"SystemCurrentIn"]);
    NSNumber *voltageIn = num(power[@"SystemVoltageIn"]);
    out[@"loadMilliwatts"] = num(power[@"SystemLoad"]);
    out[@"inputMilliwatts"] = num(power[@"SystemPowerIn"]);
    if (![out[@"inputMilliwatts"] doubleValue] && currentIn && voltageIn)
        out[@"inputMilliwatts"] = @(currentIn.doubleValue * voltageIn.doubleValue / 1000.0);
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
             @"zh":@([NSLocale.preferredLanguages.firstObject hasPrefix:@"zh"]),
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
