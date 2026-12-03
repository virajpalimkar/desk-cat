// Desk Cat: native macOS overlay. No installs needed; run with:
//   osascript -l JavaScript desk-cat.js
// It draws web/index.html in a transparent, always-on-top window above the Dock.
// Clicks only land on the cat, its taskbar and its menu; everything else passes through.

ObjC.import('Cocoa');
ObjC.import('WebKit');

var ws = $.NSWorkspace.sharedWorkspace;
var app = $.NSApplication.sharedApplication;
var rects = [];
var lastInside = null;
var lastMouse = '';
var win, wv, FX, FY, FW, FH;

function log(s) {
  $.NSFileHandle.fileHandleWithStandardError.writeData($(String(s) + '\n').dataUsingEncoding($.NSUTF8StringEncoding));
}

function scriptDir() {
  var args = ObjC.deepUnwrap($.NSProcessInfo.processInfo.arguments);
  var p = args.filter(function (a) { return /desk-cat\.js$/.test(a); })[0] || 'desk-cat.js';
  if (p[0] !== '/') p = $.NSFileManager.defaultManager.currentDirectoryPath.js + '/' + p;
  return p.replace(/\/[^\/]*$/, '');
}

function noop(result, error) {}
function js(code) { wv.evaluateJavaScriptCompletionHandler(code, noop); }

function iconData(item) {
  var path = null;
  if (item.app) {
    var p = ws.fullPathForApplication(item.app);
    if (!p || p.isNil()) return null;
    path = p.js;
  } else if (item.path) {
    path = $(item.path).stringByExpandingTildeInPath.js;
  }
  if (!path) return null;
  var img = ws.iconForFile(path);
  var S = 128;
  var rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
    null, S, S, 8, 4, true, false, $('NSCalibratedRGBColorSpace'), 0, 0);
  $.NSGraphicsContext.saveGraphicsState;
  $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
  img.drawInRectFromRectOperationFraction($.NSMakeRect(0, 0, S, S), $.NSMakeRect(0, 0, 0, 0), 2, 1.0);
  $.NSGraphicsContext.restoreGraphicsState;
  var png = rep.representationUsingTypeProperties(4 /* PNG */, $({}));
  return 'data:image/png;base64,' + png.base64EncodedStringWithOptions(0).js;
}

function openApp(name) {
  if (ws.launchApplication(name)) return;
  $.NSTask.launchedTaskWithLaunchPathArguments('/usr/bin/open', $(['-a', name]));
}

function handle(m) {
  if (!m || !m.type) return;
  if (m.type === 'rects') { rects = m.rects || []; return; }
  if (m.type === 'log') { log('[page] ' + m.text); return; }
  if (m.type === 'quit') { app.terminate(null); return; }
  if (m.type === 'ready') {
    var map = {};
    (m.icons || []).forEach(function (it) {
      try { var d = iconData(it); if (d) map[it.key] = d; } catch (e) { log('icon ' + it.key + ': ' + e); }
    });
    js('window.__setIcons(' + JSON.stringify(map) + ')');
    log('cat is ready, ' + Object.keys(map).length + ' icons loaded');
    return;
  }
  if (m.type === 'run') {
    var a = m.action || {};
    log('run ' + JSON.stringify(a));
    if (a.type === 'app') openApp(a.name);
    else if (a.type === 'url') ws.openURL($.NSURL.URLWithString(a.url));
    else if (a.type === 'path') ws.openURL($.NSURL.fileURLWithPath($(a.path).stringByExpandingTildeInPath));
  }
}

function tick() {
  var p = $.NSEvent.mouseLocation;
  var x = p.x - FX, y = (FY + FH) - p.y;
  var inside = false;
  for (var i = 0; i < rects.length; i++) {
    var r = rects[i];
    if (x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) { inside = true; break; }
  }
  if (inside !== lastInside) { win.setIgnoresMouseEvents(!inside); lastInside = inside; }
  var key = (x | 0) + ',' + (y | 0);
  if (key !== lastMouse) { lastMouse = key; js('window.__mouse && window.__mouse(' + key + ')'); }
}

ObjC.registerSubclass({
  name: 'DeskCatPanel',
  superclass: 'NSPanel',
  methods: {
    'canBecomeKeyWindow': { types: ['bool', []], implementation: function () { return true; } }
  }
});

ObjC.registerSubclass({
  name: 'DeskCatBridge',
  superclass: 'NSObject',
  methods: {
    'userContentController:didReceiveScriptMessage:': {
      types: ['void', ['id', 'id']],
      implementation: function (ucc, msg) {
        try { handle(ObjC.deepUnwrap(msg.body)); } catch (e) { log('handle: ' + e); }
      }
    },
    'appLaunch:': {
      types: ['void', ['id']],
      implementation: function (n) {
        try {
          var ra = n.userInfo.objectForKey('NSWorkspaceApplicationKey');
          var name = ra.localizedName.js;
          var icon = null;
          try { icon = iconData({ path: ra.bundleURL.path.js }); } catch (e) {}
          log('launching: ' + name);
          js('window.__appLaunch && window.__appLaunch(' + JSON.stringify({ name: name, icon: icon }) + ')');
        } catch (e) { log('appLaunch: ' + e); }
      }
    },
    'tick:': {
      types: ['void', ['id']],
      implementation: function (t) { try { tick(); } catch (e) { log('tick: ' + e); } }
    }
  }
});

var dir = scriptDir();
var bridge = $.DeskCatBridge.alloc.init;

var frame = $.NSScreen.mainScreen.visibleFrame; // excludes the menu bar and the Dock
FX = frame.origin.x; FY = frame.origin.y; FW = frame.size.width; FH = frame.size.height;

// borderless (0) + non-activating panel (1<<7): clicks work without stealing focus
win = $.DeskCatPanel.alloc.initWithContentRectStyleMaskBackingDefer(frame, 128, 2, false);
win.setOpaque(false);
win.setBackgroundColor($.NSColor.clearColor);
win.setHasShadow(false);
win.setLevel(3);                       // floating, above normal windows
win.setCollectionBehavior(1 | 16 | 256); // all Spaces, stationary, next to full-screen apps
win.setHidesOnDeactivate(false);
win.setBecomesKeyOnlyIfNeeded(true);
win.setIgnoresMouseEvents(true);

var cfg = $.WKWebViewConfiguration.alloc.init;
var ucc = $.WKUserContentController.alloc.init;
ucc.addScriptMessageHandlerName(bridge, 'cat');
// forward page errors to this terminal
var errJS = "window.addEventListener('error',function(e){window.webkit.messageHandlers.cat.postMessage({type:'log',text:e.message+' @'+e.filename+':'+e.lineno})});" +
  "var _ce=console.error;console.error=function(){try{window.webkit.messageHandlers.cat.postMessage({type:'log',text:Array.prototype.join.call(arguments,' ')})}catch(x){}_ce.apply(console,arguments)};";
ucc.addUserScript($.WKUserScript.alloc.initWithSourceInjectionTimeForMainFrameOnly(errJS, 0, true));
cfg.setUserContentController(ucc);

wv = $.WKWebView.alloc.initWithFrameConfiguration($.NSMakeRect(0, 0, FW, FH), cfg);
wv.setValueForKey($.NSNumber.numberWithBool(false), 'drawsBackground');
wv.loadFileURLAllowingReadAccessToURL(
  $.NSURL.fileURLWithPath(dir + '/web/index.html'),
  $.NSURL.fileURLWithPath(dir + '/web'));

win.setContentView(wv);
win.orderFrontRegardless;

// when any app starts launching (its Dock icon bounces), the cat stares and purrs
ws.notificationCenter.addObserverSelectorNameObject(bridge, 'appLaunch:', $('NSWorkspaceWillLaunchApplicationNotification'), null);

$.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(0.05, bridge, 'tick:', null, true);

app.setActivationPolicy(1); // accessory: no Dock icon of its own
log('Desk Cat running. Quit from the cat menu, or Ctrl+C here.');
app.run;
