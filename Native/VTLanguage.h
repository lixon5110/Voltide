#import <Foundation/Foundation.h>

typedef NS_ENUM(NSInteger, VTLanguage) {
    VTEnglish, VTChinese, VTJapanese
};

// Match the first supported language in the user's ordered list. Explicit
// app preferences always take priority over the system language.
static inline NSString *VTSystemLanguage(NSArray<NSString *> *preferred) {
    for (NSString *tag in preferred) {
        NSString *base = [tag.lowercaseString componentsSeparatedByCharactersInSet:
            [NSCharacterSet characterSetWithCharactersInString:@"-_"]].firstObject;
        if ([base isEqual:@"zh"] || [base isEqual:@"ja"] || [base isEqual:@"en"]) return base;
    }
    return @"en";
}
static inline VTLanguage VTLanguageFor(NSDictionary *prefs, NSDictionary *device) {
    NSString *name = prefs[@"language"];
    if (!name || [name isEqual:@"auto"]) name = device[@"systemLanguage"];
    if ([name isEqual:@"zh"]) return VTChinese;
    if ([name isEqual:@"ja"]) return VTJapanese;
    return VTEnglish;
}
static inline NSString *VTText(VTLanguage language, NSString *zh, NSString *en, NSString *ja) {
    return language == VTJapanese ? ja : language == VTChinese ? zh : en;
}
