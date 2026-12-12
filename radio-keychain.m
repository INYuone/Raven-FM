#import <Foundation/Foundation.h>
#import <Security/Security.h>

// Only this application's encrypted session record. No credentials in argv.
int main(int argc, const char **argv) {
 @autoreleasepool {
  if (argc != 2) return 2;
  NSData *input = [[NSFileHandle fileHandleWithStandardInput] readDataToEndOfFile];
  NSDictionary *request = [NSJSONSerialization JSONObjectWithData:input options:0 error:nil];
  NSString *name = request[@"name"];
  if (![name isKindOfClass:NSString.class] || name.length != 64) return 2;
#ifdef RADIO_TEST
  NSString *service=@"local.ravenfm.test-session";
#else
  NSString *service=@"local.ravenfm.netease";
#endif
  NSDictionary *query = @{(__bridge id)kSecClass:(__bridge id)kSecClassGenericPassword,
   (__bridge id)kSecAttrService:service, (__bridge id)kSecAttrAccount:name};
  OSStatus status;
  if (!strcmp(argv[1],"delete")) {
   status=SecItemDelete((__bridge CFDictionaryRef)query);
   return status==errSecSuccess || status==errSecItemNotFound ? 0 : 1;
  }
  NSMutableDictionary *item=[query mutableCopy];
  if (!strcmp(argv[1],"get")) {
   item[(__bridge id)kSecReturnData]=@YES;
   CFTypeRef result=NULL;
   status=SecItemCopyMatching((__bridge CFDictionaryRef)item,&result);
   if(status==errSecItemNotFound)return 0;
   if(status!=errSecSuccess)return 1;
   [[NSFileHandle fileHandleWithStandardOutput] writeData:CFBridgingRelease(result)];
   return 0;
  }
  if(strcmp(argv[1],"put"))return 2;
  NSData *value=[request[@"value"] dataUsingEncoding:NSUTF8StringEncoding];
  if(!value.length)return 2;
  NSDictionary *data=@{(__bridge id)kSecValueData:value};
  [item addEntriesFromDictionary:data];
  status=SecItemAdd((__bridge CFDictionaryRef)item,NULL);
  if(status==errSecDuplicateItem)status=SecItemUpdate((__bridge CFDictionaryRef)query,(__bridge CFDictionaryRef)data);
  return status==errSecSuccess?0:1;
 }
}
