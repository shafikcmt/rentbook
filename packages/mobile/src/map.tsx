import { useEffect, useMemo, useRef, type ComponentType, type Ref } from 'react';
import { Platform, Text, View } from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';

// react-native-webview's class typings don't line up with React 19's JSX types yet.
const WebViewView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;
import { colors, radius } from './theme';

export interface Point {
  lat: number;
  lng: number;
}

/**
 * Leaflet + OpenStreetMap inside a WebView: no Google Maps key needed.
 * Shows pickup, drop and the driver's live position; the driver pin moves without reloading.
 */
export function TripMap({
  pickup,
  drop,
  driver,
  toDrop = false,
  labels,
  height = 240,
  tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
}: {
  pickup: Point;
  drop?: Point | null;
  driver?: Point | null;
  /** The trip has started: keep the driver and the destination in view, not the pickup */
  toDrop?: boolean;
  labels: { pickup: string; drop: string; driver: string };
  height?: number;
  tileUrl?: string;
}) {
  const ref = useRef<WebView>(null);
  // Build the page once per trip; later driver moves are sent with injectJavaScript.
  const html = useMemo(
    () => mapHtml({ pickup, drop: drop ?? null, toDrop, labels, tileUrl }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pickup.lat, pickup.lng, drop?.lat, drop?.lng, toDrop, tileUrl],
  );

  useEffect(() => {
    if (!driver) return;
    ref.current?.injectJavaScript(`window.setDriver(${driver.lat}, ${driver.lng}); true;`);
  }, [driver?.lat, driver?.lng, driver]);

  if (Platform.OS === 'web') {
    return (
      <View
        style={{
          height,
          borderRadius: radius.lg,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.primaryDark }}>🗺️ {labels.driver}</Text>
      </View>
    );
  }

  return (
    <View style={{ height, borderRadius: radius.lg, overflow: 'hidden' }}>
      <WebViewView
        ref={ref}
        originWhitelist={['*']}
        source={{ html }}
        javaScriptEnabled
        scrollEnabled={false}
        onLoadEnd={() => {
          if (driver)
            ref.current?.injectJavaScript(`window.setDriver(${driver.lat}, ${driver.lng}); true;`);
        }}
      />
    </View>
  );
}

function mapHtml(opts: {
  pickup: Point;
  drop: Point | null;
  toDrop: boolean;
  labels: { pickup: string; drop: string; driver: string };
  tileUrl: string;
}) {
  const data = JSON.stringify(opts).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:#e3f6ec}.pin{display:flex;flex-direction:column;align-items:center;transform:translate(-50%,calc(-100% + 7px))}
.tag{color:#fff;font:600 11px system-ui,sans-serif;padding:4px 8px;border-radius:999px;white-space:nowrap}
.dot{width:10px;height:10px;border-radius:50%;border:2px solid #fff;margin-top:2px}
.car{width:32px;height:32px;border-radius:50%;background:#0f9d58;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:grid;place-items:center;font-size:16px;transform:translate(-50%,-50%)}</style>
</head><body><div id="m"></div><script>
var o=${data};var m=L.map('m',{zoomControl:false});L.tileLayer(o.tileUrl,{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(m);
function pin(c,t){return L.divIcon({className:'',iconSize:[0,0],html:'<div class="pin"><div class="tag" style="background:'+c+'">'+t+'</div><div class="dot" style="background:'+c+'"></div></div>'})}
var pts=[[o.pickup.lat,o.pickup.lng]];L.marker(pts[0],{icon:pin('#0f9d58',o.labels.pickup)}).addTo(m);
if(o.drop){pts.push([o.drop.lat,o.drop.lng]);L.marker(pts[1],{icon:pin('#111827',o.labels.drop)}).addTo(m);L.polyline(pts,{color:'#0f9d58',weight:3,opacity:.6,dashArray:'6 8'}).addTo(m);}
m.fitBounds(pts,{padding:[40,40],maxZoom:15});var d=null;
window.setDriver=function(a,b){if(!d){d=L.marker([a,b],{icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="car">🚗</div>'}),zIndexOffset:1000}).addTo(m);m.fitBounds([[a,b],(o.toDrop&&pts[1])||pts[0]],{padding:[50,50],maxZoom:16});}else{d.setLatLng([a,b]);if(!m.getBounds().pad(-0.1).contains([a,b]))m.panTo([a,b]);}};
</script></body></html>`;
}

/** Booking map: drag a pin, or tap to set the place chosen in `tapEnd`. */
export function PinMap({
  pickup,
  drop,
  onMove,
  onTap,
  focus = null,
  labels,
  height = 240,
  tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
}: {
  pickup: Point | null;
  drop: Point | null;
  onMove: (which: 'pickup' | 'drop', to: Point) => void;
  onTap: (at: Point) => void;
  /** Zoom to this pin so it can be placed precisely */
  focus?: 'pickup' | 'drop' | null;
  labels: { pickup: string; drop: string };
  height?: number;
  tileUrl?: string;
}) {
  const ref = useRef<WebView>(null);
  const html = useMemo(
    () => pinMapHtml({ labels, tileUrl }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tileUrl, labels.pickup, labels.drop],
  );
  const at = (p: Point | null) => (p ? { lat: p.lat, lng: p.lng } : null);
  const payload = JSON.stringify({ pickup: at(pickup), drop: at(drop) });
  const push = () => ref.current?.injectJavaScript(`window.setData(${payload}); true;`);
  useEffect(() => {
    push();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload]);
  useEffect(() => {
    if (focus) ref.current?.injectJavaScript(`window.focusPin('${focus}'); true;`);
  }, [focus]);
  if (Platform.OS === 'web') return null;
  return (
    <View style={{ height, borderRadius: radius.lg, overflow: 'hidden' }}>
      <WebViewView
        ref={ref}
        originWhitelist={['*']}
        source={{ html }}
        javaScriptEnabled
        nestedScrollEnabled
        onLoadEnd={push}
        onMessage={(e) => {
          const msg = JSON.parse(e.nativeEvent.data) as Point & {
            which: 'pickup' | 'drop' | 'tap';
          };
          const to = { lat: msg.lat, lng: msg.lng };
          if (msg.which === 'tap') onTap(to);
          else onMove(msg.which, to);
        }}
      />
    </View>
  );
}

export function pinMapHtml(opts: { labels: { pickup: string; drop: string }; tileUrl: string }) {
  const data = JSON.stringify(opts).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:#e3f6ec}.pin{display:flex;flex-direction:column;align-items:center;width:max-content;padding:14px 14px 0;transform:translate(-50%,calc(-100% + 7px))}
.tag{color:#fff;font:600 13px system-ui,sans-serif;padding:7px 11px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3)}
.dot{width:10px;height:10px;border-radius:50%;border:2px solid #fff;margin-top:2px}</style>
</head><body><div id="m"></div><script>
var o=${data};var m=L.map('m',{zoomControl:false}).setView([23.7,90.35],7);
L.tileLayer(o.tileUrl,{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(m);
var mk={},tapped=false;
function r(n){return Number(n.toFixed(6))}
function send(w,p){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify({which:w,lat:r(p.lat),lng:r(p.lng)}))}
m.on('click',function(e){tapped=true;send('tap',e.latlng)});
window.setData=function(d){var moved=false;
 ['pickup','drop'].forEach(function(w){var p=d[w];
  if(!p){if(mk[w]){mk[w].remove();delete mk[w]}return}
  if(mk[w]){var a=mk[w].getLatLng();if(a.lat===p.lat&&a.lng===p.lng)return;mk[w].setLatLng([p.lat,p.lng])}
  else{var c=w==='pickup'?'#0f9d58':'#111827';
   mk[w]=L.marker([p.lat,p.lng],{draggable:true,autoPan:true,icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="pin"><div class="tag" style="background:'+c+'">'+o.labels[w]+'</div><div class="dot" style="background:'+c+'"></div></div>'})}).addTo(m);
   mk[w].on('dragend',function(){var q=mk[w].getLatLng();q=L.latLng(r(q.lat),r(q.lng));mk[w].setLatLng(q);send(w,q)})}
  moved=true});
 var pts=Object.keys(mk).map(function(k){return mk[k].getLatLng()});
 if(moved&&pts.length&&!tapped)m.fitBounds(L.latLngBounds(pts),{paddingTopLeft:[48,60],paddingBottomRight:[48,24],maxZoom:15});
 if(moved)tapped=false;};
window.focusPin=function(w){if(mk[w])m.setView(mk[w].getLatLng(),15)};
</script></body></html>`;
}

export interface RequestPin extends Point {
  id: string;
  /** Short text on the pin, e.g. "৳350" or "Bid" */
  label: string;
  /** Pickup address (popup title) */
  title: string;
  /** Second popup line, e.g. "2.4 km away · → Mirpur 10" */
  subtitle: string;
  bidding: boolean;
}

/**
 * Lalamove-style map of open bookings for drivers: a pin per pickup (fare or "Bid"),
 * a blue dot for the driver and a dashed line to the booking they tap.
 * Pins are pushed into the page with injectJavaScript, so refreshes don't reload the map.
 */
export function RequestsMap({
  me,
  pins,
  selectedId,
  onSelect,
  labels,
  height = 280,
  tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
}: {
  me: Point | null;
  pins: RequestPin[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  labels: { me: string; details: string };
  height?: number;
  tileUrl?: string;
}) {
  const ref = useRef<WebView>(null);
  const html = useMemo(
    () => requestsMapHtml({ labels, tileUrl }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tileUrl, labels.me, labels.details],
  );
  const payload = JSON.stringify({ me, pins, selectedId }).replace(/</g, '\\u003c');
  const push = () => ref.current?.injectJavaScript(`window.setData(${payload}); true;`);

  useEffect(() => {
    push();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload]);

  if (Platform.OS === 'web') {
    return (
      <View
        style={{
          height,
          borderRadius: radius.lg,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.primaryDark }}>🗺️ {pins.length}</Text>
      </View>
    );
  }

  return (
    <View style={{ height, borderRadius: radius.lg, overflow: 'hidden' }}>
      <WebViewView
        ref={ref}
        originWhitelist={['*']}
        source={{ html }}
        javaScriptEnabled
        nestedScrollEnabled
        onLoadEnd={push}
        onMessage={(e) => {
          const id = e.nativeEvent.data;
          if (id) onSelect(id);
        }}
      />
    </View>
  );
}

function requestsMapHtml(opts: { labels: { me: string; details: string }; tileUrl: string }) {
  const data = JSON.stringify(opts).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:#e3f6ec}
.pin{display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%)}
.tag{color:#fff;font:700 13px system-ui,sans-serif;padding:7px 11px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3)}
.sel .tag{box-shadow:0 0 0 3px #fff,0 0 0 5px #111827}
.tip{width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent}
.me{display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-11px)}
.dot{width:22px;height:22px;border-radius:50%;background:#2563eb;border:4px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,.2),0 2px 6px rgba(0,0,0,.3)}
.lbl{margin-top:4px;background:#1e3a8a;color:#fff;font:600 10px system-ui,sans-serif;padding:3px 6px;border-radius:6px}
.pop{font:14px/1.4 system-ui,sans-serif;min-width:190px}.pop b{display:block}.pop i{display:block;font-style:normal;color:#555;margin:2px 0 8px}
.pop button{width:100%;min-height:44px;border:0;border-radius:10px;background:#0f9d58;color:#fff;font-weight:600;font-size:14px}</style>
</head><body><div id="m"></div><script>
var o=${data};var m=L.map('m',{zoomControl:false}).setView([23.7,90.35],7);
L.tileLayer(o.tileUrl,{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(m);
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function send(id){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(id)}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-id]');if(b){m.closePopup();send(b.getAttribute('data-id'))}});
var mk={},me=null,line=null,fit='';
function ic(p,bg,sel){return L.divIcon({className:'',iconSize:[0,0],html:'<div class="pin'+(sel?' sel':'')+'"><div class="tag" style="background:'+bg+'">'+esc(p.label)+'</div><div class="tip" style="border-top:7px solid '+bg+'"></div></div>'})}
window.setData=function(d){
 if(d.me){if(me)me.setLatLng([d.me.lat,d.me.lng]);else me=L.marker([d.me.lat,d.me.lng],{interactive:false,zIndexOffset:-500,icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="me"><div class="dot"></div><div class="lbl">'+esc(o.labels.me)+'</div></div>'})}).addTo(m);}
 else if(me){me.remove();me=null}
 var seen={};
 d.pins.forEach(function(p){seen[p.id]=1;var sel=p.id===d.selectedId;var key=p.lat+','+p.lng+','+p.label;
  var pop='<div class="pop"><b>'+esc(p.title)+'</b><i>'+esc(p.subtitle)+'</i><button data-id="'+esc(p.id)+'">'+esc(o.labels.details)+'</button></div>';
  var bg=p.bidding?'#b45309':'#0f9d58';
  var x=mk[p.id];if(x&&x.key===key){x.m.setPopupContent(pop);if(x.sel!==sel){x.m.setIcon(ic(p,bg,sel));x.m.setZIndexOffset(sel?1000:0);x.sel=sel}return}if(x)x.m.remove();
  var mm=L.marker([p.lat,p.lng],{zIndexOffset:sel?1000:0,icon:ic(p,bg,sel)})
   .bindPopup(pop,{offset:[0,-36],closeButton:false}).on('click',function(){send(p.id)}).addTo(m);
  mk[p.id]={m:mm,key:key,sel:sel};});
 Object.keys(mk).forEach(function(id){if(!seen[id]){mk[id].m.remove();delete mk[id]}});
 if(line){line.remove();line=null}
 var pk=d.pins.filter(function(p){return p.id===d.selectedId})[0];
 if(d.me&&pk)line=L.polyline([[d.me.lat,d.me.lng],[pk.lat,pk.lng]],{color:'#2563eb',weight:3,opacity:.7,dashArray:'6 8',interactive:false}).addTo(m);
 var f=d.pins.map(function(p){return p.id}).sort().join(',')+'|'+(d.me?'me':'');
 if(f!==fit){fit=f;var pts=d.pins.map(function(p){return[p.lat,p.lng]});if(d.me)pts.push([d.me.lat,d.me.lng]);
  if(pts.length===1)m.setView(pts[0],14);else if(pts.length>1)m.fitBounds(pts,{padding:[48,48],maxZoom:15});}
};
</script></body></html>`;
}
