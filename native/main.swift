import Cocoa
import WebKit
class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
 var window:NSWindow!; var web:WKWebView!; var server:Process?; var status:NSStatusItem!; var timer:Timer?; var tries=0
 func applicationDidFinishLaunching(_ notification:Notification){
 let menu=NSMenu();let item=NSMenuItem();menu.addItem(item);let sub=NSMenu();sub.addItem(withTitle:"退出句栖花店",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q");item.submenu=sub;
 let editItem=NSMenuItem();editItem.title="编辑";let editMenu=NSMenu(title:"编辑");
 for (title,action,key) in [("撤销","undo:","z"),("重做","redo:","Z"),("剪切","cut:","x"),("复制","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")] { let command=NSMenuItem(title:title,action:Selector(action),keyEquivalent:key);command.target=nil;editMenu.addItem(command) };editItem.submenu=editMenu;menu.addItem(editItem);NSApp.mainMenu=menu
 status=NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength);status.button?.title="";updateFlower();status.length=34;status.button?.font=NSFont.systemFont(ofSize:23,weight:.medium);status.button?.toolTip="句栖花店";let sm=NSMenu();let show=sm.addItem(withTitle:"显示花店",action:#selector(showWindow),keyEquivalent:"");show.target=self;sm.addItem(NSMenuItem.separator());sm.addItem(withTitle:"退出句栖花店",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q");status.menu=sm
 window=NSWindow(contentRect:NSRect(x:0,y:0,width:1180,height:840),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false);window.title="句栖花店";window.center();window.isReleasedWhenClosed=false
 web=WKWebView(frame:.zero);web.navigationDelegate=self;web.uiDelegate=self;window.contentView=web;showWindow()
 guard let root=Bundle.main.resourceURL?.appendingPathComponent("game") else{return};let p=Process();let paths=["/Library/Frameworks/Python.framework/Versions/3.12/bin/python3","/opt/homebrew/bin/python3","/usr/local/bin/python3","/usr/bin/python3"];guard let python=paths.first(where:{FileManager.default.isExecutableFile(atPath:$0)}) else {fail("未找到 Python 3。请先安装 Python 3 再打开花店。");return};p.executableURL=URL(fileURLWithPath:python);p.arguments=[root.appendingPathComponent("serve_game.py").path,"--port","5193"];p.currentDirectoryURL=root
 do {try p.run();server=p}catch{fail("本地服务启动失败：\(error.localizedDescription)");return}
 timer=Timer.scheduledTimer(withTimeInterval:0.25,repeats:true){[weak self] _ in self?.checkReady()}
 }
 func updateFlower(){
 let style=1;let image=NSImage(size:NSSize(width:18,height:18),flipped:false){ rect in
 NSColor.black.setFill();let count=style == 0 ? 8 : (style == 1 ? 5 : 12)
 for i in 0..<count {let a=Double(i)*Double.pi*2/Double(count);let radius:Double=style == 1 ? 3.3 : 2.4;NSBezierPath(ovalIn:NSRect(x:9+cos(a)*4.6-radius,y:9+sin(a)*4.6-radius,width:radius*2,height:radius*2)).fill()};NSBezierPath(ovalIn:NSRect(x:6,y:6,width:6,height:6)).fill();return true
 };image.isTemplate=true;status.button?.image=image;status.button?.imagePosition = .imageOnly
 }
 @objc func selectFlower(_ sender:NSMenuItem){UserDefaults.standard.set(sender.tag,forKey:"flowerStyle");for item in sender.menu?.items ?? [] {item.state=item===sender ? .on : .off};updateFlower()}
 @objc func showWindow(){window?.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)}
 func checkReady(){tries += 1;guard tries<60 else{timer?.invalidate();fail("连接本地服务超时。请检查端口5193是否被其他程序占用。");return};let url=URL(string:"http://127.0.0.1:5193/")!;URLSession.shared.dataTask(with:url){[weak self] _,r,_ in guard (r as? HTTPURLResponse)?.statusCode==200 else{return};DispatchQueue.main.async{guard let self=self,self.timer != nil else{return};self.timer?.invalidate();self.timer=nil;self.web.load(URLRequest(url:url))}}.resume()}
 func fail(_ text:String){let a=NSAlert();a.messageText="花店暂时无法打开";a.informativeText=text;a.runModal();NSApp.terminate(nil)}
 func applicationWillTerminate(_ notification:Notification){timer?.invalidate();if server?.isRunning==true{server?.terminate()}}
 func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool{showWindow();return true}
 func webView(_ webView:WKWebView,createWebViewWith configuration:WKWebViewConfiguration,for navigationAction:WKNavigationAction,windowFeatures:WKWindowFeatures)->WKWebView?{if let url=navigationAction.request.url{NSWorkspace.shared.open(url)};return nil}
}
let app=NSApplication.shared;let delegate=AppDelegate();app.delegate=delegate;app.setActivationPolicy(.regular);app.run()
