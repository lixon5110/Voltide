#import <Foundation/Foundation.h>

NSDictionary *VTReadPower(void);
NSDictionary *VTDevice(void);
NSString *VTService(void);
NSString *VTExchange(NSString *service, NSString *method, NSString *endpoint, NSString *payload);
NSString *VTJSON(id value);
id VTParse(NSString *text);
