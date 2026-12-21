#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

@interface GameWindow : NSObject <NSApplicationDelegate, WKScriptMessageHandler>
@property(strong) NSWindow *window;
@property(strong) WKWebView *view;
@end

@implementation GameWindow
- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    NSMenu *main = [NSMenu new];
    NSMenu *app = [[NSMenu alloc] initWithTitle:@"Mandelbattle"];
    NSMenu *view = [[NSMenu alloc] initWithTitle:@"View"];
    [main addItemWithTitle:@"" action:nil keyEquivalent:@""].submenu = app;
    [app addItemWithTitle:@"About Mandelbattle" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [app addItem:[NSMenuItem separatorItem]];
    [app addItemWithTitle:@"Hide Mandelbattle" action:@selector(hide:) keyEquivalent:@"h"];
    [app addItemWithTitle:@"Quit Mandelbattle" action:@selector(terminate:) keyEquivalent:@"q"];
    [main addItemWithTitle:@"View" action:nil keyEquivalent:@""].submenu = view;
    [view addItemWithTitle:@"Enter Full Screen" action:@selector(toggleFullScreen:) keyEquivalent:@"f"].keyEquivalentModifierMask =
      NSEventModifierFlagControl | NSEventModifierFlagCommand;
    [view addItemWithTitle:@"Minimize" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [view addItemWithTitle:@"Close" action:@selector(performClose:) keyEquivalent:@"w"];
    NSApp.mainMenu = main;

    NSRect screen = NSScreen.mainScreen.visibleFrame;
    CGFloat width = MIN(1400, MIN(screen.size.width*.88,screen.size.height*1.35));
    NSRect frame = NSMakeRect(0,0,width,round(width*.625));
    NSWindowStyleMask flags = NSWindowStyleMaskTitled | NSWindowStyleMaskResizable |
        NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskClosable;
    self.window = [[NSWindow alloc] initWithContentRect:frame styleMask:flags backing:NSBackingStoreBuffered defer:NO];
    self.window.title = [@"Mandelbattle " stringByAppendingString:[NSBundle.mainBundle objectForInfoDictionaryKey:@"CFBundleShortVersionString"]];
    self.window.contentMinSize = NSMakeSize(760,480);
    self.window.releasedWhenClosed = NO;
    self.window.appearance = [NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
    self.window.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary;
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    [config.userContentController addScriptMessageHandler:self name:@"fullscreen"];
    self.view = [[WKWebView alloc] initWithFrame:frame configuration:config];
    self.view.underPageBackgroundColor = [NSColor colorWithRed:.04 green:.03 blue:.14 alpha:1];
    self.window.contentView = self.view;
    NSURL *game = [NSBundle.mainBundle URLForResource:@"Mandelbattle" withExtension:@"html"];
    [self.view loadFileURL:game allowingReadAccessToURL:game];
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [self.window makeFirstResponder:self.view];
    [NSApp activate];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if ([message.name isEqualToString:@"fullscreen"]) [self.window toggleFullScreen:nil];
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender { return YES; }
@end

int main(int argc, const char **argv) {
    @autoreleasepool {
        NSApplication *app = NSApplication.sharedApplication;
        GameWindow *delegate = [GameWindow new];
        app.delegate = delegate;
        [app run];
    }
    return 0;
}
