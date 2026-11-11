// `getReactNativePersistence` existe em runtime (o Metro escolhe a build
// "react-native" do @firebase/auth), mas os tipos de `firebase/auth` são os da web.
import type { Persistence, ReactNativeAsyncStorage } from "firebase/auth";

declare module "firebase/auth" {
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
