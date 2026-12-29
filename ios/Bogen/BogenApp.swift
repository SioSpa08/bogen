import SwiftUI

@main
struct BogenApp: App {
    var body: some Scene {
        WindowGroup {
            HeftAnsicht()
                .ignoresSafeArea()
                .background(Color("Tisch"))
        }
    }
}
