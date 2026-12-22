#import <Foundation/Foundation.h>

@interface VTRuntime : NSObject
// Invoke only from the serial power queue.
- (NSDictionary *)step:(NSDictionary *)action host:(NSDictionary *)host;
// Returns nil on success, otherwise a fixed localization key for the UI.
- (NSString *)changeInstallation:(BOOL)install;
@end
