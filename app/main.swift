// Fenêtre native de Rabbit Labs : affiche les fichiers du dossier web embarqué.
import Cocoa
import UniformTypeIdentifiers
import WebKit

final class Fichiers: NSObject, WKURLSchemeHandler {
    let racine = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL
    let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "svg": "image/svg+xml", "png": "image/png"]

    func webView(_ webView: WKWebView, start tache: WKURLSchemeTask) {
        let url = tache.request.url!
        let chemin = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let fichier = racine.appendingPathComponent(chemin).standardizedFileURL
        guard fichier.path.hasPrefix(racine.path + "/"), let donnees = try? Data(contentsOf: fichier) else {
            tache.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let type = types[fichier.pathExtension] ?? "application/octet-stream"
        let entetes = ["Content-Type": type + "; charset=utf-8", "Content-Length": String(donnees.count), "Cache-Control": "no-store"]
        tache.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: entetes)!)
        tache.didReceive(donnees)
        tache.didFinish()
    }
    func webView(_ webView: WKWebView, stop tache: WKURLSchemeTask) {}
}

final class Application: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKDownloadDelegate {
    var fenetre: NSWindow!
    var vue: WKWebView!
    var activite: NSObjectProtocol?

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Les lapins continuent de trader quand la fenêtre est cachée.
        activite = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "Suivi du marché en direct")
        let reglages = WKWebViewConfiguration()
        reglages.setURLSchemeHandler(Fichiers(), forURLScheme: "rabbit")
        reglages.preferences.isElementFullscreenEnabled = true
        reglages.preferences.inactiveSchedulingPolicy = .none
        // Réglage privé du bot Cloudflare, lu hors de l'app pour ne jamais être distribué avec elle.
        let prive = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".config/rabbit-labs/nuage.json")
        if let d = try? Data(contentsOf: prive), (try? JSONSerialization.jsonObject(with: d)) != nil, let json = String(data: d, encoding: .utf8) {
            reglages.userContentController.addUserScript(WKUserScript(source: "globalThis.rabbitNuage = \(json)", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        vue = WKWebView(frame: .zero, configuration: reglages)
        vue.navigationDelegate = self
        vue.underPageBackgroundColor = NSColor(red: 0.035, green: 0.043, blue: 0.125, alpha: 1)
        fenetre = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1440, height: 860),
                           styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        fenetre.title = "Rabbit Labs"
        fenetre.appearance = NSAppearance(named: .darkAqua)
        fenetre.backgroundColor = vue.underPageBackgroundColor
        fenetre.minSize = NSSize(width: 720, height: 520)
        fenetre.isReleasedWhenClosed = false
        fenetre.collectionBehavior = .fullScreenPrimary
        fenetre.contentView = vue
        fenetre.center()
        fenetre.setFrameAutosaveName("RabbitLabs")
        fenetre.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        vue.load(URLRequest(url: URL(string: "rabbit://labo/")!))
        let mac = NSWorkspace.shared.notificationCenter
        mac.addObserver(self, selector: #selector(veille), name: NSWorkspace.willSleepNotification, object: nil)
        mac.addObserver(self, selector: #selector(reveil), name: NSWorkspace.didWakeNotification, object: nil)
        if CommandLine.arguments.contains("--veille") {
            // Essai : simule une mise en veille puis un réveil avant la photo.
            DispatchQueue.main.asyncAfter(deadline: .now() + 9) { mac.post(name: NSWorkspace.willSleepNotification, object: nil); mac.post(name: NSWorkspace.didWakeNotification, object: nil) }
        }
        if let i = CommandLine.arguments.firstIndex(of: "--autotest"), i + 1 < CommandLine.arguments.count {
            DispatchQueue.main.asyncAfter(deadline: .now() + (CommandLine.arguments.contains("--veille") ? 26 : 14)) { self.autotest(CommandLine.arguments[i + 1]) }
        }
    }

    // Ferme les positions avant l'arrêt ou la veille. Sans réponse de la page en 3 s, continuer quand même.
    func securiser(_ raison: String, puis: @escaping () -> Void) {
        var fait = false
        let finir = { if !fait { fait = true; puis() } }
        vue.evaluateJavaScript("globalThis.labo?.mettreEnSecurite?.('\(raison)') ?? -1") { n, _ in
            print("positions fermées :", n ?? "?")
            // Laisser à WebKit le temps d'écrire le compte sur le disque.
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.7, execute: finir)
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 3, execute: finir)
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard vue != nil else { return .terminateNow }
        securiser("App quittée : position mise en sécurité") { sender.reply(toApplicationShouldTerminate: true) }
        return .terminateLater
    }

    @objc func veille() {
        var pret = false
        securiser("Mac en veille : position mise en sécurité") { pret = true }
        let limite = Date().addingTimeInterval(3.5)
        while !pret && Date() < limite { RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.05)) }
    }
    // Au réveil, repartir du compte enregistré avec des cours et un signal frais.
    @objc func reveil() { DispatchQueue.main.asyncAfter(deadline: .now() + 4) { self.vue.reload() } }

    // Photographie la vue, affiche l'état du labo puis quitte.
    func autotest(_ chemin: String) {
        let etat = "JSON.stringify({temps:new Date(labo.sim.temps),pnl:labo.sim.pnlTotal,moteur:labo.moteur?.nom,pot:labo.sim.agents.reduce((s,a)=>s+a.capital,0),depart:labo.sim.agents.reduce((s,a)=>s+a.capital0,0),ancien:!!localStorage.getItem('rabbit.compte'),positions:labo.sim.agents.filter(a=>a.position).length,jetons:labo.sim.actifs.map(a=>a.symbole).join(' '),sauve:(localStorage.getItem('rabbit.compte.'+(localStorage.getItem('rabbit.moteur')||'duo'))||'').length})"
        vue.evaluateJavaScript(etat) { resultat, erreur in
            print(resultat ?? erreur ?? "vide")
            self.vue.takeSnapshot(with: nil) { image, _ in
                if let t = image?.tiffRepresentation, let png = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) {
                    try? png.write(to: URL(fileURLWithPath: chemin))
                }
                NSApp.terminate(nil)
            }
        }
    }

    // Fermer la fenêtre la cache ; ⌘Q quitte vraiment.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows visible: Bool) -> Bool {
        if !visible { fenetre.makeKeyAndOrderFront(nil) }
        return true
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        decisionHandler(["rabbit", "blob", "about"].contains(action.request.url?.scheme ?? "") ? .allow : .cancel)
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename nom: String, completionHandler: @escaping (URL?) -> Void) {
        let dossier = NSSavePanel()
        dossier.nameFieldStringValue = nom
        dossier.allowedContentTypes = [.png]
        dossier.beginSheetModal(for: fenetre) { completionHandler($0 == .OK ? dossier.url : nil) }
    }
}

func menu() -> NSMenu {
    let barre = NSMenu()
    func section(_ titre: String, _ lignes: [(String, Selector, String)]) {
        let entree = NSMenuItem(), sous = NSMenu(title: titre)
        for (nom, action, touche) in lignes { sous.addItem(withTitle: nom, action: action, keyEquivalent: touche) }
        entree.submenu = sous
        barre.addItem(entree)
    }
    section("Rabbit Labs", [("Masquer Rabbit Labs", #selector(NSApplication.hide(_:)), "h"), ("Quitter Rabbit Labs", #selector(NSApplication.terminate(_:)), "q")])
    section("Édition", [("Copier", #selector(NSText.copy(_:)), "c"), ("Coller", #selector(NSText.paste(_:)), "v"), ("Tout sélectionner", #selector(NSText.selectAll(_:)), "a")])
    section("Présentation", [("Recharger", #selector(WKWebView.reload(_:)), "r"), ("Plein écran", #selector(NSWindow.toggleFullScreen(_:)), "f")])
    section("Fenêtre", [("Réduire", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Fermer", #selector(NSWindow.performClose(_:)), "w")])
    return barre
}

let app = NSApplication.shared
let delegue = Application()
app.delegate = delegue
app.mainMenu = menu()
app.setActivationPolicy(.regular)
app.run()
