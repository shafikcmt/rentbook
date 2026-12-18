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
  labels,
  height = 240,
  tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
}: {
  pickup: Point;
  drop?: Point | null;
  driver?: Point | null;
  labels: { pickup: string; drop: string; driver: string };
  height?: number;
  tileUrl?: string;
}) {
  const ref = useRef<WebView>(null);
  // Build the page once per trip; later driver moves are sent with injectJavaScript.
  const html = useMemo(
    () => mapHtml({ pickup, drop: drop ?? null, labels, tileUrl }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pickup.lat, pickup.lng, drop?.lat, drop?.lng, tileUrl],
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
  labels: { pickup: string; drop: string; driver: string };
  tileUrl: string;
}) {
  const data = JSON.stringify(opts).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:#e3f6ec}.pin{display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%)}
.tag{color:#fff;font:600 11px system-ui,sans-serif;padding:4px 8px;border-radius:999px;white-space:nowrap}
.dot{width:10px;height:10px;border-radius:50%;border:2px solid #fff;margin-top:2px}
.car{width:32px;height:32px;border-radius:50%;background:#0f9d58;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:grid;place-items:center;font-size:16px;transform:translate(-50%,-50%)}</style>
</head><body><div id="m"></div><script>
var o=${data};var m=L.map('m',{zoomControl:false});L.tileLayer(o.tileUrl,{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(m);
function pin(c,t){return L.divIcon({className:'',iconSize:[0,0],html:'<div class="pin"><div class="tag" style="background:'+c+'">'+t+'</div><div class="dot" style="background:'+c+'"></div></div>'})}
var pts=[[o.pickup.lat,o.pickup.lng]];L.marker(pts[0],{icon:pin('#0f9d58',o.labels.pickup)}).addTo(m);
if(o.drop){pts.push([o.drop.lat,o.drop.lng]);L.marker(pts[1],{icon:pin('#111827',o.labels.drop)}).addTo(m);L.polyline(pts,{color:'#0f9d58',weight:3,opacity:.6,dashArray:'6 8'}).addTo(m);}
m.fitBounds(pts,{padding:[40,40],maxZoom:15});var d=null;
window.setDriver=function(a,b){if(!d){d=L.marker([a,b],{icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="car">🚗</div>'}),zIndexOffset:1000}).addTo(m);m.fitBounds([[a,b],pts[0]],{padding:[50,50],maxZoom:16});}else{d.setLatLng([a,b]);if(!m.getBounds().pad(-0.1).contains([a,b]))m.panTo([a,b]);}};
</script></body></html>`;
}
