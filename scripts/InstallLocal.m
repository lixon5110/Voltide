// Used only when building from source. Keep this helper outside the app.
#import <AppKit/AppKit.h>
#include <sys/stat.h>
#include <unistd.h>

static NSString *const identity = @"io.github.lixon5110.Voltide";

static NSDictionary *bundleInfo(NSURL *app) {
    NSURL *plist = [app URLByAppendingPathComponent:@"Contents/Info.plist"];
    return [NSDictionary dictionaryWithContentsOfURL:plist error:nil];
}

static NSString *itemType(NSURL *url) {
    // Directory URLs can include a trailing slash, which would dereference
    // a symlink even when using lstat. Inspect the final component itself.
    NSString *path = [url.URLByDeletingLastPathComponent.path stringByAppendingPathComponent:url.lastPathComponent];
    struct stat entry;
    if (lstat(path.fileSystemRepresentation,&entry) != 0) return nil;
    return S_ISDIR(entry.st_mode) ? NSFileTypeDirectory : NSFileTypeUnknown;
}

static NSURL *installationFolder(NSString *stage) {
    if (stage.length) return [NSURL fileURLWithPath:stage isDirectory:YES];
    NSFileManager *fm = NSFileManager.defaultManager;
    NSURL *local = [NSURL fileURLWithPath:@"/Applications" isDirectory:YES];
    NSURL *user = [fm.homeDirectoryForCurrentUser URLByAppendingPathComponent:@"Applications" isDirectory:YES];
    // Update the existing copy in place, including on standard accounts.
    for (NSURL *dir in @[local,user])
        if (itemType([dir URLByAppendingPathComponent:@"Voltide.app"])) return dir;
    return [fm isWritableFileAtPath:local.path] ? local : user;
}

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc != 4 || geteuid() == 0) return 2;
        NSFileManager *fm = NSFileManager.defaultManager;
        NSURL *source = [NSURL fileURLWithPath:@(argv[1]) isDirectory:YES];
        NSString *edition = @(argv[2]);
        NSString *stage = @(argv[3]);
        BOOL zh = [edition isEqual:@"zh-Hans"], ja = [edition isEqual:@"ja"];
        NSDictionary *info = bundleInfo(source);
        if (![info[@"CFBundleIdentifier"] isEqual:identity] ||
            ![info[@"CFBundleDevelopmentRegion"] isEqual:edition]) return 2;
        NSURL *dir = installationFolder(stage);
        NSURL *target = [dir URLByAppendingPathComponent:@"Voltide.app" isDirectory:YES];
        NSString *kind = itemType(target);
        if (kind) {
            NSDictionary *old = [kind isEqual:NSFileTypeDirectory] ? bundleInfo(target) : nil;
            if (![old[@"CFBundleIdentifier"] isEqual:identity] ||
                [old[@"CFBundleVersion"] integerValue] > [info[@"CFBundleVersion"] integerValue] ||
                [target.URLByResolvingSymlinksInPath.path isEqual:source.URLByResolvingSymlinksInPath.path]) {
                fprintf(stderr, "Refusing to replace an unrelated item, symlink or newer version at %s\n",
                        target.fileSystemRepresentation);
                return 3;
            }
        }
        if (!stage.length && [NSRunningApplication runningApplicationsWithBundleIdentifier:identity].count) {
            fprintf(stderr,"%s\n",zh ? "请先按 ⌘Q 退出 Voltide，再运行安装命令。" :
                    ja ? "⌘Q で Voltide を終了し、もう一度実行してください。" :
                    "Quit Voltide with Command-Q and run the installation again.");
            return 4;
        }
        // Safe-save on the same volume. An unsuccessful copy never displaces
        // the working app. Preferences and charge history live elsewhere.
        NSError *error = nil;
        if (![fm createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:&error]) {
            fprintf(stderr,"%s\n",error.localizedDescription.UTF8String);
            return 1;
        }
        NSURL *work = [fm URLForDirectory:NSItemReplacementDirectory inDomain:NSUserDomainMask
                        appropriateForURL:dir create:YES error:&error];
        NSURL *copy = [work URLByAppendingPathComponent:@"Voltide.app" isDirectory:YES];
        BOOL ok = work && [fm copyItemAtURL:source toURL:copy error:&error];
        if (ok && kind) {
            ok = [fm replaceItemAtURL:target withItemAtURL:copy backupItemName:nil
                              options:NSFileManagerItemReplacementUsingNewMetadataOnly
                     resultingItemURL:nil error:&error];
        } else if (ok) {
            ok = [fm moveItemAtURL:copy toURL:target error:&error];
        }
        if (!ok) {
            fprintf(stderr,"%s\n",error.localizedDescription.UTF8String);
            return 1;
        }
        [fm removeItemAtURL:work error:nil];
        printf("%s\n",target.path.fileSystemRepresentation);
        return 0;
    }
}
