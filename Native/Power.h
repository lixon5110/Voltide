#import <Foundation/Foundation.h>
#import "VTLanguage.h"

NSDictionary *VTReadPower(void);
NSDictionary *VTDevice(void);
NSString *VTService(void);
NSString *VTExchange(NSString *service, NSString *method, NSString *endpoint, NSString *payload);
NSString *VTJSON(id value);
id VTParse(NSString *text);

// Use one instance on its own serial queue. It never contacts a daemon.
@interface VTLiveMeter : NSObject
- (NSDictionary *)read;
- (void)invalidate;
- (NSDictionary *)electric:(NSDictionary *)properties;
@end

NSString *VTMenuTitle(NSDictionary *state, NSDictionary *meter);
NSString *VTMeterTooltip(NSDictionary *state, NSDictionary *meter, VTLanguage language);
#ifdef VT_RUNTIME_TEST
NSDictionary *VTTestMeterSource(NSDictionary *raw, NSDictionary *source);
#endif
#if defined(VT_RUNTIME_TEST) || defined(VT_UI_TEST)
NSDictionary *VTTestPower(NSDictionary *registry, NSArray<NSDictionary *> *sources);
#endif

// Main-thread, bounded, RAM-only samples. No persisted history or controls.
@interface VTTrace : NSObject
- (NSArray *)append:(NSDictionary *)frame time:(long long)milliseconds interval:(NSInteger)seconds;
- (NSArray<NSArray *> *)rowsForMinutes:(NSInteger)minutes;
- (void)interrupt;
- (void)clear;
@end
NSString *VTTraceCSV(NSArray<NSArray *> *rows);
