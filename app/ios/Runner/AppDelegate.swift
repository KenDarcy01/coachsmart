import UIKit
import Flutter
import FirebaseCore
import FirebaseMessaging

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // Set Firebase up natively first (2026-11-29) so an APNs token that
    // arrives before Dart's Firebase.initializeApp() is safe to hand over;
    // firebase_core reuses this default app.
    if FirebaseApp.app() == nil {
      FirebaseApp.configure()
    }
    // v3 push (2026-11-22): v3 iPhone builds never got an APNs token, so
    // Firebase could not make a push token ("No APNs token from Apple.").
    // Ask Apple for the device token here ourselves instead of relying on the
    // plugin's launch hook (Flutter 3.47 builds run with a scene delegate).
    application.registerForRemoteNotifications()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  // UIScene lifecycle (2026-11-29): iOS 27 stops any app at launch that has
  // not adopted scenes (Ken's iPhone crashed 0.1 s after opening 1018 with
  // _UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption).
  // Info.plist now names FlutterSceneDelegate, which creates the engine, and
  // plugins are registered here once that engine exists.
  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
  }

  // Hand Apple's device token straight to Firebase Messaging (the Firebase
  // app delegate proxy is off in Info.plist), then let plugins see it too.
  override func application(
    _ application: UIApplication,
    didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
  ) {
    if FirebaseApp.app() != nil {
      Messaging.messaging().apnsToken = deviceToken
    }
    super.application(application, didRegisterForRemoteNotificationsWithDeviceToken: deviceToken)
  }

  // Keep the reason if Apple refuses (read by setFCMToken through
  // shared_preferences, hence the "flutter." prefix).
  override func application(
    _ application: UIApplication,
    didFailToRegisterForRemoteNotificationsWithError error: Error
  ) {
    UserDefaults.standard.set(error.localizedDescription, forKey: "flutter.cs_apns_error")
    super.application(application, didFailToRegisterForRemoteNotificationsWithError: error)
  }
}
