import SwiftUI
import Capacitor
import LocalAuthentication
import Security

// The app's screens should sit still when they fit, and stop at the ends
// instead of rubber-banding when they're longer than the phone.
class StillBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
        webView?.scrollView.alwaysBounceHorizontal = false
        bridge?.registerPluginInstance(FaceLoginPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        StillBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

// Face ID / Touch ID login. The email and password are kept only in this iPhone's Keychain,
// locked behind Face ID (or Touch ID). Nothing is sent anywhere. If the person adds a new face
// or finger, the saved login stops working and they log in with their password again.
@objc(FaceLoginPlugin)
public class FaceLoginPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FaceLoginPlugin"
    public let jsName = "FaceLogin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]
    private let service = "com.shotgunsitter.app.facelogin"

    private func kind(_ ctx: LAContext) -> String {
        switch ctx.biometryType {
        case .faceID: return "face"
        case .touchID: return "touch"
        default: return "none"
        }
    }

    private func baseQuery() -> [String: Any] {
        return [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service]
    }

    @objc func status(_ call: CAPPluginCall) {
        let ctx = LAContext()
        var err: NSError?
        let ok = ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &err)
        let probe = LAContext()
        probe.interactionNotAllowed = true
        var q = baseQuery()
        q[kSecReturnAttributes as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        q[kSecUseAuthenticationContext as String] = probe
        var item: CFTypeRef?
        let st = SecItemCopyMatching(q as CFDictionary, &item)
        let saved = (st == errSecSuccess || st == errSecInteractionNotAllowed)
        var email = ""
        if st == errSecSuccess, let a = item as? [String: Any], let acct = a[kSecAttrAccount as String] as? String { email = acct }
        call.resolve(["available": ok, "type": kind(ctx), "saved": saved, "email": email])
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let email = call.getString("email"), !email.isEmpty,
              let pass = call.getString("password"), !pass.isEmpty,
              let data = pass.data(using: .utf8) else {
            call.reject("Missing login", "missing")
            return
        }
        let ctx = LAContext()
        ctx.localizedCancelTitle = "Not now"
        ctx.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: "Turn on Face ID login for Shotgun Sitter") { ok, _ in
            if !ok {
                call.reject("Canceled", "canceled")
                return
            }
            var acErr: Unmanaged<CFError>?
            guard let access = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .biometryCurrentSet, &acErr) else {
                call.reject("Keychain not available", "keychain")
                return
            }
            SecItemDelete(self.baseQuery() as CFDictionary)
            var add = self.baseQuery()
            add[kSecAttrAccount as String] = email
            add[kSecValueData as String] = data
            add[kSecAttrAccessControl as String] = access
            add[kSecUseAuthenticationContext as String] = ctx
            let st = SecItemAdd(add as CFDictionary, nil)
            if st == errSecSuccess {
                call.resolve(["saved": true])
            } else {
                call.reject("Couldn't save", "keychain")
            }
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        let reason = call.getString("reason") ?? "Log in to Shotgun Sitter"
        DispatchQueue.global(qos: .userInitiated).async {
            let ctx = LAContext()
            ctx.localizedReason = reason
            ctx.localizedFallbackTitle = ""
            var q = self.baseQuery()
            q[kSecReturnData as String] = true
            q[kSecReturnAttributes as String] = true
            q[kSecMatchLimit as String] = kSecMatchLimitOne
            q[kSecUseAuthenticationContext as String] = ctx
            var item: CFTypeRef?
            let st = SecItemCopyMatching(q as CFDictionary, &item)
            if st == errSecSuccess, let a = item as? [String: Any],
               let email = a[kSecAttrAccount as String] as? String,
               let data = a[kSecValueData as String] as? Data,
               let pass = String(data: data, encoding: .utf8) {
                call.resolve(["email": email, "password": pass])
            } else if st == errSecUserCanceled {
                call.reject("Canceled", "canceled")
            } else if st == errSecItemNotFound {
                call.reject("Nothing saved", "none")
            } else {
                call.reject("Face ID didn't work", "failed")
            }
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        SecItemDelete(baseQuery() as CFDictionary)
        call.resolve(["saved": false])
    }
}
