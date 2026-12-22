#import <Foundation/Foundation.h>

NSDictionary *VTReadPower(void);
NSDictionary *VTDevice(void);
NSString *VTService(void);
NSString *VTExchange(NSString *service, NSString *method, NSString *endpoint, NSString *payload);
NSString *VTJSON(id value);
id VTParse(NSString *text);

// Use one instance on its own serial queue. It never contacts a daemon.
@interface VTLiveMeter : NSObject
- (NSDictionary *)read;
- (NSDictionary *)electric:(NSDictionary *)properties;
@end

NSString *VTMenuTitle(NSDictionary *state, NSDictionary *meter);
NSString *VTMeterTooltip(NSDictionary *state, NSDictionary *meter, BOOL chinese);
