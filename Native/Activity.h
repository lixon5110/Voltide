#import <AppKit/AppKit.h>

// Foreground-capable applications only. CPU time is not attributed watts.
@interface VTActivity : NSObject
@property (readonly, copy) NSArray *leaders;
- (void)sampleIfDue:(void (^)(NSArray *rows))deliver;
- (void)clear;
@end
