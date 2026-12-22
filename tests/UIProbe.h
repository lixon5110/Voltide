#import <WebKit/WebKit.h>
typedef WKWebView *(^VTProbeView)(NSDictionary *sample, BOOL panel);
void VTStartProbe(VTProbeView show);
