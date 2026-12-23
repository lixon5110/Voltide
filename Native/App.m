#import <AppKit/AppKit.h>
#import <WebKit/WebKit.h>
#import <ServiceManagement/ServiceManagement.h>
#import <UserNotifications/UserNotifications.h>
#import <IOKit/ps/IOPowerSources.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import <curl/curl.h>
#import "Power.h"
#import "Activity.h"
#import "Runtime.h"

#ifdef VT_UI_TEST
#import "UIProbe.h"
#endif

// macOS WebKit's underPageBackgroundColor affects overscroll, but the
// document can still draw an opaque backing over the AppKit material.
// This optional WebKit SPI is checked at runtime. When unavailable we
// leave WebKit alone and use the opaque fallback artwork from the preview.
@protocol VTTransparentConfiguration <NSObject>
- (void)_setDrawsBackground:(BOOL)draws;
- (BOOL)_drawsBackground;
@end

// Runtime lookup keeps the same binary usable on pre-Tahoe systems and
// makes the new system material available even when built against an older SDK.
@protocol VTGlassSurface <NSObject>
@property CGFloat cornerRadius;
@property (strong) NSView *contentView;
@end

static NSView *glassPanel(NSRect rect, NSView *child, BOOL popover) {
    NSView *surface = nil;
    if (@available(macOS 26.0, *)) {
        Class glass = NSClassFromString(@"NSGlassEffectView");
        if (glass && [glass isSubclassOfClass:NSView.class] &&
            [glass instancesRespondToSelector:@selector(setCornerRadius:)] &&
            [glass instancesRespondToSelector:@selector(setContentView:)]) {
            NSView<VTGlassSurface> *pane = [[glass alloc] initWithFrame:rect];
            pane.cornerRadius = popover ? 24 : 20;
            pane.contentView = child ?: [[NSView alloc] initWithFrame:pane.bounds];
            surface = pane;
        }
    }
    if (!surface) {
        NSVisualEffectView *frost = [[NSVisualEffectView alloc] initWithFrame:rect];
        frost.material = popover ? NSVisualEffectMaterialPopover : NSVisualEffectMaterialSidebar;
        frost.state = NSVisualEffectStateActive;
        frost.blendingMode = NSVisualEffectBlendingModeBehindWindow;
        frost.wantsLayer = YES;
        frost.layer.cornerRadius = popover ? 24 : 20;
        frost.layer.masksToBounds = YES;
        if (child) [frost addSubview:child];
        surface = frost;
    }
#ifdef VT_UI_TEST
    NSLog(@"%@ uses %@",popover ? @"Popover" : @"Sidebar", NSStringFromClass(surface.class));
    if (@available(macOS 26.0, *)) {
        if (![surface isKindOfClass:NSClassFromString(@"NSGlassEffectView")]) {
            NSLog(@"System glass unavailable on macOS 26.");
            exit(1);
        }
    }
#endif
    if (child) {
        child.frame = surface.bounds;
        child.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    }
    return surface;
}

@interface VTBackdrop : NSVisualEffectView
@property (strong) NSView *sidebar;
@end
@implementation VTBackdrop
- (void)layout {
    [super layout];
    CGFloat width = NSWidth(self.bounds) < 800 ? 54 : 186;
    self.sidebar.frame = NSMakeRect(8,8,width,MAX(0,NSHeight(self.bounds)-16));
}
@end

static void *VTAppearanceContext = &VTAppearanceContext;

@interface Voltide : NSObject <NSApplicationDelegate,NSWindowDelegate,NSPopoverDelegate,WKNavigationDelegate,WKScriptMessageHandler,UNUserNotificationCenterDelegate>
@property (strong) NSWindow *window;
@property (strong) NSStatusItem *item;
@property (strong) NSPopover *popover;
@property (strong) WKWebView *main;
@property (strong) WKWebView *quick;
@property (strong) NSURL *entry;
@property (strong) NSDictionary *model;
@property (strong) NSDictionary *device;
@property (strong) NSTimer *timer;
@property (strong) NSTimer *meterTimer;
@property (strong) dispatch_queue_t meterQueue;
@property (strong) VTLiveMeter *meter;
@property (copy) NSDictionary *live;
@property (strong) VTTrace *trace;
@property (strong) VTActivity *activity;
@property (copy) NSString *currentPage;
@property BOOL controlOpen;
@property BOOL reading, screensAsleep, retryPending;
@property NSUInteger meterEpoch;
@property (strong) VTRuntime *runtime;
@property (strong) dispatch_queue_t queue;
@property (copy) NSString *pendingPage;
@property BOOL mainReady, quickReady, quitting, installing, polling, loginLaunch;
@property CFRunLoopSourceRef powerSource;
- (void)sample;
- (void)readMeter;
- (void)updateMeterTimer;
- (void)updateMeterText;
- (void)open:(NSString *)page;
@end

#ifndef VT_UI_TEST
static void powerChanged(void *ref) {
    Voltide *app = (__bridge Voltide *)ref;
    [app readMeter];
    [app sample];
}
#endif

@implementation Voltide

- (VTLanguage)language {
    return VTLanguageFor(self.model[@"prefs"],self.model[@"host"] ?: self.device);
}

#define LANG(cn,en,ja) VTText(self.language,@cn,@en,@ja)

// The panel can inherit the menu bar's material rather than the active
// window's. Resolve both from the application, even with the window closed.
- (NSDictionary *)displayOptions {
    NSWorkspace *ws = NSWorkspace.sharedWorkspace;
    NSAppearanceName best = [NSApp.effectiveAppearance bestMatchFromAppearancesWithNames:
        @[NSAppearanceNameAqua, NSAppearanceNameDarkAqua]];
    return @{@"dark":@([best isEqual:NSAppearanceNameDarkAqua]),
             @"solid":@(ws.accessibilityDisplayShouldReduceTransparency),
             @"contrast":@(ws.accessibilityDisplayShouldIncreaseContrast)};
}

- (void)syncDisplay:(NSNotification *)note {
    self.popover.appearance = NSApp.effectiveAppearance;
    NSDictionary *arguments = @{@"options":[self displayOptions]};
    void (^update)(WKWebView *) = ^(WKWebView *view) {
        [view callAsyncJavaScript:@"VoltideUI.display(options)" arguments:arguments inFrame:nil
                  inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
    };
    if (self.mainReady) update(self.main);
    if (self.quickReady) update(self.quick);
}

- (void)observeValueForKeyPath:(NSString *)keyPath ofObject:(id)object
                       change:(NSDictionary *)change context:(void *)context {
    if (context == VTAppearanceContext) {
        dispatch_async(dispatch_get_main_queue(), ^{ if (!self.quitting) [self syncDisplay:nil]; });
        return;
    }
    [super observeValueForKeyPath:keyPath ofObject:object change:change context:context];
}

- (void)setColorScheme:(NSString *)scheme {
    NSAppearanceName name = [scheme isEqual:@"dark"] ? NSAppearanceNameDarkAqua :
        [scheme isEqual:@"light"] ? NSAppearanceNameAqua : nil;
    if (name ? [NSApp.appearance.name isEqual:name] : NSApp.appearance == nil) return;
    NSApp.appearance = name ? [NSAppearance appearanceNamed:name] : nil;
}

- (void)applicationWillFinishLaunching:(NSNotification *)note {
#ifndef VT_UI_TEST
    // Use the previous explicit choice for the very first window frame.
    // The engine's persisted preferences take over at the first sample.
    [self setColorScheme:[NSUserDefaults.standardUserDefaults stringForKey:@"VTLastAppearance"]];
#endif
    NSAppleEventDescriptor *event = NSAppleEventManager.sharedAppleEventManager.currentAppleEvent;
    self.loginLaunch = event.eventID == kAEOpenApplication &&
        ([event paramDescriptorForKeyword:keyAELaunchedAsLogInItem] != nil ||
         [event paramDescriptorForKeyword:keyAEPropData].enumCodeValue == keyAELaunchedAsLogInItem);
}

- (void)applicationDidFinishLaunching:(NSNotification *)note {
    self.device = VTDevice();
    self.trace = [VTTrace new];
    self.activity = [VTActivity new];
    self.currentPage = @"overview";
    self.queue = dispatch_queue_create("io.github.lixon5110.Voltide.power", DISPATCH_QUEUE_SERIAL);
    self.entry = [NSBundle.mainBundle URLForResource:@"index" withExtension:@"html" subdirectory:@"UI"];
    if (!self.entry) { NSLog(@"Voltide UI is missing."); exit(2); }
    [self buildMenu];
    self.item = [NSStatusBar.systemStatusBar statusItemWithLength:NSVariableStatusItemLength];
    self.item.button.target = self;
    self.item.button.action = @selector(toggleMenu:);
    self.item.button.title = @"— V  — W";
    self.item.button.font = [NSFont monospacedDigitSystemFontOfSize:13 weight:NSFontWeightMedium];
    [self.item.button sendActionOn:NSEventMaskLeftMouseUp|NSEventMaskRightMouseUp];
    UNUserNotificationCenter.currentNotificationCenter.delegate = self;
    NSNotificationCenter *ws = NSWorkspace.sharedWorkspace.notificationCenter;
    [ws addObserver:self selector:@selector(willSleep:) name:NSWorkspaceWillSleepNotification object:nil];
    [ws addObserver:self selector:@selector(didWake:) name:NSWorkspaceDidWakeNotification object:nil];
    [ws addObserver:self selector:@selector(syncDisplay:) name:NSWorkspaceAccessibilityDisplayOptionsDidChangeNotification object:nil];
    [NSApp addObserver:self forKeyPath:@"effectiveAppearance" options:0 context:VTAppearanceContext];

#ifdef VT_UI_TEST
    [self open:@"overview"];
    VTStartProbe(^WKWebView *(NSDictionary *sample, BOOL panel) {
        if (panel && self.controlOpen) {
            [self.window performClose:nil];
            return nil;
        }
        if (!panel && !self.controlOpen) {
            [self open:@"overview"];
            return nil;
        }
        if (panel) {
            if (self.window.visible || NSApp.activationPolicy != NSApplicationActivationPolicyAccessory ||
                [self applicationShouldTerminateAfterLastWindowClosed:NSApp] || !self.item.button ||
                self.item.button.action != @selector(toggleMenu:)) {
                NSLog(@"Control window did not return to menu-only mode.");
                exit(1);
            }
            if (!self.quick) {
                NSLog(@"Closed window. Dock policy is accessory. Invoking the status item.");
                [self toggleMenu:nil];
                return nil;
            }
        } else if (!self.window.visible || NSApp.activationPolicy != NSApplicationActivationPolicyRegular) {
            NSLog(@"Open control window needs a Dock icon.");
            exit(1);
        }
        if (panel ? !self.quickReady : !self.mainReady) return nil;
        [self applyModel:sample];
        [self updateStatus];
        NSMenu *appMenu = [NSApp.mainMenu itemAtIndex:0].submenu;
        NSInteger index = [appMenu indexOfItemWithTarget:self andAction:@selector(settings:)];
        NSString *title = self.language == VTJapanese ? @"設定…" : self.language == VTChinese ? @"设置…" : @"Settings…";
        if (index < 0 || ![[appMenu itemAtIndex:index].title isEqual:title]) {
            NSLog(@"Incorrect menu localization. Expected %@", title);
            exit(1);
        }
        NSString *expected = sample[@"b"][@"labels"][@"battery"];
        if (![self.item.button.title isEqual:expected]) {
            NSLog(@"Unexpected status item text. Expected %@, got %@",expected,self.item.button.title);
            exit(1);
        }
        NSLog(@"Live NSStatusBarButton title %@",self.item.button.title);
        WKWebView *web = panel ? self.quick : self.main;
        [self present:web ack:@{}];
        return web;
    });
#else
    self.meterQueue = dispatch_queue_create("io.github.lixon5110.Voltide.meter", DISPATCH_QUEUE_SERIAL);
    [ws addObserver:self selector:@selector(screensOff:) name:NSWorkspaceScreensDidSleepNotification object:nil];
    [ws addObserver:self selector:@selector(screensOn:) name:NSWorkspaceScreensDidWakeNotification object:nil];
    [self updateMeterTimer];
    self.powerSource = IOPSNotificationCreateRunLoopSource(powerChanged, (__bridge void *)self);
    if (self.powerSource) CFRunLoopAddSource(CFRunLoopGetMain(), self.powerSource, kCFRunLoopCommonModes);
    self.timer = [NSTimer scheduledTimerWithTimeInterval:15 target:self selector:@selector(timerFired:) userInfo:nil repeats:YES];
    self.timer.tolerance = 2;
    if (!self.loginLaunch) [self open:@"overview"];
    [self sample];
#endif
}

- (void)applyModel:(NSDictionary *)model {
    VTLanguage previous = self.language;
    NSDictionary *before = self.model[@"b"], *after = model[@"b"];
    self.model = model;
    // A reading queued on the old power source cannot describe the new
    // source. Use the full snapshot until a new live reading arrives.
    if (before && ([before[@"present"] boolValue] != [after[@"present"] boolValue] ||
                   [before[@"plugged"] boolValue] != [after[@"plugged"] boolValue])) {
        [self resetMeterSource];
        if (![after[@"present"] boolValue]) [self.trace interrupt];
        else [self readMeter];
    }
    if (previous != self.language) [self buildMenu];
    if (![model[@"prefs"][@"showApps"] boolValue]) [self.activity clear];
#ifndef VT_UI_TEST
    // A normal policy poll is 15 s apart. Retry a missing level promptly,
    // without blocking the app or creating a second repeating timer.
    if ([model[@"b"][@"checking"] boolValue] && !self.retryPending && !self.screensAsleep && !self.quitting) {
        self.retryPending = YES;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            self.retryPending = NO;
            if (!self.screensAsleep && [self.model[@"b"][@"checking"] boolValue]) [self sample];
        });
    }
#endif
}

- (void)buildMenu {
    NSMenu *bar = [NSMenu new];
    NSMenu *app = [NSMenu new];
    NSMenuItem *root = [bar addItemWithTitle:@"Voltide" action:nil keyEquivalent:@""];
    root.submenu = app;
    [app addItemWithTitle:LANG("关于 Voltide","About Voltide","Voltideについて") action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [app addItem:NSMenuItem.separatorItem];
    [app addItemWithTitle:LANG("设置…","Settings…","設定…") action:@selector(settings:) keyEquivalent:@","].target = self;
    [app addItemWithTitle:LANG("隐藏 Voltide","Hide Voltide","Voltideを非表示") action:@selector(hide:) keyEquivalent:@"h"];
    [app addItemWithTitle:LANG("退出 Voltide","Quit Voltide","Voltideを終了") action:@selector(terminate:) keyEquivalent:@"q"];
    NSMenu *view = [[NSMenu alloc] initWithTitle:LANG("显示","View","表示")];
    [bar addItemWithTitle:view.title action:nil keyEquivalent:@""].submenu = view;
    NSArray *titles = self.language == VTJapanese ?
        @[@"ダッシュボード",@"充電管理",@"状態と履歴",@"充電スケジュール",@"バッテリーの調整",@"電力モニター",@"スリープ",@"クイック操作",@"ポップオーバー"] :
        self.language == VTChinese ? @[@"仪表盘",@"充电控制",@"健康与历史",@"充电计划",@"电池校准",@"功率监控",@"睡眠行为",@"快捷操作",@"菜单小窗"] :
        @[@"Dashboard",@"Charge Control",@"Health & History",@"Schedule",@"Calibration",@"Power Monitor",@"Sleep Behavior",@"Shortcuts",@"Popover"];
    for (NSInteger i=0; i<(NSInteger)titles.count; i++) {
        NSMenuItem *item = [view addItemWithTitle:titles[i] action:@selector(selectPage:)
                                   keyEquivalent:[@(i+1) stringValue]];
        item.tag = i;
        item.target = self;
    }
    [view addItem:NSMenuItem.separatorItem];
    [view addItemWithTitle:LANG("刷新","Refresh","更新") action:@selector(refresh:) keyEquivalent:@"r"].target = self;
    NSMenu *window = [[NSMenu alloc] initWithTitle:LANG("窗口","Window","ウインドウ")];
    [bar addItemWithTitle:window.title action:nil keyEquivalent:@""].submenu = window;
    [window addItemWithTitle:LANG("最小化","Minimize","しまう") action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [window addItemWithTitle:LANG("关闭窗口","Close Window","ウインドウを閉じる") action:@selector(performClose:) keyEquivalent:@"w"];
    NSApp.mainMenu = bar;
    NSApp.windowsMenu = window;
}

- (void)settings:(id)sender { [self open:@"settings"]; }
- (void)refresh:(id)sender {
    if (self.quitting || self.installing) return;
    [self resetMeterSource];
    [self readMeter];
    [self submit:@{@"type":@"refresh"} from:nil];
}
- (void)selectPage:(NSMenuItem *)sender {
    NSArray *pages = @[@"overview",@"control",@"health",@"tasks",@"calibrate",@"power",@"sleep",@"shortcuts",@"popover"];
    if (sender.tag >= 0 && sender.tag < (NSInteger)pages.count) [self open:pages[sender.tag]];
}

- (WKWebView *)makeView:(BOOL)panel {
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
    WKUserContentController *controller = [WKUserContentController new];
    [controller addScriptMessageHandler:self name:@"voltide"];
    id<VTTransparentConfiguration> surface = (id)config;
    BOOL clear = NO;
    if ([surface respondsToSelector:@selector(_setDrawsBackground:)] &&
        [surface respondsToSelector:@selector(_drawsBackground)]) {
        [surface _setDrawsBackground:NO];
        clear = ![surface _drawsBackground];
    }
#ifdef VT_UI_TEST
    NSLog(@"WebKit content backing: %@",clear ? @"transparent" : @"opaque fallback");
#endif
    NSString *boot = [NSString stringWithFormat:@"window.voltidePanel=%@;window.voltideNative=%@;"
        "if(window.voltideNative)document.documentElement?.classList.add('nativeBoot');",
        panel ? @"true" : @"false", clear ? @"true" : @"false"];
    [controller addUserScript:[[WKUserScript alloc] initWithSource:boot
                                      injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    config.userContentController = controller;
    WKWebView *web = [[WKWebView alloc] initWithFrame:panel?NSMakeRect(0,0,402,204):NSMakeRect(0,0,1064,690)
                                        configuration:config];
    web.navigationDelegate = self;
    web.underPageBackgroundColor = NSColor.clearColor;
    web.allowsBackForwardNavigationGestures = NO;
    web.allowsMagnification = NO;
    web.allowsLinkPreview = NO;
    [web loadFileURL:self.entry allowingReadAccessToURL:self.entry.URLByDeletingLastPathComponent];
    return web;
}

- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)nav
decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    BOOL local = nav.targetFrame.isMainFrame && [nav.request.URL.URLByStandardizingPath isEqual:self.entry.URLByStandardizingPath];
    decisionHandler(local ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    if (web == self.main) self.mainReady = NO;
    else self.quickReady = NO;
    [web loadFileURL:self.entry allowingReadAccessToURL:self.entry.URLByDeletingLastPathComponent];
}

- (void)open:(NSString *)page {
    [self.popover close];
    if (page.length) self.pendingPage = page;
    self.controlOpen = YES;
    if (NSApp.activationPolicy != NSApplicationActivationPolicyRegular)
        [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
    if (!self.window) {
        NSRect usable = NSScreen.mainScreen.visibleFrame;
        NSRect frame = NSMakeRect(0,0,MIN(1064,usable.size.width-28),MIN(690,usable.size.height-24));
        NSWindowStyleMask mask = NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskResizable|
            NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskFullSizeContentView;
        self.window = [[NSWindow alloc] initWithContentRect:frame styleMask:mask backing:NSBackingStoreBuffered defer:NO];
        self.window.releasedWhenClosed = NO;
        self.window.title = @"Voltide";
        self.window.titlebarAppearsTransparent = YES;
        self.window.titleVisibility = NSWindowTitleHidden;
        self.window.movableByWindowBackground = YES;
        self.window.minSize = NSMakeSize(646,516);
        self.window.delegate = self;
        self.main = [self makeView:NO];
        VTBackdrop *back = [[VTBackdrop alloc] initWithFrame:frame];
        back.material = NSVisualEffectMaterialUnderWindowBackground;
        back.state = NSVisualEffectStateActive;
        back.blendingMode = NSVisualEffectBlendingModeBehindWindow;
        back.sidebar = glassPanel(NSMakeRect(8,8,186,NSHeight(frame)-16), nil, NO);
        [back addSubview:back.sidebar];
        self.main.frame = back.bounds;
        self.main.autoresizingMask = NSViewHeightSizable | NSViewWidthSizable;
        [back addSubview:self.main];
        self.window.contentView = back;
        self.window.animationBehavior = NSWindowAnimationBehaviorDocumentWindow;
        [self.window center];
        [self.window setFrameAutosaveName:@"Voltide.dashboard"];
    }
    if (self.window.isMiniaturized) [self.window deminiaturize:nil];
    [NSApp activateIgnoringOtherApps:YES];
    [self.window makeKeyAndOrderFront:nil];
    if (self.mainReady) [self.main evaluateJavaScript:@"VoltideUI.active(true)" completionHandler:nil];
    [self present:self.main ack:@{}];
    [self sample];
}

- (void)windowWillClose:(NSNotification *)note {
    if (note.object != self.window) return;
    self.controlOpen = NO;
    if (self.mainReady) [self.main evaluateJavaScript:@"VoltideUI.active(false)" completionHandler:nil];
    [self suspendActivity];
    if (!self.quitting) [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)app { return NO; }
- (void)suspendActivity {
    [self.activity clear];
    if (self.mainReady)
        [self.main evaluateJavaScript:@"VoltideUI.activity(null)" completionHandler:nil];
}
- (void)windowDidMiniaturize:(NSNotification *)note { [self suspendActivity]; }
- (void)windowDidDeminiaturize:(NSNotification *)note { [self present:self.main ack:@{}]; }
- (void)applicationDidHide:(NSNotification *)note { [self suspendActivity]; }
- (void)applicationDidUnhide:(NSNotification *)note {
    if (self.controlOpen) [self present:self.main ack:@{}];
}
- (BOOL)applicationShouldHandleReopen:(NSApplication *)app hasVisibleWindows:(BOOL)visible {
    [self open:nil];
    return YES;
}

- (void)popoverDidClose:(NSNotification *)note {
    if (self.quickReady)
        [self.quick evaluateJavaScript:@"VoltideUI.active(false)" completionHandler:nil];
}

- (void)toggleMenu:(id)sender {
    if (NSApp.currentEvent.type == NSEventTypeRightMouseUp) { [self open:@"overview"]; return; }
    if (self.popover.shown) { [self.popover close]; return; }
    if (!self.popover) {
        self.popover = [NSPopover new];
        self.popover.appearance = NSApp.effectiveAppearance;
        self.popover.delegate = self;
        self.popover.behavior = NSPopoverBehaviorTransient;
        self.quick = [self makeView:YES];
        NSViewController *vc = [NSViewController new];
        vc.view = glassPanel(self.quick.frame, self.quick, YES);
        self.popover.contentViewController = vc;
        self.popover.contentSize = NSMakeSize(402,204);
    }
    self.popover.animates = [self.model[@"prefs"][@"motion"] boolValue] &&
        !NSWorkspace.sharedWorkspace.accessibilityDisplayShouldReduceMotion;
    [self.popover showRelativeToRect:self.item.button.bounds ofView:self.item.button preferredEdge:NSRectEdgeMinY];
    [self.quick.window makeKeyWindow];
    if (self.quickReady) [self.quick evaluateJavaScript:@"VoltideUI.active(true)" completionHandler:nil];
    [self readMeter];
    [self present:self.quick ack:@{}];
    [self sample];
}

- (void)present:(WKWebView *)web ack:(NSDictionary *)ack {
    if (!web || !self.model || (web == self.main && !self.mainReady) || (web==self.quick && !self.quickReady)) return;
    NSMutableDictionary *meta = [ack mutableCopy];
    meta[@"display"] = [self displayOptions];
    if (web==self.main && self.pendingPage) {
        meta[@"page"] = self.pendingPage;
        self.pendingPage = nil;
    }
    NSDictionary *model = self.model;
    if (self.live && [model[@"b"][@"present"] boolValue]) {
        NSMutableDictionary *b = [self.model[@"b"] mutableCopy];
        [b addEntriesFromDictionary:self.live];
        NSMutableDictionary *updated = [self.model mutableCopy];
        updated[@"b"] = b;
        model = updated;
    }
#ifndef VT_UI_TEST
    if (web == self.main) {
        NSMutableDictionary *dashboard = [model mutableCopy];
        dashboard[@"recent"] = [self.trace rowsForMinutes:30];
        dashboard[@"apps"] = self.activity.leaders ?: NSNull.null;
        model = dashboard;
    }
#endif
    NSDictionary *arguments = @{@"payload":VTJSON(model),@"metadata":VTJSON(meta)};
    [web callAsyncJavaScript:@"VoltideUI.receive(JSON.parse(payload), JSON.parse(metadata));" arguments:arguments
                     inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:^(id value,NSError *err) {
        if (err) NSLog(@"Voltide view error: %@", err.localizedDescription);
    }];
}

- (void)updateStatus {
    NSDictionary *b = self.model[@"b"];
    NSInteger percent = [b[@"percent"] isKindOfClass:NSNumber.class] ? [b[@"percent"] integerValue] : 0;
    BOOL has = [b[@"present"] boolValue];
    NSString *style = self.model[@"prefs"][@"statusStyle"];
    NSString *symbol = !has ? @"battery.0" : [b[@"charging"] boolValue] ? @"battery.100.bolt" :
        percent >= 90 ? @"battery.100" : percent >= 62 ? @"battery.75" :
        percent >= 37 ? @"battery.50" : percent >= 12 ? @"battery.25" : @"battery.0";
    NSStatusBarButton *button = self.item.button;
    NSImage *image = [NSImage imageWithSystemSymbolName:symbol accessibilityDescription:LANG("电池","Battery","バッテリー")];
    image.template = YES;
    button.image = [style isEqual:@"both"] || [style isEqual:@"icon"] ? image : nil;
    button.imagePosition = NSImageLeft;
    [self updateMeterText];
    [self updateMeterTimer];
    NSString *scheme = self.model[@"prefs"][@"appearance"];
    [self setColorScheme:scheme];
#ifndef VT_UI_TEST
    NSUserDefaults *defaults = NSUserDefaults.standardUserDefaults;
    NSString *cache = [defaults stringForKey:@"VTLastAppearance"];
    if (!scheme || [scheme isEqual:@"auto"]) {
        if (cache) [defaults removeObjectForKey:@"VTLastAppearance"];
    } else if (![cache isEqual:scheme]) [defaults setObject:scheme forKey:@"VTLastAppearance"];
#endif
}

- (void)updateMeterText {
    NSStatusBarButton *button = self.item.button;
    NSString *label = VTMenuTitle(self.model,self.live);
    if (!label.length && !button.image) label = @"Voltide";
    if (![button.title isEqual:label]) button.title = label;
    NSString *tip = VTMeterTooltip(self.model,self.live,self.language);
    if (![button.toolTip isEqual:tip]) {
        button.toolTip = tip;
        button.accessibilityLabel = tip;
    }
}

- (void)updateMeterTimer {
#ifndef VT_UI_TEST
    if (self.screensAsleep || self.quitting) return;
    NSInteger interval = [self.model[@"prefs"][@"meterInterval"] integerValue];
    if (interval != 2 && interval != 5) interval = 1;
    if (self.meterTimer && self.meterTimer.timeInterval == interval) return;
    [self.meterTimer invalidate];
    self.meterTimer = [NSTimer timerWithTimeInterval:interval target:self selector:@selector(meterFired:) userInfo:nil repeats:YES];
    self.meterTimer.tolerance = 0.05 * interval;
    [NSRunLoop.mainRunLoop addTimer:self.meterTimer forMode:NSRunLoopCommonModes];
    [self readMeter];
#endif
}

- (void)meterFired:(NSTimer *)timer { [self readMeter]; }

- (void)resetMeterSource {
    self.meterEpoch++;
    self.live = nil;
    if (self.meterQueue) dispatch_async(self.meterQueue, ^{ [self.meter invalidate]; });
}

- (void)readMeter {
#ifndef VT_UI_TEST
    if (self.screensAsleep || self.quitting || self.reading || !self.meterQueue) return;
    self.reading = YES;
    NSUInteger epoch = self.meterEpoch;
    dispatch_async(self.meterQueue, ^{
        @autoreleasepool {
            if (!self.meter) self.meter = [VTLiveMeter new];
            NSDictionary *next = [self.meter read];
            dispatch_async(dispatch_get_main_queue(), ^{
                self.reading = NO;
                if (self.quitting || self.screensAsleep) return;
                if (epoch != self.meterEpoch) { [self readMeter]; return; }
                if (!next) { [self.trace interrupt]; return; }
                BOOL restored = [next[@"voltage"] isKindOfClass:NSNumber.class] &&
                    ![self.live[@"voltage"] isKindOfClass:NSNumber.class];
                BOOL changed = ![next isEqual:self.live];
                self.live = next;
                if (restored && self.model && ![self.model[@"b"][@"ready"] boolValue]) [self sample];
                if (changed) [self updateMeterText];
                NSArray *point = [self.trace append:next
                    time:(long long)(NSDate.date.timeIntervalSince1970 * 1000)
                    interval:(NSInteger)self.meterTimer.timeInterval];
                if (![self.model[@"b"][@"present"] boolValue]) return;
                if (self.controlOpen && self.mainReady && self.window.isVisible && !self.window.isMiniaturized && !NSApp.hidden) {
                    BOOL dashboard = [self.currentPage isEqual:@"overview"];
                    if (dashboard && [self.model[@"prefs"][@"showApps"] boolValue])
                        [self.activity sampleIfDue:^(NSArray *rows) {
                            if (!self.controlOpen || self.quitting || self.screensAsleep) return;
                            [self.main callAsyncJavaScript:@"VoltideUI.activity(JSON.parse(rows));"
                                arguments:@{@"rows":VTJSON(rows)} inFrame:nil
                                inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
                        }];
                    if (changed || (point && (dashboard || [self.currentPage isEqual:@"power"])))
                        [self sendLive:self.main point:point];
                }
                if (changed && self.quickReady && self.popover.shown) [self sendLive:self.quick point:nil];
            });
        }
    });
#endif
}
- (void)sendLive:(WKWebView *)web point:(NSArray *)point {
    [web callAsyncJavaScript:@"VoltideUI.live(JSON.parse(values),row);"
                   arguments:@{@"values":VTJSON(self.live), @"row":point ?: NSNull.null}
                     inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
}

- (void)screensOff:(NSNotification *)note {
    [self.trace interrupt];
    [self suspendActivity];
    self.screensAsleep = YES;
    [self resetMeterSource];
    [self.meterTimer invalidate];
    self.meterTimer = nil;
}
- (void)screensOn:(NSNotification *)note {
    self.screensAsleep = NO;
    [self updateMeterTimer];
    [self readMeter];
    if ([self.model[@"b"][@"checking"] boolValue]) [self sample];
}

- (void)timerFired:(NSTimer *)timer { [self sample]; }
- (void)sample {
#ifdef VT_UI_TEST
    return;
#else
    if (self.polling || self.quitting || self.installing) return;
    self.polling = YES;
    [self submit:@{@"type":@"tick"} from:nil];
#endif
}
- (void)willSleep:(NSNotification *)note {
    [self screensOff:note];
    if (!self.quitting && !self.installing) [self submit:@{@"type":@"sleep"} from:nil];
}
- (void)didWake:(NSNotification *)note {
    [self screensOn:note];
    if (!self.quitting && !self.installing) [self submit:@{@"type":@"wake"} from:nil];
}

- (NSDictionary *)hostData {
    NSMutableDictionary *d = [self.device mutableCopy];
    SMAppServiceStatus status = SMAppService.mainAppService.status;
    d[@"login"] = @(status == SMAppServiceStatusEnabled);
    d[@"loginPending"] = @(status == SMAppServiceStatusRequiresApproval);
    d[@"installed"] = @([NSFileManager.defaultManager fileExistsAtPath:
        @"/Library/LaunchDaemons/io.github.lixon5110.Voltide.batt.plist"]);
    return d;
}

- (void)submit:(NSDictionary *)action from:(WKWebView *)sender {
    NSString *type = action[@"type"];
    BOOL installing = [type isEqual:@"install"], removing = [type isEqual:@"uninstall"];
    NSDictionary *host = [self hostData];
    dispatch_async(self.queue, ^{
        @autoreleasepool {
            if (!self.runtime) self.runtime = [[VTRuntime alloc] init];
            NSMutableDictionary *meta = [@{@"type":type,@"id":action[@"id"] ?: @(-1)} mutableCopy];
            NSDictionary *request = action;
            if (installing || removing) {
                NSString *problem = self.runtime ? [self.runtime changeInstallation:installing] : @"storage";
                if (problem) meta[@"error"] = problem;
                request = @{@"type":(removing && !problem ? @"detached" : @"refresh")};
            }
            NSDictionary *snapshot = [self.runtime step:request host:host];
            dispatch_async(dispatch_get_main_queue(), ^{
                if ([type isEqual:@"tick"]) self.polling = NO;
                if (installing || removing) self.installing = NO;
                if (!snapshot) {
                    if ([type isEqual:@"quit"]) { [NSApp replyToApplicationShouldTerminate:YES]; return; }
                    [self updateMeterText];
                    self.item.button.toolTip = LANG("电池监测初始化失败","Power monitoring failed to initialize","バッテリーの測定を開始できませんでした");
                    WKWebView *view = sender ?: self.main;
                    [view evaluateJavaScript:@"window.VoltideUI?.receive(null,{fatal:true});" completionHandler:nil];
                    return;
                }
                NSMutableDictionary *updated = [snapshot mutableCopy];
                if (installing || removing) updated[@"host"] = [self hostData];
                if ([type isEqual:@"erase"]) [self.trace clear];
                [self applyModel:updated];
                if ([type isEqual:@"quit"]) {
                    if (snapshot[@"error"] != NSNull.null || snapshot[@"hold"] != NSNull.null ||
                        snapshot[@"drain"] != NSNull.null) {
                        NSAlert *alert = [NSAlert new];
                        alert.messageText = LANG("尚未确认恢复充电设置","Charge settings may still be active","充電設定の復元を確認できませんでした");
                        alert.informativeText = LANG("请检查服务连接。退出后，临时上限可能保留至下次启动，定时放电仍按服务期限结束。",
            "Check the service connection. A temporary limit may remain until the next launch. Timed discharge still ends at its service deadline.",
            "サービスとの接続を確認してください。終了すると、次の起動まで一時的な上限が残る場合があります。放電はサービスに設定された期限で終了します。");
                        [alert addButtonWithTitle:LANG("继续运行","Keep running","使用を続ける")];
                        [alert addButtonWithTitle:LANG("仍然退出","Quit anyway","このまま終了")];
                        if ([alert runModal] != NSAlertSecondButtonReturn) {
                            self.quitting = NO;
                            [self updateMeterTimer];
                            [NSApp replyToApplicationShouldTerminate:NO];
                            return;
                        }
                    }
                    [NSApp replyToApplicationShouldTerminate:YES];
                    return;
                }
                [self updateStatus];
                [self deliverEvents];
                if (self.window.isVisible || sender==self.main)
                    [self present:self.main ack:sender==self.main?meta:@{}];
                if (self.popover.shown || sender==self.quick)
                    [self present:self.quick ack:sender==self.quick?meta:@{}];
            });
        }
    });
}

- (void)deliverEvents {
    if (![self.model[@"prefs"][@"notifications"] boolValue]) return;
    for (NSDictionary *event in self.model[@"events"]) {
        NSString *code = event[@"code"];
        id n = event[@"value"];
        NSDictionary *messages = @{
            @"low":[NSString stringWithFormat:LANG("电池电量仅剩 %@%%","Battery is at %@%%","バッテリー残量はあと%@%%です"),n],
            @"reminder":[NSString stringWithFormat:LANG("电量已达 %@%%，可拔下电源。仅监测模式不会停止充电。",
            "Battery reached %@%%. Unplug if desired. Monitor mode does not stop charging.",
            "残量が%@%%に達しました。必要に応じて電源を外してください。モニター中も充電は続きます。"),n],
            @"reached":[NSString stringWithFormat:LANG("已达到 %@%% 的充电上限","Reached the %@%% limit","充電上限の%@%%に達しました"),n],
            @"highDraw":[NSString stringWithFormat:LANG("电池放电功率连续 2 分钟达到 %@ W 或更高。","Battery draw has held at or above %@ W for two minutes.","バッテリーの放電電力が2分間にわたり%@ W以上になっています。"),n],
            @"hot":[NSString stringWithFormat:LANG("电池温度已达到 %@ °C","Battery temperature reached %@ °C","バッテリー温度が%@ °Cに達しました"),n],
            @"heatHold":LANG("温度偏高，已临时调低充电上限","Temperature high. Temporarily lowered the charging limit.","バッテリーが高温のため、一時的に充電上限を下げました"),
            @"full":LANG("电池已充满","Battery fully charged","充電が完了しました"),
            @"cooled":LANG("已恢复之前的充电上限","Previous charge limit restored","元の充電上限に戻しました"),
            @"powerRestored":LANG("适配器已恢复供电","Adapter power restored","アダプタからの給電を再開しました"),
            @"scheduledLimit":[NSString stringWithFormat:LANG("已按计划设置 %@%% 上限","Scheduled limit set to %@%%","予定通り充電上限を%@%%に設定しました"),n],
            @"scheduledTopUp":LANG("已按计划开始临时充满","Scheduled top-up started","予定通りフル充電を開始しました"),
            @"skipped":LANG("本次充电计划因当前状态而跳过","A charging schedule was skipped due to the current power state.","現在の電源状態では実行できないため、予定をスキップしました"),
            @"failure":LANG("无法确认充电状态，请检查服务连接","Cannot confirm charging state. Check the service connection.","充電状態を確認できません。サービスとの接続を確認してください")
        };
        if (!messages[code]) continue;
        UNMutableNotificationContent *content = [UNMutableNotificationContent new];
        content.title = @"Voltide";
        content.body = messages[code];
        UNNotificationRequest *request = [UNNotificationRequest requestWithIdentifier:NSUUID.UUID.UUIDString
                                                                               content:content trigger:nil];
        [UNUserNotificationCenter.currentNotificationCenter addNotificationRequest:request withCompletionHandler:nil];
    }
}

- (void)userNotificationCenter:(UNUserNotificationCenter *)center willPresentNotification:(UNNotification *)notification
         withCompletionHandler:(void (^)(UNNotificationPresentationOptions options))completionHandler {
    completionHandler(UNNotificationPresentationOptionBanner|UNNotificationPresentationOptionList);
}
- (void)userNotificationCenter:(UNUserNotificationCenter *)center didReceiveNotificationResponse:(UNNotificationResponse *)response
         withCompletionHandler:(void (^)(void))completionHandler {
    dispatch_async(dispatch_get_main_queue(), ^{ [self open:@"overview"]; completionHandler(); });
}

- (void)exportTrace:(NSInteger)minutes {
    NSArray *rows = [self.trace rowsForMinutes:minutes];
    if (!rows.count) { [self present:self.main ack:@{@"error":@"noSamples"}]; return; }
    NSSavePanel *panel = [NSSavePanel savePanel];
    panel.allowedContentTypes = @[UTTypeCommaSeparatedText];
    panel.nameFieldStringValue = [NSString stringWithFormat:@"Voltide-%ldmin.csv",(long)minutes];
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse result) {
        if (result != NSModalResponseOK || !panel.URL) return;
        BOOL saved = [VTTraceCSV(rows) writeToURL:panel.URL atomically:YES encoding:NSUTF8StringEncoding error:nil];
        [self present:self.main ack:saved ? @{@"note":@"exported"} : @{@"error":@"exportFailed"}];
    }];
}

- (void)exportHistory {
    NSArray *rows = self.model[@"history"];
    if (!rows.count) return;
    NSSavePanel *panel = [NSSavePanel savePanel];
    panel.allowedContentTypes = @[UTTypeCommaSeparatedText];
    panel.nameFieldStringValue = @"Voltide.csv";
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse result) {
        if (result != NSModalResponseOK || !panel.URL) return;
        NSMutableString *csv = [NSMutableString stringWithString:@"timestamp_utc,level_percent,temperature_c,battery_watts,external_power,health_percent,cycles,battery_volts,system_watts,adapter_watts,adapter_volts,battery_milliamps\r\n"];
        NSISO8601DateFormatter *formatter = [NSISO8601DateFormatter new];
        for (NSArray *row in rows) {
            if (row.count != 12 || ![row[0] isKindOfClass:NSNumber.class]) continue;
            NSDate *at = [NSDate dateWithTimeIntervalSince1970:[row[0] doubleValue]/1000];
            [csv appendString:[formatter stringFromDate:at]];
            for (NSUInteger i=1; i<row.count; i++)
                [csv appendFormat:@",%@",[row[i] isKindOfClass:NSNumber.class] ? row[i] : @""];
            [csv appendString:@"\r\n"];
        }
        BOOL success = [csv writeToURL:panel.URL atomically:YES encoding:NSUTF8StringEncoding error:nil];
        [self present:self.main ack:success ? @{@"note":@"exported"} : @{@"error":@"exportFailed"}];
    }];
}

- (BOOL)confirmInstall:(BOOL)add {
    NSAlert *alert = [NSAlert new];
    if (add) {
        alert.messageText = LANG("安装并启用充电服务？","Install and enable charge control?","充電サービスをインストールして有効にしますか？");
        alert.informativeText = LANG("Voltide 将从 GitHub 下载 batt 0.10.0，核对 SHA-256 后安装为系统后台服务。默认上限 80%，直接控制模式下低于 75% 回充。服务以管理员权限开机运行，本机管理员可控制充电。请先退出其他限充应用。可在设置中移除。",
            "Downloads batt 0.10.0 from GitHub and checks SHA-256 before installing a system service. Starts at 80%, recharging below 75% in direct mode. It runs as root at boot and accepts charge controls from local administrators. Quit other charge managers first. Remove it in Settings.",
            "GitHubからbatt 0.10.0をダウンロードし、SHA-256を検証してインストールします。初期上限は80%です。直接制御では75%未満で再充電します。サービスはMacの起動時にroot権限で動作し、このMacの管理者は充電を制御できます。ほかの充電管理アプリは先に終了してください。サービスは設定から削除できます。");
    } else {
        alert.messageText = LANG("移除 Voltide 充电服务？","Remove the Voltide charging service?","Voltideの充電サービスを削除しますか？");
        alert.informativeText = LANG("将解除充电限制、停止后台控制服务并停用计划。电池读数及本地历史将保留。",
            "Releases the limit, stops the background controller and disables schedules. Battery monitoring and local history are kept.",
            "充電上限を解除し、バックグラウンドサービスを停止して予定を無効にします。バッテリーの測定とこのMacの履歴は残ります。");
    }
    [alert addButtonWithTitle:LANG("取消","Cancel","キャンセル")];
    [alert addButtonWithTitle:add?LANG("安装并启用","Install and enable","インストールして有効にする"):LANG("移除服务","Remove","サービスを削除")];
    return [alert runModal] == NSAlertSecondButtonReturn;
}

- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    WKWebView *sender = message.webView;
    if (!message.frameInfo.isMainFrame || (sender != self.main && sender != self.quick) ||
        ![message.frameInfo.request.URL.URLByStandardizingPath isEqual:self.entry.URLByStandardizingPath] ||
        ![message.body isKindOfClass:NSDictionary.class] || self.quitting) return;
    NSDictionary *action = message.body;
    NSString *type = action[@"type"];
    if (![type isKindOfClass:NSString.class] || ![action[@"id"] isKindOfClass:NSNumber.class]) return;
    if ([type isEqual:@"panelHeight"] && sender == self.quick) {
        if (![action[@"value"] isKindOfClass:NSNumber.class]) return;
        NSInteger height = [action[@"value"] integerValue];
        if (height == 168 || height == 204 || height == 254 || height == 280 || height == 324 || height == 330)
        {
            self.popover.animates = [self.model[@"prefs"][@"motion"] boolValue] &&
                !NSWorkspace.sharedWorkspace.accessibilityDisplayShouldReduceMotion;
            self.popover.contentSize = NSMakeSize(402,height);
        }
        return;
    }
    if ([type isEqual:@"ready"]) {
        if (sender == self.main) {
            self.mainReady = YES;
            self.pendingPage = self.pendingPage ?: self.currentPage;
        }
        if (sender == self.quick) self.quickReady = YES;
        [self present:sender ack:@{}];
        return;
    }
#ifdef VT_UI_TEST
    return;
#endif
    if ([type isEqual:@"page"] && sender == self.main) {
        if (![action[@"value"] isKindOfClass:NSString.class]) return;
        self.currentPage = action[@"value"];
        if (![self.currentPage isEqual:@"overview"]) [self.activity clear];
        if ([self.currentPage isEqual:@"overview"] || [self.currentPage isEqual:@"power"]) {
            [self.main callAsyncJavaScript:@"VoltideUI.syncTrace(JSON.parse(recent));"
                arguments:@{@"recent":VTJSON([self.trace rowsForMinutes:30])}
                inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
        }
        return;
    }
    if ([type isEqual:@"exportTrace"] && sender == self.main) {
        if ([action[@"value"] isKindOfClass:NSNumber.class]) [self exportTrace:[action[@"value"] integerValue]];
        return;
    }
    if ([type isEqual:@"activityMonitor"]) {
        NSWorkspace *ws = NSWorkspace.sharedWorkspace;
        NSURL *url = [ws URLForApplicationWithBundleIdentifier:@"com.apple.ActivityMonitor"];
        if (url) [ws openApplicationAtURL:url configuration:NSWorkspaceOpenConfiguration.configuration completionHandler:nil];
        return;
    }
    if ([type isEqual:@"window"]) {
        NSString *page = [action[@"value"] isKindOfClass:NSString.class] ? action[@"value"] : @"overview";
        [self open:page];
        return;
    }
    if ([type isEqual:@"quit"]) { [NSApp terminate:nil]; return; }
    if ([type isEqual:@"batterySettings"] || [type isEqual:@"repo"]) {
        NSURL *url = [NSURL URLWithString:[type isEqual:@"repo"] ? @"https://github.com/lixon5110/Voltide" :
                      @"x-apple.systempreferences:com.apple.Battery-Settings.extension"];
        [NSWorkspace.sharedWorkspace openURL:url];
        return;
    }
    if ([type isEqual:@"export"] && sender == self.main) { [self exportHistory]; return; }
    void (^reject)(NSString *) = ^(NSString *code) {
        NSMutableDictionary *meta = [@{@"id":action[@"id"]} mutableCopy];
        if (code) meta[@"error"] = code;
        [self present:sender ack:meta];
    };
    if (self.installing || !self.model) { reject(@"busy"); return; }
    if ([type isEqual:@"install"] || [type isEqual:@"uninstall"]) {
        BOOL add = [type isEqual:@"install"];
        BOOL installed = [[self hostData][@"installed"] boolValue];
        NSDictionary *controls = [self.model[@"c"] isKindOfClass:NSDictionary.class] ? self.model[@"c"] : nil;
        if (sender != self.main || installed == add || ![self.device[@"silicon"] boolValue] ||
            (add && (![VTService() isEqual:@"missing"] || ![self.model[@"b"][@"ready"] boolValue])) ||
            (!add && [controls[@"calibrating"] boolValue])) { reject(@"unavailable"); return; }
        if (add) {
            for (NSRunningApplication *app in NSWorkspace.sharedWorkspace.runningApplications) {
                NSString *name = app.localizedName.lowercaseString;
                if ([name containsString:@"aldente"] || [name isEqual:@"batfi"] || [name isEqual:@"batt"]) {
                    reject(@"conflict"); return;
                }
            }
        }
        if (![self confirmInstall:add]) { reject(nil); return; }
        self.installing = YES;
        [self submit:action from:sender];
        return;
    }
    if ([type isEqual:@"login"]) {
        if (![action[@"value"] isKindOfClass:NSNumber.class]) { reject(@"invalid"); return; }
        SMAppService *service = SMAppService.mainAppService;
        NSError *error = nil;
        BOOL ok = [action[@"value"] boolValue] ? [service registerAndReturnError:&error] :
                                                [service unregisterAndReturnError:&error];
        if (service.status == SMAppServiceStatusRequiresApproval) [SMAppService openSystemSettingsLoginItems];
        if (!ok) { reject(@"login"); return; }
        [self submit:@{@"type":@"refresh",@"id":action[@"id"]} from:sender];
        return;
    }
    if ([type isEqual:@"pref"] && [action[@"key"] isEqual:@"notifications"] && [action[@"value"] isEqual:@YES]) {
        [UNUserNotificationCenter.currentNotificationCenter requestAuthorizationWithOptions:UNAuthorizationOptionAlert
            completionHandler:^(BOOL allowed,NSError *error) {
            dispatch_async(dispatch_get_main_queue(), ^{
                if (!allowed || error) reject(@"deniedNotify");
                else [self submit:action from:sender];
            });
        }];
        return;
    }
    NSArray *allowed = @[@"refresh",@"pref",@"erase",@"limit",@"once",@"delta",@"drain",
                         @"idle",@"beforeSleep",@"calibration"];
    if (![allowed containsObject:type]) { reject(@"invalid"); return; }
    if ([type isEqual:@"refresh"]) {
        [self resetMeterSource];
        [self readMeter];
    }
    [self submit:action from:sender];
}

- (NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication *)sender {
#ifdef VT_UI_TEST
    return NSTerminateNow;
#else
    if (self.installing) { NSBeep(); return NSTerminateCancel; }
    if (!self.quitting) {
        self.quitting = YES;
        [self submit:@{@"type":@"quit"} from:nil];
    }
    return NSTerminateLater;
#endif
}

- (void)applicationWillTerminate:(NSNotification *)notification {
    [NSApp removeObserver:self forKeyPath:@"effectiveAppearance" context:VTAppearanceContext];
    [self.timer invalidate];
    [self.meterTimer invalidate];
    if (self.powerSource) {
        CFRunLoopSourceInvalidate(self.powerSource);
        CFRelease(self.powerSource);
    }
    [NSWorkspace.sharedWorkspace.notificationCenter removeObserver:self];
    [self.main.configuration.userContentController removeScriptMessageHandlerForName:@"voltide"];
    [self.quick.configuration.userContentController removeScriptMessageHandlerForName:@"voltide"];
    [NSStatusBar.systemStatusBar removeStatusItem:self.item];
    curl_global_cleanup();
}
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (curl_global_init(CURL_GLOBAL_DEFAULT) != CURLE_OK) return 1;
        NSApplication *app = NSApplication.sharedApplication;
        __attribute__((objc_precise_lifetime)) Voltide *delegate = [Voltide new];
        app.delegate = delegate;
        [app run];
    }
    return 0;
}
