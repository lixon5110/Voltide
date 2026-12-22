#import <Foundation/Foundation.h>

@interface VTRuntime : NSObject
// Invoke only from the serial power queue.
- (NSDictionary *)step:(NSDictionary *)action host:(NSDictionary *)host;
- (BOOL)changeInstallation:(BOOL)install;
@end
